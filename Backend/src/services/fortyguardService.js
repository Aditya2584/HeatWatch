import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { normalizeTaskState, TASK_STATES } from '../utils/taskState.js';

const PROVIDER_ERROR_MESSAGES = {
  400: 'Invalid request to FortyGuard API',
  401: 'Invalid FortyGuard API key',
  403: 'Insufficient FortyGuard plan permissions',
  404: 'FortyGuard resource not found',
  422: 'Invalid request to FortyGuard API',
  429: 'FortyGuard rate limit exceeded',
  500: 'FortyGuard provider server error',
};

const parseResponseBody = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (!text) {
    return null;
  }

  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
};

const buildProviderError = (status, body) => {
  const mappedMessage =
    PROVIDER_ERROR_MESSAGES[status] ||
    (status >= 500
      ? 'FortyGuard provider server error'
      : 'FortyGuard API request failed');

  const safeDetails = {
    providerStatus: status,
  };

  if (body && typeof body === 'object') {
    const providerMessage = body.message || body.error || body.detail;
    if (providerMessage) {
      safeDetails.providerMessage = providerMessage;
    }
    if (body.errors) {
      safeDetails.providerErrors = body.errors;
    }
  } else if (typeof body === 'string') {
    safeDetails.providerMessage = body;
  }

  const propagatedStatus =
    PROVIDER_ERROR_MESSAGES[status] || status >= 400 ? status : 502;

  return new AppError(mappedMessage, propagatedStatus, safeDetails);
};

const requestFortyGuard = async (path, { method = 'GET', body, ...options } = {}) => {
  const apiKey =
    options.apiKey !== undefined ? options.apiKey : config.fortyguard.apiKey;
  const baseUrl = options.baseUrl || config.fortyguard.baseUrl;
  const timeoutMs = options.timeoutMs || config.fortyguard.timeoutMs;
  const fetchImpl = options.fetchImpl || fetch;

  if (!apiKey || !String(apiKey).trim()) {
    throw new AppError('FortyGuard API key is not configured', 500);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const endpoint = `${baseUrl.replace(/\/+$/, '')}${normalizedPath}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const fetchOptions = {
    method,
    headers: {
      Accept: 'application/json',
      'api-key': apiKey,
    },
    signal: controller.signal,
  };

  if (body !== undefined) {
    fetchOptions.headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetchImpl(endpoint, fetchOptions);
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new AppError('FortyGuard API request timed out', 504);
    }
    throw new AppError('Unable to reach FortyGuard API', 502, {
      reason: error?.message || 'Network request failed',
    });
  } finally {
    clearTimeout(timeoutId);
  }

  const responseBody = await parseResponseBody(response);

  if (!response.ok) {
    throw buildProviderError(response.status, responseBody);
  }

  return { status: response.status, body: responseBody };
};

/**
 * Submits a heatmap calculation request to the FortyGuard Temperature API.
 * Does not retry on failure to avoid duplicate task submissions.
 */
export const submitHeatmapTask = async (payload, options = {}) => {
  const { status, body: responseBody } = await requestFortyGuard('/heatmap', {
    method: 'POST',
    body: payload,
    ...options,
  });

  const activityId =
    responseBody?.data?.activity_id ?? responseBody?.activity_id;

  if (!activityId) {
    throw new AppError(
      'FortyGuard API response did not include an activity_id',
      502,
      { providerStatus: status }
    );
  }

  return {
    activityId,
    providerResponse: responseBody,
  };
};

/**
 * Queries the FortyGuard task status endpoint for a given activity ID.
 * Preserves the provider payload structure without fabricating missing fields.
 */
export const getTaskStatus = async (activityId, options = {}) => {
  if (typeof activityId !== 'string' || !activityId.trim()) {
    throw new AppError('Valid activityId is required', 400);
  }

  const trimmedId = activityId.trim();
  const { body: responseBody } = await requestFortyGuard(
    `/status/${encodeURIComponent(trimmedId)}`,
    {
      method: 'GET',
      ...options,
    }
  );

  const providerData =
    responseBody && typeof responseBody === 'object'
      ? responseBody.data ?? responseBody
      : null;

  const providerStatus =
    responseBody?.data?.status ?? responseBody?.status ?? null;

  const normalizedStatus = normalizeTaskState(providerStatus);

  return {
    activityId: trimmedId,
    status: normalizedStatus,
    providerStatus,
    data: providerData,
    result: normalizedStatus === TASK_STATES.COMPLETED ? providerData : null,
  };
};
