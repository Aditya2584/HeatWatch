import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHeatmapPayload,
  getCityById,
  US_CITIES,
} from '../src/data/cities.js';
import {
  ApiClientError,
  checkBackendHealth,
  submitHeatmapRequest,
} from '../src/services/temperatureApi.js';
import { extractTemperatureAnalytics } from '../src/utils/temperatureMetrics.js';

describe('US city presets and payload builder', () => {
  it('provides all 5 required US cities with closed GeoJSON polygons', () => {
    const names = US_CITIES.map((c) => c.name);
    assert.deepEqual(names, [
      'New York',
      'Phoenix',
      'Las Vegas',
      'Los Angeles',
      'Chicago',
    ]);

    for (const city of US_CITIES) {
      assert.deepEqual(city.coordinates[0], city.coordinates.at(-1));
    }
  });

  it('builds a valid FortyGuard-compatible heatmap payload', () => {
    const phoenix = getCityById('phoenix');
    const payload = buildHeatmapPayload({
      city: phoenix,
      date: '2024-07-15',
      time: '14:00',
    });

    assert.equal(payload.polygon_aoi.type, 'FeatureCollection');
    assert.equal(payload.polygon_aoi.features[0].geometry.type, 'Polygon');
    assert.deepEqual(payload.date_time, {
      start_date: '2024-07-15',
      start_time: '14:00',
      filter_type: 1,
    });
    assert.equal(payload.granularity, 100);
  });
});

describe('temperatureApi client', () => {
  it('returns health response from backend', async () => {
    const mockFetch = async () =>
      new Response(JSON.stringify({ status: 'ok', service: 'HeatWatch Backend' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const data = await checkBackendHealth(mockFetch);
    assert.equal(data.status, 'ok');
  });

  it('throws ApiClientError with provider message on HTTP 400', async () => {
    const mockFetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid request to FortyGuard API',
          details: { providerStatus: 400, providerMessage: 'Outside coverage' },
        }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );

    await assert.rejects(
      () => submitHeatmapRequest({ test: true }, mockFetch),
      (err) => {
        assert.equal(err instanceof ApiClientError, true);
        assert.equal(err.status, 400);
        assert.match(err.message, /Outside coverage/);
        return true;
      }
    );
  });

  it('throws friendly ApiClientError on network failure', async () => {
    const mockFetch = async () => {
      throw new TypeError('fetch failed');
    };

    await assert.rejects(
      () => checkBackendHealth(mockFetch),
      (err) => {
        assert.equal(err instanceof ApiClientError, true);
        assert.equal(err.status, 0);
        assert.match(err.message, /Unable to reach HeatWatch backend/);
        return true;
      }
    );
  });
});

describe('extractTemperatureAnalytics', () => {
  it('returns null metrics and empty arrays when result is missing (no fake values)', () => {
    const empty = extractTemperatureAnalytics(null);
    assert.equal(empty.average, null);
    assert.equal(empty.maximum, null);
    assert.equal(empty.minimum, null);
    assert.deepEqual(empty.distribution, []);
    assert.deepEqual(empty.measurements, []);
  });

  it('computes real summary metrics and distribution from GeoJSON features', () => {
    const realLikeResult = {
      status: 'Succeeded',
      features: [
        { type: 'Feature', properties: { temperature: 34.0 } },
        { type: 'Feature', properties: { temperature: 36.0 } },
        { type: 'Feature', properties: { temperature: 38.0 } },
      ],
    };

    const parsed = extractTemperatureAnalytics(realLikeResult);
    assert.equal(parsed.average, 36.0);
    assert.equal(parsed.maximum, 38.0);
    assert.equal(parsed.minimum, 34.0);
    assert.equal(parsed.sampleCount, 3);
    assert.equal(parsed.distribution.length, 3);
  });
});
