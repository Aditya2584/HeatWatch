import { Download } from 'lucide-react';
import { EmptyState } from './EmptyState.jsx';

export function HeatmapAnalytics({ analytics, onExportReport, canExport = false }) {
  if (!analytics || analytics.featureCount === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Heatmap Analytics</h3>
            <p className="mb-4 text-xs text-slate-400">
              Aggregate statistics from returned geospatial features
            </p>
          </div>
          {canExport && typeof onExportReport === 'function' && (
            <button
              type="button"
              onClick={onExportReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-white"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export PDF</span>
            </button>
          )}
        </div>
        <EmptyState
          title="No heatmap features to analyze"
          description="Submit a heatmap request for a supported region to compute temperature and coverage analytics."
        />
      </div>
    );
  }

  const rows = [
    {
      label: 'Minimum Temperature',
      value:
        analytics.minTemp !== null ? String(analytics.minTemp) : 'Unavailable',
    },
    {
      label: 'Maximum Temperature',
      value:
        analytics.maxTemp !== null ? String(analytics.maxTemp) : 'Unavailable',
    },
    {
      label: 'Average Temperature',
      value:
        analytics.avgTemp !== null ? String(analytics.avgTemp) : 'Unavailable',
    },
    {
      label: 'Temperature Range',
      value:
        analytics.tempRange !== null
          ? String(analytics.tempRange)
          : 'Unavailable',
    },
    {
      label: 'Geographic Features',
      value: String(analytics.featureCount),
    },
    {
      label: 'Geometry Types',
      value: analytics.geometryTypes.join(', ') || 'Unknown',
    },
    {
      label: 'Analysis Area',
      value: analytics.analysisCity || 'Selected AOI',
    },
    {
      label: 'Analysis Date',
      value: analytics.analysisDate || 'Not specified',
    },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Heatmap Analytics</h3>
          <p className="text-xs text-slate-400">
            {analytics.hasTemperatureData
              ? `Computed from ${analytics.temperatureSampleCount} valid measurement(s)`
              : 'Geometry returned without numeric temperature measurements'}
          </p>
        </div>
        {canExport && typeof onExportReport === 'function' && (
          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            <span>Export PDF</span>
          </button>
        )}
      </div>

      <dl className="divide-y divide-slate-800/80 text-sm">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4 py-2"
          >
            <dt className="text-xs text-slate-400">{row.label}</dt>
            <dd className="font-mono text-xs text-slate-100">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default HeatmapAnalytics;
