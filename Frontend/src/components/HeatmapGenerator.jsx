import { Calendar, Clock, Play } from 'lucide-react';
import { TaskStatus } from './TaskStatus.jsx';
import { ErrorState } from './ErrorState.jsx';

export function HeatmapGenerator({
  selectedCity,
  date,
  time,
  onDateChange,
  onTimeChange,
  onGenerate,
  isSubmitting,
  isPolling,
  activityId,
  taskStatus,
  taskError,
  submitError,
  onCancelTask,
}) {
  const isBusy = isSubmitting || isPolling;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isBusy) {
      onGenerate();
    }
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 sm:p-6">
      <div className="flex flex-col gap-1 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">
            Heatmap Analysis Generator
          </h2>
          <p className="text-xs text-slate-400">
            Submit an area of interest to FortyGuard via the HeatWatch backend.
          </p>
        </div>
        <span className="mt-2 inline-flex w-fit items-center rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-300 sm:mt-0">
          Target: {selectedCity.name}, {selectedCity.state}
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="block text-xs font-medium text-slate-400">
            Selected City
          </label>
          <div className="mt-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200">
            {selectedCity.name}, {selectedCity.state}
          </div>
        </div>

        <div>
          <label
            htmlFor="analysis-date"
            className="block text-xs font-medium text-slate-400"
          >
            Analysis Date
          </label>
          <div className="relative mt-1.5">
            <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="analysis-date"
              type="date"
              required
              value={date}
              disabled={isBusy}
              onChange={(e) => onDateChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 py-2 pl-9 pr-3 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="analysis-time"
            className="block text-xs font-medium text-slate-400"
          >
            Analysis Time
          </label>
          <div className="relative mt-1.5">
            <Clock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="analysis-time"
              type="time"
              required
              value={time}
              disabled={isBusy}
              onChange={(e) => onTimeChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 py-2 pl-9 pr-3 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            <Play className="h-4 w-4" />
            <span>
              {isSubmitting
                ? 'Submitting...'
                : isPolling
                  ? 'Processing...'
                  : 'Generate Heatmap'}
            </span>
          </button>
        </div>
      </form>

      {submitError && (
        <div className="mt-4">
          <ErrorState title="Submission Failed" message={submitError} />
        </div>
      )}

      {(taskStatus || activityId) && (
        <div className="mt-4">
          <TaskStatus
            status={taskStatus}
            activityId={activityId}
            error={taskError}
            onCancel={onCancelTask}
          />
        </div>
      )}
    </section>
  );
}

export default HeatmapGenerator;
