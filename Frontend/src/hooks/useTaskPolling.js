import { useCallback, useEffect, useRef, useState } from 'react';
import { startTaskPolling } from '../services/taskPollingService.js';
import { TASK_STATES } from '../utils/taskState.js';

const INITIAL_STATE = {
  activityId: null,
  status: null,
  result: null,
  error: null,
};

export const useTaskPolling = (activityId, options = {}) => {
  const { apiBaseUrl, intervalMs, maxDurationMs } = options;
  const [taskState, setTaskState] = useState(INITIAL_STATE);
  const pollerRef = useRef(null);

  const cancel = useCallback(() => {
    pollerRef.current?.cancel();
    pollerRef.current = null;
  }, []);

  useEffect(() => {
    if (!activityId) {
      return undefined;
    }

    const handle = startTaskPolling({
      activityId,
      ...(apiBaseUrl !== undefined ? { apiBaseUrl } : {}),
      ...(intervalMs !== undefined ? { intervalMs } : {}),
      ...(maxDurationMs !== undefined ? { maxDurationMs } : {}),
      onStateChange: (nextState, extra) => {
        setTaskState((prev) => ({
          activityId,
          status: nextState,
          result: nextState === TASK_STATES.SUBMITTED ? null : prev.result,
          error:
            extra?.error ??
            (nextState === TASK_STATES.SUBMITTED ? null : prev.error),
        }));
      },
      onComplete: (completedResult) => {
        setTaskState((prev) => ({
          ...prev,
          activityId,
          status: TASK_STATES.COMPLETED,
          result: completedResult ?? null,
          error: null,
        }));
      },
      onError: (err) => {
        setTaskState((prev) => ({
          ...prev,
          activityId,
          status: TASK_STATES.FAILED,
          error: err?.message || 'Unable to generate heatmap.',
        }));
      },
    });

    pollerRef.current = handle;

    return () => {
      handle.cancel();
      pollerRef.current = null;
    };
  }, [activityId, apiBaseUrl, intervalMs, maxDurationMs]);

  const active = activityId && taskState.activityId === activityId;
  const status = activityId
    ? active
      ? taskState.status
      : TASK_STATES.SUBMITTED
    : null;
  const result = active ? taskState.result : null;
  const error = active ? taskState.error : null;
  const isPolling =
    status === TASK_STATES.SUBMITTED || status === TASK_STATES.PROCESSING;

  return { status, result, error, isPolling, cancel };
};
