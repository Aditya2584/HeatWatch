import crypto from 'node:crypto';

const MAX_MESSAGES_PER_CONVERSATION = 50;

export const createConversationService = () => {
  const conversations = new Map();

  const getOrCreateConversation = (conversationId) => {
    const id =
      typeof conversationId === 'string' && conversationId.trim()
        ? conversationId.trim()
        : crypto.randomUUID();

    if (!conversations.has(id)) {
      conversations.set(id, {
        id,
        messages: [],
        context: {
          city: null,
          date: null,
          time: null,
          lastActivityId: null,
        },
        updatedAt: Date.now(),
      });
    }

    return conversations.get(id);
  };

  const appendMessage = (conversationId, role, content, metadata = null) => {
    const conv = getOrCreateConversation(conversationId);
    conv.messages.push({
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(metadata ? { metadata } : {}),
    });

    if (conv.messages.length > MAX_MESSAGES_PER_CONVERSATION) {
      conv.messages = conv.messages.slice(-MAX_MESSAGES_PER_CONVERSATION);
    }

    conv.updatedAt = Date.now();
    return conv;
  };

  const updateContext = (conversationId, patch = {}) => {
    const conv = getOrCreateConversation(conversationId);
    conv.context = { ...conv.context, ...patch };
    conv.updatedAt = Date.now();
    return conv.context;
  };

  const getContext = (conversationId) => {
    const conv = getOrCreateConversation(conversationId);
    return { ...conv.context };
  };

  return {
    getOrCreateConversation,
    appendMessage,
    updateContext,
    getContext,
  };
};

export const conversationService = createConversationService();
