import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GeoJSON,
  MapContainer,
  Polygon,
  TileLayer,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  buildTemperatureLegend,
  extractFeatureTemperature,
  getCityBounds,
  getTemperatureColor,
} from '../utils/geospatial.js';

function MapBoundsController({ targetBounds, mapRef }) {
  const map = useMap();

  useEffect(() => {
    mapRef.current = map;
  }, [map, mapRef]);

  useEffect(() => {
    if (targetBounds) {
      map.fitBounds(targetBounds, { padding: [24, 24], maxZoom: 15 });
    }
  }, [map, targetBounds]);

  return null;
}

export function TemperatureMap({
  selectedCity,
  geoJson,
  analytics,
  selectedFeatureIndex,
  onSelectFeature,
  onClearSelection,
}) {
  const mapRef = useRef(null);
  const [showLegend, setShowLegend] = useState(true);

  const cityBounds = useMemo(() => getCityBounds(selectedCity), [selectedCity]);
  const activeBounds = analytics?.bounds || cityBounds;
  const hasFeatures = Boolean(geoJson && geoJson.features?.length > 0);

  const cityPolygonLatLngs = useMemo(
    () =>
      selectedCity?.coordinates?.map(([lng, lat]) => [lat, lng]) || [],
    [selectedCity]
  );

  const legendStops = useMemo(
    () =>
      analytics?.hasTemperatureData
        ? buildTemperatureLegend(analytics.minTemp, analytics.maxTemp)
        : [],
    [analytics]
  );

  const geoJsonKey = useMemo(
    () =>
      `${selectedCity?.id}-${geoJson?.features?.length || 0}-${selectedFeatureIndex ?? 'none'}-${analytics?.minTemp ?? 'x'}-${analytics?.maxTemp ?? 'x'}`,
    [selectedCity?.id, geoJson?.features?.length, selectedFeatureIndex, analytics?.minTemp, analytics?.maxTemp]
  );

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleFitBounds = () => {
    if (activeBounds) {
      mapRef.current?.fitBounds(activeBounds, { padding: [24, 24], maxZoom: 15 });
    }
  };
  const handleResetView = () => {
    if (cityBounds) {
      mapRef.current?.fitBounds(cityBounds, { padding: [24, 24], maxZoom: 14 });
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Interactive Geospatial Map
          </h3>
          <p className="text-xs text-slate-400">
            {hasFeatures
              ? `${geoJson.features.length} geographic feature(s) rendered`
              : `Showing ${selectedCity.name}, ${selectedCity.state} analysis area (awaiting heatmap GeoJSON)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-1.5 text-slate-300 hover:border-cyan-500/60 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-1.5 text-slate-300 hover:border-cyan-500/60 hover:text-white"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleFitBounds}
            title="Fit analysis bounds"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/60 hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Fit Bounds</span>
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Reset map view"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/60 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLegend((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-500/60 hover:text-white"
          >
            {showLegend ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>{showLegend ? 'Hide Legend' : 'Show Legend'}</span>
          </button>
          {selectedFeatureIndex !== null && (
            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-700/60 bg-rose-950/40 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/50"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Clear Selection</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative h-[420px] w-full bg-slate-950 sm:h-[480px]">
        <MapContainer
          bounds={activeBounds || [[33.4, -112.1], [33.5, -112.0]]}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapBoundsController targetBounds={activeBounds} mapRef={mapRef} />

          {!hasFeatures && cityPolygonLatLngs.length > 0 && (
            <Polygon
              positions={cityPolygonLatLngs}
              pathOptions={{
                color: '#06b6d4',
                weight: 2,
                dashArray: '6 4',
                fillColor: '#06b6d4',
                fillOpacity: 0.1,
              }}
            />
          )}

          {hasFeatures && (
            <GeoJSON
              key={geoJsonKey}
              data={geoJson}
              style={(feature) => {
                const idx = geoJson.features.indexOf(feature);
                const isSelected = idx === selectedFeatureIndex;
                const temp = extractFeatureTemperature(feature);
                const color = getTemperatureColor(
                  temp,
                  analytics?.minTemp,
                  analytics?.maxTemp
                );

                return {
                  color: isSelected ? '#ffffff' : color,
                  weight: isSelected ? 3 : 1.5,
                  fillColor: color,
                  fillOpacity: analytics?.hasTemperatureData ? 0.55 : 0.2,
                };
              }}
              pointToLayer={(feature, latlng) => {
                const idx = geoJson.features.indexOf(feature);
                const isSelected = idx === selectedFeatureIndex;
                const temp = extractFeatureTemperature(feature);
                const color = getTemperatureColor(
                  temp,
                  analytics?.minTemp,
                  analytics?.maxTemp
                );

                return L.circleMarker(latlng, {
                  radius: isSelected ? 8 : 6,
                  color: isSelected ? '#ffffff' : color,
                  weight: isSelected ? 2.5 : 1.5,
                  fillColor: color,
                  fillOpacity: 0.8,
                });
              }}
              onEachFeature={(feature, layer) => {
                const idx = geoJson.features.indexOf(feature);
                const temp = extractFeatureTemperature(feature);
                const label =
                  temp !== null
                    ? `Feature #${idx + 1}: ${temp}`
                    : `Feature #${idx + 1} (${feature.geometry?.type || 'Geometry'})`;

                layer.bindTooltip(label, { sticky: true });
                layer.on({
                  click: () => onSelectFeature?.(feature, idx),
                });
              }}
            />
          )}
        </MapContainer>

        {showLegend && (
          <div className="pointer-events-auto absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-700/90 bg-slate-950/90 p-3 text-xs text-slate-200 shadow-lg backdrop-blur-xs">
            <p className="font-semibold text-white">
              {legendStops.length > 0 ? 'Temperature Scale' : 'Map Legend'}
            </p>
            {legendStops.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {legendStops.map((stop) => (
                  <li key={stop.label} className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 rounded-xs"
                      style={{ backgroundColor: stop.color }}
                    />
                    <span className="text-slate-300">{stop.label}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      ({stop.range})
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 max-w-[200px] text-[11px] text-slate-400">
                {hasFeatures
                  ? 'Geometry-only features (no temperature values attached).'
                  : 'Dashed cyan outline indicates the selected city AOI.'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default TemperatureMap;
