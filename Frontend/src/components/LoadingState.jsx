import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-6 text-sm text-slate-300">
      <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
      <span>{message}</span>
    </div>
  );
}

export default LoadingState;
