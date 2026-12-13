import { normalizeTaskState, TASK_STATES } from '../utils/taskState.js';

export const DEFAULT_POLL_INTERVAL_MS = 5000;
export const DEFAULT_MAX_POLL_DURATION_MS = 10 * 60 * 1000;
export const DEFAULT_MAX_TRANSIENT_404 = 3;
export const DEFAULT_MAX_NETWORK_ERRORS = 5;

const activePollers = new Map();

const getDefaultApiBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  return 'http://localhost:5000';
};

const safeParseJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

export const getActivePollerCount = () => activePollers.size;

/**
 * Starts automatic polling for a submitted FortyGuard heatmap task.
 * Prevents duplicate polling loops for the same activityId and supports cancellation.
 */
export const startTaskPolling = ({
  activityId,
  apiBaseUrl = getDefaultApiBaseUrl(),
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
  maxDurationMs = DEFAULT_MAX_POLL_DURATION_MS,
  maxTransient404s = DEFAULT_MAX_TRANSIENT_404,
  maxNetworkErrors = DEFAULT_MAX_NETWORK_ERRORS,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
  onStateChange,
  onComplete,
  onError,
}) => {
  if (!activityId || typeof activityId !== 'string' || !activityId.trim()) {
    throw new Error('Valid activityId is required to start polling');
  }

  const normalizedId = activityId.trim();

  if (activePollers.has(normalizedId)) {
    return activePollers.get(normalizedId);
  }

  let cancelled = false;
  let timerId = null;
  let inFlightController = null;
  let transient404Count = 0;
  let networkErrorCount = 0;
  const startedAt = now();
  const statusUrl = `${apiBaseUrl.replace(/\/+$/, '')}/api/temperature/status/${encodeURIComponent(normalizedId)}`;

  const cleanup = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (inFlightController) {
      inFlightController.abort();
      inFlightController = null;
    }
    activePollers.delete(normalizedId);
  };

  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    cleanup();
  };

  const emitState = (state, extra = {}) => {
    if (cancelled) return;
    onStateChange?.(state, extra);
  };

  const failTask = (message, details = null) => {
    cleanup();
    if (cancelled) return;
    emitState(TASK_STATES.FAILED, { error: message, details });
    onError?.(new Error(message), details);
  };

  const timeoutTask = () => {
    cleanup();
    if (cancelled) return;
    emitState(TASK_STATES.TIMED_OUT, {
      error: 'Polling exceeded maximum duration',
    });
  };

  const scheduleNextPoll = () => {
    if (cancelled) return;
    const elapsed = now() - startedAt;
    if (elapsed >= maxDurationMs) {
      timeoutTask();
      return;
    }
    const nextDelay = Math.min(intervalMs, maxDurationMs - elapsed);
    timerId = setTimeout(pollOnce, nextDelay);
  };

  const pollOnce = async () => {
    if (cancelled) return;

    if (now() - startedAt >= maxDurationMs) {
      timeoutTask();
      return;
    }

    inFlightController = new AbortController();

    let response;
    try {
      response = await fetchImpl(statusUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: inFlightController.signal,
      });
      networkErrorCount = 0;
    } catch (error) {
      inFlightController = null;
      if (cancelled || error?.name === 'AbortError') {
        return;
      }

      networkErrorCount += 1;
      if (networkErrorCount > maxNetworkErrors) {
        failTask('Network failure while checking heatmap status', {
          reason: error?.message || 'Network error',
        });
        return;
      }

      scheduleNextPoll();
      return;
    }

    inFlightController = null;
    if (cancelled) return;

    const payload = await safeParseJson(response);

    if (!response.ok) {
      if (response.status === 404) {
        transient404Count += 1;
        if (transient404Count <= maxTransient404s) {
          scheduleNextPoll();
          return;
        }
      }

      const errorMessage =
        payload?.message ||
        `Status check failed with HTTP ${response.status}`;
      failTask(errorMessage, payload?.details || { status: response.status });
      return;
    }

    transient404Count = 0;

    const resolvedState =
      payload?.status && Object.values(TASK_STATES).includes(payload.status)
        ? payload.status
        : normalizeTaskState(payload?.providerStatus ?? payload?.data?.status);

    if (resolvedState === TASK_STATES.COMPLETED) {
      const resultPayload =
        payload?.result !== undefined
          ? payload.result
          : payload?.data ?? null;
      cleanup();
      if (cancelled) return;
      emitState(TASK_STATES.COMPLETED, {
        result: resultPayload,
        providerStatus: payload?.providerStatus,
      });
      onComplete?.(resultPayload);
      return;
    }

    if (resolvedState === TASK_STATES.FAILED) {
      const message =
        payload?.data?.message ||
        payload?.message ||
        'FortyGuard task failed';
      failTask(message, payload?.data || null);
      return;
    }

    if (resolvedState === TASK_STATES.PROCESSING) {
      emitState(TASK_STATES.PROCESSING, {
        providerStatus: payload?.providerStatus,
      });
    }

    scheduleNextPoll();
  };

  const handle = { activityId: normalizedId, cancel };
  activePollers.set(normalizedId, handle);

  emitState(TASK_STATES.SUBMITTED);
  pollOnce();

  return handle;
};
