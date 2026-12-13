export const TASK_STATES = Object.freeze({
  SUBMITTED: 'SUBMITTED',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  TIMED_OUT: 'TIMED_OUT',
});

const PROVIDER_STATE_MAP = {
  processing: TASK_STATES.PROCESSING,
  completed: TASK_STATES.COMPLETED,
  succeeded: TASK_STATES.COMPLETED,
  failed: TASK_STATES.FAILED,
  error: TASK_STATES.FAILED,
};

/**
 * Normalizes a FortyGuard provider status string into an application task state.
 * Unknown or missing states return 'UNKNOWN' and are never treated as successful.
 */
export const normalizeTaskState = (providerStatus) => {
  if (typeof providerStatus !== 'string') {
    return 'UNKNOWN';
  }

  const key = providerStatus.trim().toLowerCase();
  return PROVIDER_STATE_MAP[key] || 'UNKNOWN';
};
