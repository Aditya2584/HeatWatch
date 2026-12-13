const TEMPERATURE_KEYS = [
  'average_temperature',
  'min_temperature',
  'max_temperature',
  'temperature',
  'temp',
  'surface_temp',
  'air_temp',
  'value',
  'temp_c',
  'temp_f',
];

const extractNumericTemperatures = (result) => {
  if (!result || typeof result !== 'object') {
    return [];
  }

  const values = [];

  const scanFeatures = (features) => {
    if (!Array.isArray(features)) return;
    for (const feature of features) {
      const props = feature?.properties;
      if (!props || typeof props !== 'object') continue;
      for (const key of TEMPERATURE_KEYS) {
        if (typeof props[key] === 'number' && Number.isFinite(props[key])) {
          values.push(props[key]);
          break;
        }
      }
    }
  };

  scanFeatures(result.result?.map_data?.features);
  scanFeatures(result.map_data?.features);
  scanFeatures(result.features);
  scanFeatures(result.geojson?.features);
  scanFeatures(result.heatmap?.features);

  return values;
};

/**
 * Derives real temperature summary metrics and distribution buckets from a
 * completed FortyGuard result. Returns null / empty arrays when unavailable.
 */
export const extractTemperatureAnalytics = (result) => {
  if (!result || typeof result !== 'object') {
    return {
      average: null,
      maximum: null,
      minimum: null,
      sampleCount: 0,
      distribution: [],
      measurements: [],
    };
  }

  const samples = extractNumericTemperatures(result);
  const providerStats =
    result.result?.stats_data?.temperature_stats ||
    result.stats_data?.temperature_stats ||
    null;

  let average =
    typeof providerStats?.mean === 'number'
      ? Number(providerStats.mean.toFixed(1))
      : typeof result.average_temperature === 'number'
        ? result.average_temperature
        : null;
  let maximum =
    typeof providerStats?.maximum === 'number'
      ? Number(providerStats.maximum.toFixed(1))
      : typeof result.max_temperature === 'number'
        ? result.max_temperature
        : null;
  let minimum =
    typeof providerStats?.minimum === 'number'
      ? Number(providerStats.minimum.toFixed(1))
      : typeof result.min_temperature === 'number'
        ? result.min_temperature
        : null;

  if (samples.length > 0) {
    const sum = samples.reduce((acc, v) => acc + v, 0);
    if (average === null) average = Number((sum / samples.length).toFixed(1));
    if (maximum === null) maximum = Number(Math.max(...samples).toFixed(1));
    if (minimum === null) minimum = Number(Math.min(...samples).toFixed(1));
  }

  const distribution = [];
  if (samples.length > 0 && minimum !== null && maximum !== null) {
    const span = Math.max(maximum - minimum, 1);
    const bucketCount = Math.min(5, Math.max(3, samples.length));
    const step = span / bucketCount;
    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const low = Number((minimum + idx * step).toFixed(1));
      const high = Number((minimum + (idx + 1) * step).toFixed(1));
      return { range: `${low}–${high}`, count: 0 };
    });

    for (const val of samples) {
      const idx = Math.min(
        bucketCount - 1,
        Math.floor(((val - minimum) / span) * bucketCount)
      );
      buckets[idx].count += 1;
    }
    distribution.push(...buckets);
  }

  const measurements = [];
  if (typeof providerStats?.standard_deviation === 'number') {
    measurements.push({
      label: 'standard_deviation',
      value: Number(providerStats.standard_deviation.toFixed(4)),
    });
  }
  for (const [key, val] of Object.entries(result)) {
    if (
      [
        'status',
        'activity_id',
        'features',
        'geojson',
        'heatmap',
        'map_data',
        'result',
        'stats_data',
      ].includes(key)
    ) {
      continue;
    }
    if (typeof val === 'string' || typeof val === 'number') {
      measurements.push({ label: key, value: val });
    }
  }

  return {
    average,
    maximum,
    minimum,
    sampleCount: samples.length,
    distribution,
    measurements,
  };
};
