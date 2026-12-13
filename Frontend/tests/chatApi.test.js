import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelChatOperation,
  confirmChatOperation,
  fetchChatTools,
  sendChatMessage,
} from '../src/services/chatApi.js';
import { getPageIdFromPath } from '../src/data/navigation.js';

describe('Frontend chatApi client and AI Assistant route', () => {
  it('resolves /ai-assistant path to assistant page id', () => {
    assert.equal(getPageIdFromPath('/ai-assistant'), 'assistant');
    assert.equal(getPageIdFromPath('/'), 'overview');
  });

  it('calls /api/chat/tools, /message, /confirm, and /cancel cleanly', async () => {
    const calls = [];
    const mockFetch = async (url, init) => {
      calls.push({ url, method: init.method });
      return new Response(
        JSON.stringify({ success: true, tools: [{ name: 'credit_balance' }] }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };

    const tools = await fetchChatTools(mockFetch);
    assert.equal(tools.tools.length, 1);

    await sendChatMessage({ conversationId: 'c1', message: 'Hi' }, mockFetch);
    await confirmChatOperation(
      { conversationId: 'c1', confirmationId: 'conf1', approved: true },
      mockFetch
    );
    await cancelChatOperation(
      { conversationId: 'c1', confirmationId: 'conf1' },
      mockFetch
    );

    assert.equal(calls.length, 4);
    assert.match(calls[0].url, /\/api\/chat\/tools$/);
    assert.match(calls[1].url, /\/api\/chat\/message$/);
    assert.match(calls[2].url, /\/api\/chat\/confirm$/);
    assert.match(calls[3].url, /\/api\/chat\/cancel$/);
  });
});
