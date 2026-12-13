import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Flame, Thermometer, ThermometerSnowflake } from 'lucide-react';
import { Sidebar } from './components/Sidebar.jsx';
import { DashboardHeader } from './components/DashboardHeader.jsx';
import { TemperatureCard } from './components/TemperatureCard.jsx';
import { HeatmapGenerator } from './components/HeatmapGenerator.jsx';
import { AnalyticsSection } from './components/AnalyticsSection.jsx';
import { TemperatureMap } from './components/TemperatureMap.jsx';
import { HeatmapAnalytics } from './components/HeatmapAnalytics.jsx';
import { FeatureDetails } from './components/FeatureDetails.jsx';
import { LoadingState } from './components/LoadingState.jsx';
import { EmptyState } from './components/EmptyState.jsx';
import { AiAssistant } from './components/AiAssistant.jsx';
import { getPageIdFromPath, NAV_ITEMS } from './data/navigation.js';
import { buildHeatmapPayload, getCityById } from './data/cities.js';
import {
  checkBackendHealth,
  submitHeatmapRequest,
} from './services/temperatureApi.js';
import { useTaskPolling } from './hooks/useTaskPolling.js';
import { extractTemperatureAnalytics } from './utils/temperatureMetrics.js';
import {
  computeHeatmapAnalytics,
  extractGeoJsonFromResult,
} from './utils/geospatial.js';
import { downloadAnalysisReport } from './utils/reportExport.js';
import { TASK_STATES } from './utils/taskState.js';

function App() {
  const [activePage, setActivePage] = useState(() =>
    typeof window !== 'undefined'
      ? getPageIdFromPath(window.location.pathname)
      : 'overview'
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleSelectPage = useCallback((pageId) => {
    setActivePage(pageId);
    if (typeof window !== 'undefined') {
      const target = NAV_ITEMS.find((item) => item.id === pageId);
      if (target && window.location.pathname !== target.path) {
        window.history.pushState({}, '', target.path);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      setActivePage(getPageIdFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [selectedCityId, setSelectedCityId] = useState('new-york');
  const [date, setDate] = useState('2024-07-15');
  const [time, setTime] = useState('14:00');

  const [backendStatus, setBackendStatus] = useState(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(true);

  const [activityId, setActivityId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [lastSubmittedCity, setLastSubmittedCity] = useState(null);
  const [selectedFeatureIndex, setSelectedFeatureIndex] = useState(null);

  const selectedCity = useMemo(
    () => getCityById(selectedCityId),
    [selectedCityId]
  );

  const {
    status: taskStatus,
    result: taskResult,
    error: taskError,
    isPolling,
    cancel: cancelPolling,
  } = useTaskPolling(activityId);

  const { featureCollection } = useMemo(
    () => extractGeoJsonFromResult(taskResult),
    [taskResult]
  );

  const geoAnalytics = useMemo(
    () =>
      computeHeatmapAnalytics(featureCollection, {
        cityName: lastSubmittedCity
          ? `${lastSubmittedCity.name}, ${lastSubmittedCity.state}`
          : `${selectedCity.name}, ${selectedCity.state}`,
        date,
      }),
    [featureCollection, lastSubmittedCity, selectedCity, date]
  );

  const analytics = useMemo(
    () => extractTemperatureAnalytics(taskResult),
    [taskResult]
  );

  const selectedFeature = useMemo(() => {
    if (
      selectedFeatureIndex === null ||
      !featureCollection?.features?.[selectedFeatureIndex]
    ) {
      return null;
    }
    return featureCollection.features[selectedFeatureIndex];
  }, [featureCollection, selectedFeatureIndex]);

  const locationComparisons = useMemo(() => {
    if (
      taskStatus === TASK_STATES.COMPLETED &&
      analytics.average !== null &&
      lastSubmittedCity
    ) {
      return [{ city: lastSubmittedCity.name, average: analytics.average }];
    }
    return [];
  }, [taskStatus, analytics.average, lastSubmittedCity]);

  const verifyBackend = useCallback(async () => {
    setIsCheckingHealth(true);
    try {
      await checkBackendHealth();
      setBackendStatus('online');
    } catch {
      setBackendStatus('offline');
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then(() => {
        if (active) setBackendStatus('online');
      })
      .catch(() => {
        if (active) setBackendStatus('offline');
      })
      .finally(() => {
        if (active) setIsCheckingHealth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCityChange = (cityId) => {
    setSelectedCityId(cityId);
    setSelectedFeatureIndex(null);
  };

  const handleGenerateHeatmap = async () => {
    if (isSubmitting || isPolling) return;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      setSubmitError('Please select a valid analysis date and time.');
      return;
    }

    setSubmitError(null);
    setSelectedFeatureIndex(null);
    setIsSubmitting(true);
    setActivityId(null);

    try {
      const payload = buildHeatmapPayload({
        city: selectedCity,
        date,
        time,
      });
      const response = await submitHeatmapRequest(payload);
      setLastSubmittedCity(selectedCity);
      setActivityId(response.activityId);
    } catch (err) {
      setSubmitError(err?.message || 'Failed to submit heatmap request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage);

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          selectedCityId={selectedCityId}
          onSelectCity={handleCityChange}
          onRefresh={verifyBackend}
          isRefreshing={isCheckingHealth}
          disableCityChange={isSubmitting || isPolling}
          backendStatus={backendStatus}
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
          {isCheckingHealth && backendStatus === null && (
            <LoadingState message="Connecting to HeatWatch backend..." />
          )}

          {activeNav && !activeNav.implemented ? (
            <EmptyState
              title={`${activeNav.label} — Upcoming Milestone`}
              description="This section is reserved for a later milestone and does not contain placeholder data."
            />
          ) : activePage === 'assistant' ? (
            <AiAssistant
              onOpenActivityId={(id) => {
                setActivityId(id);
                handleSelectPage('overview');
              }}
            />
          ) : (
            <>
              {activePage === 'overview' && (
                <section
                  aria-label="Overview Metrics"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                  <TemperatureCard
                    label="Average Temperature"
                    value={geoAnalytics.avgTemp ?? analytics.average}
                    tone="orange"
                    icon={Thermometer}
                    subtitle={
                      geoAnalytics.temperatureSampleCount > 0
                        ? `From ${geoAnalytics.temperatureSampleCount} grid samples`
                        : 'Awaiting completed heatmap'
                    }
                  />
                  <TemperatureCard
                    label="Maximum Temperature"
                    value={geoAnalytics.maxTemp ?? analytics.maximum}
                    tone="red"
                    icon={Flame}
                    subtitle="Peak surface reading"
                  />
                  <TemperatureCard
                    label="Minimum Temperature"
                    value={geoAnalytics.minTemp ?? analytics.minimum}
                    tone="cyan"
                    icon={ThermometerSnowflake}
                    subtitle="Coolest surface reading"
                  />
                  <TemperatureCard
                    label="Analysis Status"
                    value={taskStatus || 'IDLE'}
                    tone="neutral"
                    icon={Activity}
                    subtitle={
                      activityId
                        ? `Task: ${activityId}`
                        : 'No active heatmap task'
                    }
                  />
                </section>
              )}

              <HeatmapGenerator
                selectedCity={selectedCity}
                date={date}
                time={time}
                onDateChange={setDate}
                onTimeChange={setTime}
                onGenerate={handleGenerateHeatmap}
                isSubmitting={isSubmitting}
                isPolling={isPolling}
                activityId={activityId}
                taskStatus={taskStatus}
                taskError={taskError}
                submitError={submitError}
                onCancelTask={cancelPolling}
              />

              {(activePage === 'overview' || activePage === 'explorer') && (
                <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                  <div className="xl:col-span-2">
                    <TemperatureMap
                      selectedCity={selectedCity}
                      geoJson={featureCollection}
                      analytics={geoAnalytics}
                      selectedFeatureIndex={selectedFeatureIndex}
                      onSelectFeature={(_feature, idx) =>
                        setSelectedFeatureIndex(idx)
                      }
                      onClearSelection={() => setSelectedFeatureIndex(null)}
                    />
                  </div>

                  <div className="space-y-6">
                    <HeatmapAnalytics
                      analytics={geoAnalytics}
                      canExport={taskStatus === TASK_STATES.COMPLETED}
                      onExportReport={() =>
                        downloadAnalysisReport({
                          city: lastSubmittedCity || selectedCity,
                          date,
                          time,
                          activityId,
                          taskStatus,
                          geoAnalytics,
                          measurements: analytics.measurements,
                        })
                      }
                    />
                    <FeatureDetails
                      feature={selectedFeature}
                      featureIndex={selectedFeatureIndex}
                      onClear={() => setSelectedFeatureIndex(null)}
                    />
                  </div>
                </section>
              )}

              {(activePage === 'overview' || activePage === 'analysis') && (
                <AnalyticsSection
                  analytics={analytics}
                  locationComparisons={locationComparisons}
                  selectedCity={selectedCity}
                  date={date}
                  time={time}
                  activityId={activityId}
                  taskStatus={taskStatus}
                />
              )}

              {taskResult && (
                <details className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300">
                  <summary className="cursor-pointer font-medium text-slate-200">
                    Raw Provider Result (Debug)
                  </summary>
                  <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                    {JSON.stringify(taskResult, null, 2)}
                  </pre>
                </details>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
