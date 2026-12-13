import { TASK_STATES } from '../utils/taskState.js';

const STATUS_CONFIG = {
  [TASK_STATES.SUBMITTED]: {
    message: 'Your heatmap request has been submitted.',
    badge: 'Submitted',
    containerClass: 'border-sky-800/70 bg-sky-950/40 text-sky-100',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    isLoading: true,
  },
  [TASK_STATES.PROCESSING]: {
    message: 'FortyGuard is processing your heatmap...',
    badge: 'Processing',
    containerClass: 'border-amber-800/70 bg-amber-950/30 text-amber-100',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    isLoading: true,
  },
  [TASK_STATES.COMPLETED]: {
    message: 'Heatmap generated successfully.',
    badge: 'Completed',
    containerClass: 'border-emerald-800/70 bg-emerald-950/30 text-emerald-100',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    isLoading: false,
  },
  [TASK_STATES.FAILED]: {
    message: 'Unable to generate heatmap.',
    badge: 'Failed',
    containerClass: 'border-rose-800/70 bg-rose-950/30 text-rose-100',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    isLoading: false,
  },
  [TASK_STATES.TIMED_OUT]: {
    message: 'Processing is taking longer than expected.',
    badge: 'Timed Out',
    containerClass: 'border-orange-800/70 bg-orange-950/30 text-orange-100',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
    isLoading: false,
  },
};

export function TaskStatus({ status, activityId, error, onCancel }) {
  if (!status && !activityId) {
    return null;
  }

  const current = STATUS_CONFIG[status] || STATUS_CONFIG[TASK_STATES.SUBMITTED];

  return (
    <section
      aria-live="polite"
      className={`w-full rounded-xl border p-5 transition-colors ${current.containerClass}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          {current.isLoading && (
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
          )}
          <div>
            <p className="text-sm font-medium">{current.message}</p>
            {activityId && (
              <p className="mt-1 font-mono text-xs opacity-75">
                Activity ID: {activityId}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${current.badgeClass}`}
          >
            {current.badge}
          </span>
          {current.isLoading && typeof onCancel === 'function' && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {error && (status === TASK_STATES.FAILED || status === TASK_STATES.TIMED_OUT) && (
        <p className="mt-3 rounded-md bg-black/25 px-3 py-2 text-xs opacity-90">
          {error}
        </p>
      )}
    </section>
  );
}

export default TaskStatus;
