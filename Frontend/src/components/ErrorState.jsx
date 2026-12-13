import { AlertTriangle } from 'lucide-react';

export function ErrorState({
  title = 'Request Error',
  message,
  onRetry,
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-800/60 bg-rose-950/30 p-4 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <div>
          <p className="font-medium text-rose-200">{title}</p>
          <p className="mt-0.5 text-xs text-rose-200/80">{message}</p>
        </div>
      </div>

      {typeof onRetry === 'function' && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded-lg border border-rose-700/60 bg-rose-900/40 px-3 py-1.5 text-xs font-medium text-rose-100 transition-colors hover:bg-rose-900/70 sm:self-auto"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export default ErrorState;
