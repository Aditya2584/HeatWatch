import { Menu, RefreshCw } from 'lucide-react';
import { LocationSelector } from './LocationSelector.jsx';

export function DashboardHeader({
  selectedCityId,
  onSelectCity,
  onRefresh,
  isRefreshing = false,
  disableCityChange = false,
  backendStatus,
  onOpenSidebar,
}) {
  return (
    <header className="border-b border-slate-800/80 bg-slate-900/50 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation"
            className="mt-0.5 rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight text-white">
                Urban Heat Intelligence
              </h1>
              {backendStatus && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    backendStatus === 'online'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      backendStatus === 'online'
                        ? 'bg-emerald-400'
                        : 'bg-rose-400'
                    }`}
                  />
                  {backendStatus === 'online' ? 'API Connected' : 'API Offline'}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Monitor urban surface heat anomalies and run asynchronous FortyGuard heatmap analyses.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LocationSelector
            selectedCityId={selectedCityId}
            onChange={onSelectCity}
            disabled={disableCityChange}
          />

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 text-cyan-400 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default DashboardHeader;
