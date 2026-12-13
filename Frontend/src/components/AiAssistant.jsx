import { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  cancelChatOperation,
  confirmChatOperation,
  fetchChatTools,
  sendChatMessage,
} from '../services/chatApi.js';
import { ErrorState } from './ErrorState.jsx';

const QUICK_PROMPTS = [
  'What is my credit balance?',
  'List my monitors',
  'Generate a heatmap for Phoenix on 2024-07-15',
];

export function AiAssistant({ onOpenActivityId }) {
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask me to check your FortyGuard credit balance, inspect an existing heatmap activity ID, or prepare a new U.S. city heatmap analysis.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);

  const [tools, setTools] = useState([]);
  const [showTools, setShowTools] = useState(false);
  const [pendingActionId, setPendingActionId] = useState(null);

  useEffect(() => {
    let active = true;
    fetchChatTools()
      .then((res) => {
        if (active && Array.isArray(res?.tools)) {
          setTools(res.tools);
        }
      })
      .catch(() => {
        // Non-blocking: tools list is informational
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSend = async (textOverride) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isSending) return;

    setError(null);
    if (!textOverride) {
      setInput('');
    }

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      const res = await sendChatMessage({ conversationId, message: trimmed });
      if (res.conversationId) {
        setConversationId(res.conversationId);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          type: res.type,
          toolName: res.toolName,
          confirmationId: res.confirmationId,
          args: res.args,
          estimatedCostNote: res.estimatedCostNote,
          expiresAt: res.expiresAt,
          data: res.data,
          trace: res.trace,
          restStatus: res.restStatus,
          confirmationState:
            res.type === 'confirmation_required' ? 'PENDING' : null,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Failed to send message to AI Assistant.');
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirm = async (msg) => {
    if (!msg.confirmationId || pendingActionId) return;
    setError(null);
    setPendingActionId(msg.confirmationId);

    try {
      const res = await confirmChatOperation({
        conversationId: conversationId || msg.conversationId,
        confirmationId: msg.confirmationId,
        approved: true,
      });

      setMessages((prev) => [
        ...prev.map((m) =>
          m.confirmationId === msg.confirmationId
            ? { ...m, confirmationState: 'CONFIRMED' }
            : m
        ),
        {
          id: `c-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          type: res.type,
          toolName: res.toolName,
          activityId: res.activityId,
          actualCostCredits: res.actualCostCredits,
          data: res.data,
          trace: res.trace,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Failed to confirm operation.');
    } finally {
      setPendingActionId(null);
    }
  };

  const handleCancel = async (msg) => {
    if (!msg.confirmationId || pendingActionId) return;
    setError(null);
    setPendingActionId(msg.confirmationId);

    try {
      const res = await cancelChatOperation({
        conversationId: conversationId || msg.conversationId,
        confirmationId: msg.confirmationId,
      });

      setMessages((prev) => [
        ...prev.map((m) =>
          m.confirmationId === msg.confirmationId
            ? { ...m, confirmationState: 'CANCELLED' }
            : m
        ),
        {
          id: `x-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          type: res.type,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Failed to cancel operation.');
    } finally {
      setPendingActionId(null);
    }
  };

  const handleResetConversation = () => {
    setConversationId(null);
    setError(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Started a new conversation. Ask me to check credits, inspect a heatmap activity ID, or prepare a heatmap analysis.',
      },
    ]);
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30">
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-white">
              HeatWatch AI Assistant
            </h2>
            <p className="text-xs text-slate-400">
              Natural-language FortyGuard MCP interface with credit confirmation protection
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTools((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-white"
          >
            <Wrench className="h-3.5 w-3.5 text-cyan-400" />
            <span>MCP Tools ({tools.length})</span>
          </button>
          <button
            type="button"
            onClick={handleResetConversation}
            className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            New Chat
          </button>
        </div>
      </div>

      {showTools && tools.length > 0 && (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <div
              key={tool.name}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-cyan-300">
                  {tool.name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    tool.readOnly
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {tool.readOnly ? 'Read-only' : 'Paid / Write'}
                </span>
              </div>
              {tool.estimatedCostNote && (
                <p className="mt-1 text-[11px] text-slate-400">
                  {tool.estimatedCostNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/75">
        <div className="max-h-[460px] min-h-[300px] space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-xl px-4 py-3 text-sm ${
                    isUser
                      ? 'bg-cyan-500/15 text-cyan-100 ring-1 ring-cyan-500/30'
                      : 'border border-slate-800 bg-slate-950/75 text-slate-200'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.type === 'confirmation_required' && (
                    <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/25 p-3 text-xs">
                      <div className="flex items-center gap-2 font-semibold text-amber-200">
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                        <span>Paid Operation Confirmation: {msg.toolName}</span>
                      </div>
                      {msg.estimatedCostNote && (
                        <p className="mt-1 text-amber-200/80">
                          {msg.estimatedCostNote}
                        </p>
                      )}
                      {msg.confirmationState === 'PENDING' ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={pendingActionId === msg.confirmationId}
                            onClick={() => handleConfirm(msg)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm &amp; Execute</span>
                          </button>
                          <button
                            type="button"
                            disabled={pendingActionId === msg.confirmationId}
                            onClick={() => handleCancel(msg)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 font-mono text-[11px] text-slate-400">
                          Status: {msg.confirmationState}
                        </p>
                      )}
                    </div>
                  )}

                  {(msg.activityId || msg.trace?.cost_credits !== undefined) && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      {msg.activityId && (
                        <span className="font-mono text-cyan-300">
                          Activity ID: {msg.activityId}
                        </span>
                      )}
                      {msg.trace?.cost_credits !== undefined && (
                        <span className="font-mono">
                          Credits: {msg.trace.cost_credits}
                        </span>
                      )}
                      {msg.activityId && typeof onOpenActivityId === 'function' && (
                        <button
                          type="button"
                          onClick={() => onOpenActivityId(msg.activityId)}
                          className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                        >
                          Track on Map
                        </button>
                      )}
                    </div>
                  )}

                  {msg.restStatus?.activityId &&
                    typeof onOpenActivityId === 'function' && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenActivityId(msg.restStatus.activityId)
                          }
                          className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
                        >
                          Load GeoJSON on HeatWatch Map
                        </button>
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              <span>Processing request...</span>
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/80 px-4 py-3">
          {error && (
            <div className="mb-3">
              <ErrorState title="Assistant Error" message={error} />
            </div>
          )}

          <div className="mb-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(prompt)}
                className="rounded-full border border-slate-700/80 bg-slate-950/60 px-3 py-1 text-xs text-slate-300 hover:border-cyan-500/60 hover:text-white disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              disabled={isSending}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask HeatWatch AI (e.g., Check my credit balance)..."
              className="flex-1 rounded-lg border border-slate-700/80 bg-slate-950/80 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export default AiAssistant;
