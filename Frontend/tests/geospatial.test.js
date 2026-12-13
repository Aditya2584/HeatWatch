import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTemperatureLegend,
  computeGeoJsonBounds,
  computeHeatmapAnalytics,
  extractFeatureTemperature,
  extractGeoJsonFromResult,
  getCityBounds,
  getTemperatureColor,
} from '../src/utils/geospatial.js';
import { getCityById } from '../src/data/cities.js';

const SYNTHETIC_GEOJSON_FIXTURE = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'cell-1',
      properties: { temperature: 30.0, humidity: 40 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-112.08, 33.44],
            [-112.07, 33.44],
            [-112.07, 33.45],
            [-112.08, 33.45],
            [-112.08, 33.44],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'cell-2',
      properties: { temperature: 35.0 },
      geometry: {
        type: 'Point',
        coordinates: [-112.065, 33.455],
      },
    },
    {
      type: 'Feature',
      id: 'cell-3',
      properties: { temperature: 40.0 },
      geometry: {
        type: 'Point',
        coordinates: [-112.06, 33.46],
      },
    },
  ],
};

describe('geospatial GeoJSON extraction and validation', () => {
  it('extracts valid features and supports nested geojson property', () => {
    const { featureCollection, validCount, skippedCount, geometryTypes } =
      extractGeoJsonFromResult({ geojson: SYNTHETIC_GEOJSON_FIXTURE });

    assert.equal(validCount, 3);
    assert.equal(skippedCount, 0);
    assert.deepEqual(geometryTypes, ['Polygon', 'Point']);
    assert.equal(featureCollection.features.length, 3);
  });

  it('skips invalid geometries and out-of-range coordinates safely', () => {
    const mixed = {
      type: 'FeatureCollection',
      features: [
        SYNTHETIC_GEOJSON_FIXTURE.features[0],
        {
          type: 'Feature',
          properties: { temperature: 99 },
          geometry: { type: 'Point', coordinates: [999, 999] },
        },
        {
          type: 'Feature',
          properties: {},
          geometry: null,
        },
      ],
    };

    const { validCount, skippedCount } = extractGeoJsonFromResult(mixed);
    assert.equal(validCount, 1);
    assert.equal(skippedCount, 2);
  });

  it('handles empty or null results gracefully', () => {
    assert.equal(extractGeoJsonFromResult(null).validCount, 0);
    assert.equal(
      extractGeoJsonFromResult({ type: 'FeatureCollection', features: [] })
        .validCount,
      0
    );
  });
});

describe('bounds and analytics calculations', () => {
  it('computes accurate Leaflet bounds from GeoJSON and city presets', () => {
    const bounds = computeGeoJsonBounds(SYNTHETIC_GEOJSON_FIXTURE);
    assert.deepEqual(bounds, [
      [33.44, -112.08],
      [33.46, -112.06],
    ]);

    const phoenixBounds = getCityBounds(getCityById('phoenix'));
    assert.equal(phoenixBounds.length, 2);
  });

  it('computes aggregate temperature analytics accurately', () => {
    const analytics = computeHeatmapAnalytics(SYNTHETIC_GEOJSON_FIXTURE, {
      cityName: 'Phoenix, AZ',
      date: '2024-07-15',
    });

    assert.equal(analytics.featureCount, 3);
    assert.equal(analytics.hasTemperatureData, true);
    assert.equal(analytics.minTemp, 30.0);
    assert.equal(analytics.maxTemp, 40.0);
    assert.equal(analytics.avgTemp, 35.0);
    assert.equal(analytics.tempRange, 10.0);
    assert.equal(analytics.analysisCity, 'Phoenix, AZ');
  });

  it('handles geometry-only features without inventing temperature values', () => {
    const geometryOnly = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { zone: 'A' },
          geometry: { type: 'Point', coordinates: [-112.07, 33.44] },
        },
      ],
    };

    const analytics = computeHeatmapAnalytics(geometryOnly);
    assert.equal(analytics.featureCount, 1);
    assert.equal(analytics.hasTemperatureData, false);
    assert.equal(analytics.minTemp, null);
    assert.equal(analytics.maxTemp, null);
    assert.equal(analytics.avgTemp, null);
    assert.equal(extractFeatureTemperature(geometryOnly.features[0]), null);
  });
});

describe('temperature color scale and legend', () => {
  it('maps cooler -> hotter temperatures to blue, yellow, orange, red', () => {
    assert.equal(getTemperatureColor(30, 30, 40), '#3b82f6');
    assert.equal(getTemperatureColor(33, 30, 40), '#eab308');
    assert.equal(getTemperatureColor(36, 30, 40), '#f97316');
    assert.equal(getTemperatureColor(40, 30, 40), '#ef4444');
  });

  it('uses neutral cyan when temperature is missing', () => {
    assert.equal(getTemperatureColor(null, 30, 40), '#38bdf8');
    assert.deepEqual(buildTemperatureLegend(null, null), []);
    assert.equal(buildTemperatureLegend(30, 40).length, 4);
  });
});

describe('FortyGuard nested result.map_data extraction', () => {
  it('extracts GeoJSON and average_temperature from result.map_data', () => {
    const providerPayload = {
      activity_id: 'act-fg-1',
      status: 'Completed',
      result: {
        map_data: {
          type: 'FeatureCollection',
          features: [
            {
              id: '0',
              type: 'Feature',
              properties: {
                tile_id: 0,
                average_temperature: 39.7403,
                min_temperature: 39.7403,
                max_temperature: 39.7403,
              },
              geometry: {
                type: 'Polygon',
                coordinates: [
                  [
                    [-112.085, 33.442],
                    [-112.084, 33.442],
                    [-112.084, 33.443],
                    [-112.085, 33.443],
                    [-112.085, 33.442],
                  ],
                ],
              },
            },
          ],
        },
      },
    };

    const { featureCollection, validCount } =
      extractGeoJsonFromResult(providerPayload);
    assert.equal(validCount, 1);

    const analytics = computeHeatmapAnalytics(featureCollection, {
      cityName: 'Phoenix, AZ',
      date: '2024-07-15',
    });
    assert.equal(analytics.hasTemperatureData, true);
    assert.equal(analytics.avgTemp, 39.7);
  });
});
