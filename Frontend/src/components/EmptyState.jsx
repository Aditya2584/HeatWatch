import { Info } from 'lucide-react';

export function EmptyState({ title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-6 py-8 text-center">
      <Info className="h-5 w-5 text-slate-500" />
      <p className="mt-2 text-sm font-medium text-slate-300">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

export default EmptyState;
