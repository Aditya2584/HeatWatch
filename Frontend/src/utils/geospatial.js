const TEMPERATURE_KEYS = [
  'average_temperature',
  'min_temperature',
  'max_temperature',
  'temperature',
  'temp',
  'surface_temp',
  'air_temp',
  'mean_temp',
  'avg_temp',
  'temp_c',
  'temp_f',
  'value',
];

const isValidCoordinatePair = (pair) =>
  Array.isArray(pair) &&
  pair.length >= 2 &&
  typeof pair[0] === 'number' &&
  typeof pair[1] === 'number' &&
  Number.isFinite(pair[0]) &&
  Number.isFinite(pair[1]) &&
  pair[0] >= -180 &&
  pair[0] <= 180 &&
  pair[1] >= -90 &&
  pair[1] <= 90;

const collectCoords = (coords, out = []) => {
  if (!Array.isArray(coords)) return out;
  if (isValidCoordinatePair(coords)) {
    out.push([coords[1], coords[0]]); // [lat, lng]
    return out;
  }
  for (const item of coords) {
    collectCoords(item, out);
  }
  return out;
};

const isValidGeometry = (geometry) => {
  if (!geometry || typeof geometry !== 'object') return false;
  if (typeof geometry.type !== 'string' || !Array.isArray(geometry.coordinates)) {
    return false;
  }
  const points = collectCoords(geometry.coordinates);
  return points.length > 0;
};

/**
 * Extracts and validates GeoJSON FeatureCollection from a FortyGuard result
 * without assuming an undocumented property name.
 */
export const extractGeoJsonFromResult = (result) => {
  if (!result || typeof result !== 'object') {
    return {
      featureCollection: null,
      validCount: 0,
      skippedCount: 0,
      geometryTypes: [],
    };
  }

  let candidate = null;
  if (result.type === 'FeatureCollection' && Array.isArray(result.features)) {
    candidate = result;
  } else if (
    result.result?.map_data?.type === 'FeatureCollection' &&
    Array.isArray(result.result.map_data.features)
  ) {
    candidate = result.result.map_data;
  } else if (
    result.map_data?.type === 'FeatureCollection' &&
    Array.isArray(result.map_data.features)
  ) {
    candidate = result.map_data;
  } else if (
    result.result?.type === 'FeatureCollection' &&
    Array.isArray(result.result.features)
  ) {
    candidate = result.result;
  } else if (
    result.geojson?.type === 'FeatureCollection' &&
    Array.isArray(result.geojson.features)
  ) {
    candidate = result.geojson;
  } else if (
    result.heatmap?.type === 'FeatureCollection' &&
    Array.isArray(result.heatmap.features)
  ) {
    candidate = result.heatmap;
  } else if (
    result.data?.type === 'FeatureCollection' &&
    Array.isArray(result.data.features)
  ) {
    candidate = result.data;
  } else if (Array.isArray(result.features)) {
    candidate = { type: 'FeatureCollection', features: result.features };
  }

  if (!candidate) {
    return {
      featureCollection: null,
      validCount: 0,
      skippedCount: 0,
      geometryTypes: [],
    };
  }

  const validFeatures = [];
  const geometryTypes = new Set();
  let skippedCount = 0;

  for (const feature of candidate.features) {
    if (
      feature &&
      feature.type === 'Feature' &&
      isValidGeometry(feature.geometry)
    ) {
      validFeatures.push(feature);
      geometryTypes.add(feature.geometry.type);
    } else {
      skippedCount += 1;
    }
  }

  return {
    featureCollection: {
      type: 'FeatureCollection',
      features: validFeatures,
    },
    validCount: validFeatures.length,
    skippedCount,
    geometryTypes: Array.from(geometryTypes),
  };
};

/**
 * Computes Leaflet [[minLat, minLng], [maxLat, maxLng]] bounds from GeoJSON.
 */
export const computeGeoJsonBounds = (featureCollection) => {
  if (!featureCollection || !Array.isArray(featureCollection.features)) {
    return null;
  }

  const allPoints = [];
  for (const feature of featureCollection.features) {
    collectCoords(feature?.geometry?.coordinates, allPoints);
  }

  if (allPoints.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const [lat, lng] of allPoints) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
};

export const getCityBounds = (city) => {
  if (!city || !Array.isArray(city.coordinates)) return null;
  const points = collectCoords(city.coordinates);
  if (points.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const [lat, lng] of points) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
};

export const extractFeatureTemperature = (feature) => {
  const props = feature?.properties;
  if (!props || typeof props !== 'object') return null;

  for (const key of TEMPERATURE_KEYS) {
    const value = props[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
};

export const getTemperatureColor = (value, min, max) => {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    typeof min !== 'number' ||
    typeof max !== 'number'
  ) {
    return '#38bdf8'; // Neutral cyan for geometry-only features
  }

  const ratio =
    max === min ? 0.5 : Math.min(1, Math.max(0, (value - min) / (max - min)));

  if (ratio < 0.25) return '#3b82f6'; // Blue (Cooler)
  if (ratio < 0.5) return '#eab308'; // Yellow (Moderate)
  if (ratio < 0.75) return '#f97316'; // Orange (Hotter)
  return '#ef4444'; // Red (Hottest)
};

export const buildTemperatureLegend = (min, max) => {
  if (
    typeof min !== 'number' ||
    typeof max !== 'number' ||
    !Number.isFinite(min) ||
    !Number.isFinite(max)
  ) {
    return [];
  }

  const span = max - min;
  const q1 = Number((min + span * 0.25).toFixed(1));
  const q2 = Number((min + span * 0.5).toFixed(1));
  const q3 = Number((min + span * 0.75).toFixed(1));

  return [
    { label: 'Cooler', color: '#3b82f6', range: `${min.toFixed(1)} – ${q1}` },
    { label: 'Moderate', color: '#eab308', range: `${q1} – ${q2}` },
    { label: 'Hotter', color: '#f97316', range: `${q2} – ${q3}` },
    { label: 'Hottest', color: '#ef4444', range: `${q3} – ${max.toFixed(1)}` },
  ];
};

export const computeHeatmapAnalytics = (featureCollection, metadata = {}) => {
  const features = featureCollection?.features || [];
  const temperatures = [];
  const geometryTypes = new Set();

  for (const feature of features) {
    if (feature?.geometry?.type) {
      geometryTypes.add(feature.geometry.type);
    }
    const temp = extractFeatureTemperature(feature);
    if (temp !== null) {
      temperatures.push(temp);
    }
  }

  const hasTemperatureData = temperatures.length > 0;
  let minTemp = null;
  let maxTemp = null;
  let avgTemp = null;
  let tempRange = null;

  if (hasTemperatureData) {
    minTemp = Number(Math.min(...temperatures).toFixed(1));
    maxTemp = Number(Math.max(...temperatures).toFixed(1));
    const sum = temperatures.reduce((acc, v) => acc + v, 0);
    avgTemp = Number((sum / temperatures.length).toFixed(1));
    tempRange = Number((maxTemp - minTemp).toFixed(1));
  }

  return {
    featureCount: features.length,
    geometryTypes: Array.from(geometryTypes),
    hasTemperatureData,
    temperatureSampleCount: temperatures.length,
    minTemp,
    maxTemp,
    avgTemp,
    tempRange,
    bounds: computeGeoJsonBounds(featureCollection),
    analysisCity: metadata.cityName || null,
    analysisDate: metadata.date || null,
  };
};
