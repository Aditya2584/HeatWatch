import { extractFeatureTemperature } from '../utils/geospatial.js';
import { EmptyState } from './EmptyState.jsx';

export function FeatureDetails({ feature, featureIndex, onClear }) {
  if (!feature) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
        <h3 className="text-sm font-semibold text-white">
          Selected Feature Details
        </h3>
        <p className="mb-4 text-xs text-slate-400">
          Click any feature on the map to inspect its properties
        </p>
        <EmptyState
          title="No feature selected"
          description="Select a polygon or point on the map once heatmap results are loaded."
        />
      </div>
    );
  }

  const temperature = extractFeatureTemperature(feature);
  const featureId = feature.id ?? feature.properties?.id ?? `#${(featureIndex ?? 0) + 1}`;
  const properties = feature.properties && typeof feature.properties === 'object'
    ? Object.entries(feature.properties)
    : [];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Selected Feature Details
          </h3>
          <p className="font-mono text-xs text-cyan-300">ID: {String(featureId)}</p>
        </div>
        {typeof onClear === 'function' && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-md border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      <dl className="mt-3 divide-y divide-slate-800/80 text-xs">
        <div className="flex items-center justify-between py-2">
          <dt className="text-slate-400">Temperature</dt>
          <dd className="font-mono font-semibold text-orange-300">
            {temperature !== null ? String(temperature) : 'Not provided'}
          </dd>
        </div>
        <div className="flex items-center justify-between py-2">
          <dt className="text-slate-400">Geometry Type</dt>
          <dd className="font-mono text-slate-200">
            {feature.geometry?.type || 'Unknown'}
          </dd>
        </div>

        {properties.map(([key, value]) => (
          <div key={key} className="flex items-center justify-between gap-4 py-2">
            <dt className="text-slate-400">{key}</dt>
            <dd className="truncate font-mono text-slate-200">
              {typeof value === 'object' && value !== null
                ? JSON.stringify(value)
                : String(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default FeatureDetails;
