import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createFortyGuardMcpClient } from '../src/services/fortyguardMcpClient.js';
import { createMcpToolRegistry } from '../src/services/mcpToolRegistry.js';
import { createConfirmationService } from '../src/services/confirmationService.js';
import { createConversationService } from '../src/services/conversationService.js';
import { createLlmAdapter } from '../src/services/llmAdapter.js';
import { createAiOrchestratorService } from '../src/services/aiOrchestratorService.js';

const MOCK_TOOLS = [
  {
    name: 'credit_balance',
    title: 'Credit Balance',
    description: 'Read your available Enterprise API credits; free and read-only.',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'heatmap_read',
    title: 'Read Heatmap',
    description: 'Read bounded persisted statistics from an existing heatmap.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: { activity_id: { type: 'string', minLength: 1 } },
      additionalProperties: false,
    },
  },
  {
    name: 'heatmap',
    title: 'Create Heatmap',
    description:
      'Submit a standalone temperature heatmap. Paid: 4,220 credits on premium/hackathon.',
    annotations: { readOnlyHint: false },
    inputSchema: {
      type: 'object',
      required: ['polygon_aoi', 'date_time'],
      properties: {
        polygon_aoi: { type: 'object' },
        date_time: { type: 'object' },
        granularity: { type: 'integer' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'monitoring',
    title: 'Heatmap Monitoring',
    description: 'list_monitors and list_alerts are free. Others cost 3,500 credits.',
    annotations: { readOnlyHint: false },
    inputSchema: {
      type: 'object',
      required: ['operation'],
      properties: { operation: { type: 'string' } },
    },
  },
  {
    name: 'unlisted_dangerous_tool',
    title: 'Unlisted',
    description: 'Should be filtered out by allowlist.',
    inputSchema: { type: 'object', properties: {} },
  },
];

describe('fortyguardMcpClient', () => {
  it('throws 500 when API key is missing', async () => {
    const client = createFortyGuardMcpClient({ apiKey: '' });
    await assert.rejects(
      () => client.listTools(),
      (err) => err.statusCode === 500 && /API key is not configured/i.test(err.message)
    );
  });

  it('connects, discovers tools, executes callTool, and closes session', async () => {
    let closed = false;
    const client = createFortyGuardMcpClient({
      apiKey: 'dummy-key',
      transportFactory: () => ({}),
      clientFactory: () => ({
        connect: async () => {},
        listTools: async () => ({ tools: MOCK_TOOLS }),
        callTool: async () => ({
          isError: false,
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: true,
                result: { value: { available_credits: 500 } },
                trace: { cost_credits: 0 },
              }),
            },
          ],
        }),
        close: async () => {
          closed = true;
        },
      }),
    });

    const tools = await client.listTools();
    assert.equal(tools.length, 5);
    assert.equal(closed, true);

    const res = await client.callTool('credit_balance', {});
    assert.equal(res.data.result.value.available_credits, 500);
    assert.equal(res.trace.cost_credits, 0);
  });

  it('handles MCP connection failures safely with 502', async () => {
    const client = createFortyGuardMcpClient({
      apiKey: 'dummy-key',
      transportFactory: () => ({}),
      clientFactory: () => ({
        connect: async () => {
          throw new Error('ECONNREFUSED');
        },
        close: async () => {},
      }),
    });

    await assert.rejects(
      () => client.listTools(),
      (err) => err.statusCode === 502 && /MCP communication failed/i.test(err.message)
    );
  });
});

describe('mcpToolRegistry & schema validation', () => {
  const mockMcp = { listTools: async () => MOCK_TOOLS };
  const registry = createMcpToolRegistry(mockMcp);

  it('filters out unlisted tools and classifies read-only vs paid operations', async () => {
    const publicTools = await registry.getPublicTools();
    assert.equal(publicTools.some((t) => t.name === 'unlisted_dangerous_tool'), false);
    assert.equal(registry.isPaidOperation('credit_balance'), false);
    assert.equal(registry.isPaidOperation('heatmap_read'), false);
    assert.equal(registry.isPaidOperation('monitoring', { operation: 'list_monitors' }), false);
    assert.equal(registry.isPaidOperation('monitoring', { operation: 'create_monitor' }), true);
    assert.equal(registry.isPaidOperation('heatmap', {}), true);
  });

  it('validates required and unexpected parameters', async () => {
    await assert.rejects(
      () => registry.validateToolArguments('heatmap', { granularity: 100 }),
      (err) => err.statusCode === 400 && /Missing required parameter/i.test(err.message)
    );

    await assert.rejects(
      () => registry.validateToolArguments('credit_balance', { extra: 1 }),
      (err) => err.statusCode === 400 && /Unexpected parameter/i.test(err.message)
    );
  });
});

describe('confirmationService & credit protection', () => {
  it('prevents duplicate execution, cancellation bypass, and expiration', () => {
    let fakeNow = 1000;
    const service = createConfirmationService({
      ttlMs: 500,
      now: () => fakeNow,
    });

    const p1 = service.createPendingOperation({
      conversationId: 'c1',
      toolName: 'heatmap',
      args: { city: 'Phoenix' },
    });

    const locked = service.lockForExecution({
      confirmationId: p1.confirmationId,
      conversationId: 'c1',
      approved: true,
    });
    assert.equal(locked.toolName, 'heatmap');
    service.markExecuted(p1.confirmationId, { activityId: 'act-1', actualCostCredits: 4220 });

    assert.throws(
      () =>
        service.lockForExecution({
          confirmationId: p1.confirmationId,
          conversationId: 'c1',
          approved: true,
        }),
      (err) => err.statusCode === 409
    );

    const p2 = service.createPendingOperation({
      conversationId: 'c1',
      toolName: 'heatmap',
      args: {},
    });
    service.cancelOperation({ confirmationId: p2.confirmationId, conversationId: 'c1' });
    assert.throws(
      () =>
        service.lockForExecution({
          confirmationId: p2.confirmationId,
          conversationId: 'c1',
          approved: true,
        }),
      (err) => err.statusCode === 409
    );

    const p3 = service.createPendingOperation({
      conversationId: 'c1',
      toolName: 'heatmap',
      args: {},
    });
    fakeNow = 2000;
    assert.throws(
      () =>
        service.lockForExecution({
          confirmationId: p3.confirmationId,
          conversationId: 'c1',
          approved: true,
        }),
      (err) => err.statusCode === 410
    );
  });
});

describe('aiOrchestratorService end-to-end mocked flow', () => {
  const createDeps = () => {
    const calledTools = [];
    const mcpClient = {
      listTools: async () => MOCK_TOOLS,
      callTool: async (name, args) => {
        calledTools.push({ name, args });
        if (name === 'credit_balance') {
          return {
            data: { result: { value: { available_credits: 957800 } } },
            trace: { cost_credits: 0 },
          };
        }
        if (name === 'heatmap_read') {
          return {
            data: {
              result: {
                value: {
                  status: 'completed',
                  heatmap_id: args.activity_id,
                  stats: {
                    temperature_stats: {
                      mean_celsius: 39.7,
                      minimum_celsius: 39.6,
                      maximum_celsius: 39.8,
                    },
                  },
                },
              },
            },
            trace: { cost_credits: 0 },
          };
        }
        if (name === 'heatmap') {
          return {
            data: { activity_id: 'new-act-999', status: 'processing' },
            trace: { cost_credits: 4220 },
          };
        }
        return { data: {}, trace: {} };
      },
    };

    const orchestrator = createAiOrchestratorService({
      mcpClient,
      toolRegistry: createMcpToolRegistry(mcpClient),
      confirmations: createConfirmationService(),
      conversations: createConversationService(),
      llm: createLlmAdapter({ llmConfig: { apiKey: '' } }),
      fetchRestStatus: async (id) => ({ activityId: id, status: 'COMPLETED', result: { map_data: { type: 'FeatureCollection', features: [] } } }),
    });

    return { orchestrator, calledTools };
  };

  it('executes read-only credit_balance and heatmap_read immediately', async () => {
    const { orchestrator } = createDeps();

    const bal = await orchestrator.handleUserMessage({
      message: 'What is my credit balance?',
    });
    assert.equal(bal.type, 'tool_result');
    assert.equal(bal.toolName, 'credit_balance');
    assert.match(bal.reply, /957,800/);

    const read = await orchestrator.handleUserMessage({
      conversationId: bal.conversationId,
      message: 'Check status for 592df6dc-0adc-4aba-8f82-fd3dd09c67fc',
    });
    assert.equal(read.type, 'tool_result');
    assert.equal(read.toolName, 'heatmap_read');
    assert.equal(read.restStatus.status, 'COMPLETED');
  });

  it('maintains multi-turn context, asks missing params, and requires confirmation for paid heatmap', async () => {
    const { orchestrator, calledTools } = createDeps();

    const turn1 = await orchestrator.handleUserMessage({
      message: 'Generate a heatmap for Phoenix.',
    });
    assert.equal(turn1.type, 'message');
    assert.match(turn1.reply, /What date/i);

    const turn2 = await orchestrator.handleUserMessage({
      conversationId: turn1.conversationId,
      message: 'July 15, 2024',
    });
    assert.equal(turn2.type, 'confirmation_required');
    assert.equal(turn2.toolName, 'heatmap');
    assert.equal(calledTools.length, 0);

    const confirmed = await orchestrator.handleConfirm({
      conversationId: turn1.conversationId,
      confirmationId: turn2.confirmationId,
      approved: true,
    });
    assert.equal(confirmed.type, 'executed');
    assert.equal(confirmed.activityId, 'new-act-999');
    assert.equal(confirmed.actualCostCredits, 4220);
    assert.equal(calledTools.length, 1);
  });

  it('handles LLM provider failure safely with 502', async () => {
    const failingLlm = createLlmAdapter({
      llmConfig: { apiKey: 'test-llm-key', provider: 'openai' },
      fetchImpl: async () => new Response('Bad Gateway', { status: 502 }),
    });
    const mockMcp = { listTools: async () => MOCK_TOOLS };
    const orchestrator = createAiOrchestratorService({
      mcpClient: mockMcp,
      toolRegistry: createMcpToolRegistry(mockMcp),
      llm: failingLlm,
    });

    await assert.rejects(
      () => orchestrator.handleUserMessage({ message: 'Hello' }),
      (err) => err.statusCode === 502
    );
  });
});

describe('Chat HTTP endpoints validation and safety', () => {
  it('validates /api/chat/message, /api/chat/confirm, and /api/chat/cancel over HTTP', async () => {
    const http = await import('node:http');
    const { default: app } = await import('../src/app.js');
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    try {
      const badMsg = await fetch(`${base}/api/chat/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   ' }),
      });
      assert.equal(badMsg.status, 400);

      const badConfirm = await fetch(`${base}/api/chat/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationId: 'nonexistent-id', approved: true }),
      });
      assert.equal(badConfirm.status, 404);

      const badCancel = await fetch(`${base}/api/chat/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(badCancel.status, 400);

      const paidPrompt = await fetch(`${base}/api/chat/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Generate a heatmap for Phoenix on 2024-07-15' }),
      });
      const paidJson = await paidPrompt.json();
      assert.equal(paidPrompt.status, 200);
      assert.equal(paidJson.type, 'confirmation_required');

      const cancelRes = await fetch(`${base}/api/chat/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: paidJson.conversationId,
          confirmationId: paidJson.confirmationId,
        }),
      });
      assert.equal(cancelRes.status, 200);

      const retryAfterCancel = await fetch(`${base}/api/chat/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: paidJson.conversationId,
          confirmationId: paidJson.confirmationId,
          approved: true,
        }),
      });
      assert.equal(retryAfterCancel.status, 409);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
