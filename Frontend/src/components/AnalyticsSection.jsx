import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from './EmptyState.jsx';

export function AnalyticsSection({
  analytics,
  locationComparisons,
  selectedCity,
  date,
  time,
  activityId,
  taskStatus,
}) {
  const hasDistribution = analytics.distribution.length > 0;
  const hasComparisons = locationComparisons.length > 0;
  const hasMeasurements = analytics.measurements.length > 0;

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Temperature Distribution
            </h3>
            <p className="text-xs text-slate-400">
              Frequency across returned thermal grid cells
            </p>
          </div>

          {hasDistribution ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="range"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="count" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No distribution data available"
              description="Run a heatmap analysis for a supported region to view temperature distribution from the API response."
            />
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Location Comparison
            </h3>
            <p className="text-xs text-slate-400">
              Average temperatures from completed analyses in this session
            </p>
          </div>

          {hasComparisons ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={locationComparisons}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="city"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="average" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No completed location comparisons"
              description="Completed city analyses with numeric temperature summaries will appear here for comparison."
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Environmental Measurements
            </h3>
            <p className="text-xs text-slate-400">
              Additional scalar metrics returned by the provider
            </p>
          </div>

          {hasMeasurements ? (
            <dl className="divide-y divide-slate-800/80 text-sm">
              {analytics.measurements.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between py-2.5"
                >
                  <dt className="text-slate-400">{item.label}</dt>
                  <dd className="font-mono text-slate-100">
                    {String(item.value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <EmptyState
              title="No environmental measurements yet"
              description="Provider-supplied measurements will be displayed here once a task completes."
            />
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Analysis Metadata
            </h3>
            <p className="text-xs text-slate-400">
              Current request parameters and task tracking details
            </p>
          </div>

          <dl className="divide-y divide-slate-800/80 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Target Region</dt>
              <dd className="font-medium text-slate-100">
                {selectedCity.name}, {selectedCity.state}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Date &amp; Time</dt>
              <dd className="font-mono text-slate-100">
                {date} {time}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Granularity</dt>
              <dd className="font-mono text-slate-100">100</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Activity ID</dt>
              <dd className="font-mono text-xs text-cyan-300">
                {activityId || 'Not submitted'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Task Status</dt>
              <dd className="font-mono text-xs text-slate-200">
                {taskStatus || 'IDLE'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

export default AnalyticsSection;
