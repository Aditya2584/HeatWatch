const getApiBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  return 'http://localhost:5000';
};

const parseJsonSafely = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

export class ApiClientError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

const requestJson = async (path, options = {}, fetchImpl = globalThis.fetch) => {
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
      'Unable to reach HeatWatch backend. Please verify the server is running.',
      0,
      { reason: error?.message || 'Network error' }
    );
  }

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    const providerMessage = data?.details?.providerMessage;
    const message = providerMessage
      ? `${data?.message || 'Request failed'}: ${providerMessage}`
      : data?.message || `Request failed with status ${response.status}`;
    throw new ApiClientError(message, response.status, data?.details || null);
  }

  return data;
};

export const checkBackendHealth = (fetchImpl) =>
  requestJson('/api/health', { method: 'GET' }, fetchImpl);

export const submitHeatmapRequest = (payload, fetchImpl) =>
  requestJson(
    '/api/temperature/heatmap',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    fetchImpl
  );

export const fetchHeatmapStatus = (activityId, fetchImpl) =>
  requestJson(
    `/api/temperature/status/${encodeURIComponent(activityId)}`,
    { method: 'GET' },
    fetchImpl
  );
