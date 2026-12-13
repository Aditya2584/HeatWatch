import { fortyguardMcpClient } from './fortyguardMcpClient.js';
import { mcpToolRegistry } from './mcpToolRegistry.js';
import { confirmationService } from './confirmationService.js';
import { conversationService } from './conversationService.js';
import { llmAdapter } from './llmAdapter.js';
import { getTaskStatus } from './fortyguardService.js';
import { AppError } from '../utils/AppError.js';

export const createAiOrchestratorService = (deps = {}) => {
  const mcpClient = deps.mcpClient || fortyguardMcpClient;
  const toolRegistry = deps.toolRegistry || mcpToolRegistry;
  const confirmations = deps.confirmations || confirmationService;
  const conversations = deps.conversations || conversationService;
  const llm = deps.llm || llmAdapter;
  const fetchRestStatus = deps.fetchRestStatus || getTaskStatus;

  const handleUserMessage = async ({ conversationId, message }) => {
    if (typeof message !== 'string' || !message.trim()) {
      throw new AppError('Message must be a non-empty string', 400);
    }

    const conv = conversations.appendMessage(
      conversationId,
      'user',
      message.trim()
    );

    const tools = await toolRegistry.getTools();
    const decision = await llm.decideAction({
      messages: conv.messages,
      context: conv.context,
      tools,
    });

    if (decision.contextPatch) {
      conversations.updateContext(conv.id, decision.contextPatch);
    }

    if (decision.action !== 'tool_call') {
      conversations.appendMessage(conv.id, 'assistant', decision.reply);
      return {
        success: true,
        type: 'message',
        conversationId: conv.id,
        reply: decision.reply,
        llmConfigured: llm.isConfigured,
        llmProvider: llm.providerName,
      };
    }

    const { toolName, args = {} } = decision;
    const tool = await toolRegistry.validateToolArguments(toolName, args);

    if (toolRegistry.isPaidOperation(toolName, args)) {
      const publicTools = await toolRegistry.getPublicTools();
      const meta = publicTools.find((t) => t.name === toolName);
      const pending = confirmations.createPendingOperation({
        conversationId: conv.id,
        toolName,
        args,
        estimatedCostNote: meta?.estimatedCostNote || null,
      });

      const reply = `Confirmation required before executing paid FortyGuard tool "${toolName}"${
        pending.estimatedCostNote ? ` (${pending.estimatedCostNote})` : ''
      }.`;

      conversations.appendMessage(conv.id, 'assistant', reply, {
        confirmationId: pending.confirmationId,
      });

      return {
        success: true,
        type: 'confirmation_required',
        conversationId: conv.id,
        confirmationId: pending.confirmationId,
        toolName: pending.toolName,
        args: pending.args,
        estimatedCostNote: pending.estimatedCostNote,
        expiresAt: pending.expiresAt,
        reply,
        llmConfigured: llm.isConfigured,
      };
    }

    const mcpResponse = await mcpClient.callTool(tool.name, args);
    const activityId =
      mcpResponse.data?.activity_id ??
      mcpResponse.data?.result?.activity_id ??
      args.activity_id ??
      null;

    if (activityId) {
      conversations.updateContext(conv.id, { lastActivityId: activityId });
    }

    let geoJsonStatus = null;
    if (
      tool.name === 'heatmap_read' &&
      activityId &&
      mcpResponse.data?.result?.value?.status === 'completed'
    ) {
      try {
        geoJsonStatus = await fetchRestStatus(activityId);
      } catch {
        geoJsonStatus = null;
      }
    }

    const reply = llm.summarizeToolResult({
      toolName: tool.name,
      data: mcpResponse.data,
      trace: mcpResponse.trace,
    });

    conversations.appendMessage(conv.id, 'assistant', reply, {
      toolName: tool.name,
    });

    return {
      success: true,
      type: 'tool_result',
      conversationId: conv.id,
      toolName: tool.name,
      reply,
      data: mcpResponse.data,
      trace: mcpResponse.trace,
      ...(geoJsonStatus ? { restStatus: geoJsonStatus } : {}),
      llmConfigured: llm.isConfigured,
    };
  };

  const handleConfirm = async ({ conversationId, confirmationId, approved }) => {
    const locked = confirmations.lockForExecution({
      confirmationId,
      conversationId,
      approved,
    });

    const mcpResponse = await mcpClient.callTool(locked.toolName, locked.args);
    const activityId =
      mcpResponse.data?.activity_id ??
      mcpResponse.data?.result?.activity_id ??
      mcpResponse.data?.result?.value?.activity_id ??
      null;
    const actualCostCredits = mcpResponse.trace?.cost_credits ?? null;

    confirmations.markExecuted(locked.confirmationId, {
      activityId,
      actualCostCredits,
    });

    if (activityId) {
      conversations.updateContext(locked.conversationId, {
        lastActivityId: activityId,
      });
    }

    const reply = llm.summarizeToolResult({
      toolName: locked.toolName,
      data: mcpResponse.data,
      trace: mcpResponse.trace,
    });

    conversations.appendMessage(locked.conversationId, 'assistant', reply, {
      confirmationId: locked.confirmationId,
      activityId,
      actualCostCredits,
    });

    return {
      success: true,
      type: 'executed',
      conversationId: locked.conversationId,
      confirmationId: locked.confirmationId,
      toolName: locked.toolName,
      activityId,
      actualCostCredits,
      data: mcpResponse.data,
      trace: mcpResponse.trace,
      reply,
    };
  };

  const handleCancel = async ({ conversationId, confirmationId }) => {
    const cancelled = confirmations.cancelOperation({
      confirmationId,
      conversationId,
    });

    const reply = `Cancelled pending "${cancelled.toolName}" operation.`;
    if (conversationId) {
      conversations.appendMessage(conversationId, 'assistant', reply, {
        confirmationId: cancelled.confirmationId,
      });
    }

    return {
      success: true,
      type: 'cancelled',
      ...cancelled,
      reply,
    };
  };

  const getPublicTools = () => toolRegistry.getPublicTools();

  return {
    handleUserMessage,
    handleConfirm,
    handleCancel,
    getPublicTools,
  };
};

export const aiOrchestratorService = createAiOrchestratorService();
