import { ApiClientError } from './temperatureApi.js';

const getApiBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  return 'http://localhost:5000';
};

const requestChatJson = async (
  path,
  options = {},
  fetchImpl = globalThis.fetch
) => {
  const url = `${getApiBaseUrl()}${path}`;

  let response;
  try {
    response = await fetchImpl(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    throw new ApiClientError(
      'Unable to reach HeatWatch chat backend.',
      0,
      { reason: error?.message || 'Network error' }
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiClientError(
      data?.message || `Chat request failed with HTTP ${response.status}`,
      response.status,
      data?.details || null
    );
  }

  return data;
};

export const fetchChatTools = (fetchImpl) =>
  requestChatJson('/api/chat/tools', { method: 'GET' }, fetchImpl);

export const sendChatMessage = ({ conversationId, message }, fetchImpl) =>
  requestChatJson(
    '/api/chat/message',
    {
      method: 'POST',
      body: JSON.stringify({
        ...(conversationId ? { conversationId } : {}),
        message,
      }),
    },
    fetchImpl
  );

export const confirmChatOperation = (
  { conversationId, confirmationId, approved = true },
  fetchImpl
) =>
  requestChatJson(
    '/api/chat/confirm',
    {
      method: 'POST',
      body: JSON.stringify({
        conversationId,
        confirmationId,
        approved,
      }),
    },
    fetchImpl
  );

export const cancelChatOperation = (
  { conversationId, confirmationId },
  fetchImpl
) =>
  requestChatJson(
    '/api/chat/cancel',
    {
      method: 'POST',
      body: JSON.stringify({
        conversationId,
        confirmationId,
      }),
    },
    fetchImpl
  );
