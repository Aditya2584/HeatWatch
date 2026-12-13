import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import {
  getTaskStatus,
  submitHeatmapTask,
} from '../src/services/fortyguardService.js';
import { normalizeTaskState, TASK_STATES } from '../src/utils/taskState.js';

const VALID_PAYLOAD = {
  polygon_aoi: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-74.017, 40.705],
              [-74.003, 40.705],
              [-74.003, 40.718],
              [-74.017, 40.718],
              [-74.017, 40.705],
            ],
          ],
        },
      },
    ],
  },
  date_time: {
    start_date: '2024-07-15',
    start_time: '14:00',
    filter_type: 1,
  },
  granularity: 100,
};

describe('FortyGuard service unit tests', () => {
  it('throws 500 when API key is missing', async () => {
    await assert.rejects(
      () => submitHeatmapTask(VALID_PAYLOAD, { apiKey: '' }),
      (err) => {
        assert.equal(err.statusCode, 500);
        assert.match(err.message, /API key is not configured/i);
        return true;
      }
    );
  });

  for (const [status, expectedPattern] of [
    [400, /Invalid request to FortyGuard API/i],
    [401, /Invalid FortyGuard API key/i],
    [403, /Insufficient FortyGuard plan permissions/i],
    [404, /not found/i],
    [422, /Invalid request to FortyGuard API/i],
    [429, /rate limit/i],
    [500, /provider server error/i],
  ]) {
    it(`handles provider HTTP ${status} safely without exposing secrets`, async () => {
      const mockFetch = async () =>
        new Response(JSON.stringify({ message: `Provider error ${status}` }), {
          status,
          headers: { 'content-type': 'application/json' },
        });

      await assert.rejects(
        () =>
          submitHeatmapTask(VALID_PAYLOAD, {
            apiKey: 'dummy-test-key',
            fetchImpl: mockFetch,
          }),
        (err) => {
          assert.equal(err.statusCode, status);
          assert.match(err.message, expectedPattern);
          assert.equal(err.details?.providerStatus, status);
          assert.equal(
            JSON.stringify(err).includes('dummy-test-key'),
            false
          );
          return true;
        }
      );
    });
  }

  it('handles request timeout with 504', async () => {
    const slowFetch = (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });

    await assert.rejects(
      () =>
        submitHeatmapTask(VALID_PAYLOAD, {
          apiKey: 'dummy-test-key',
          timeoutMs: 20,
          fetchImpl: slowFetch,
        }),
      (err) => {
        assert.equal(err.statusCode, 504);
        assert.match(err.message, /timed out/i);
        return true;
      }
    );
  });
});

describe('POST /api/temperature/heatmap endpoint validation', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('returns 400 when body is empty', async () => {
    const res = await fetch(`${baseUrl}/api/temperature/heatmap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
  });

  it('returns 400 when required heatmap fields are missing', async () => {
    const res = await fetch(`${baseUrl}/api/temperature/heatmap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ granularity: 100 }),
    });
    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
    assert.match(data.message, /polygon_aoi, date_time, and granularity/i);
  });
});

describe('Task state normalization', () => {
  it('normalizes known FortyGuard states', () => {
    assert.equal(normalizeTaskState('Processing'), TASK_STATES.PROCESSING);
    assert.equal(normalizeTaskState('Completed'), TASK_STATES.COMPLETED);
    assert.equal(normalizeTaskState('Succeeded'), TASK_STATES.COMPLETED);
    assert.equal(normalizeTaskState('Failed'), TASK_STATES.FAILED);
    assert.equal(normalizeTaskState('Error'), TASK_STATES.FAILED);
  });

  it('does not treat unknown states as completed', () => {
    assert.equal(normalizeTaskState('Queued'), 'UNKNOWN');
    assert.equal(normalizeTaskState(null), 'UNKNOWN');
  });
});

describe('FortyGuard status service unit tests', () => {
  it('returns PROCESSING when provider status is Processing', async () => {
    const mockFetch = async () =>
      new Response(
        JSON.stringify({ data: { activity_id: 'act-1', status: 'Processing' } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const res = await getTaskStatus('act-1', {
      apiKey: 'dummy-test-key',
      fetchImpl: mockFetch,
    });
    assert.equal(res.status, TASK_STATES.PROCESSING);
    assert.equal(res.providerStatus, 'Processing');
    assert.equal(res.result, null);
  });

  it('preserves GeoJSON result payload when Completed or Succeeded', async () => {
    const geoJsonPayload = {
      status: 'Succeeded',
      geojson: {
        type: 'FeatureCollection',
        features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [-112.07, 33.44] } }],
      },
    };
    const mockFetch = async () =>
      new Response(JSON.stringify({ data: geoJsonPayload }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const res = await getTaskStatus('act-2', {
      apiKey: 'dummy-test-key',
      fetchImpl: mockFetch,
    });
    assert.equal(res.status, TASK_STATES.COMPLETED);
    assert.deepEqual(res.result, geoJsonPayload);
  });

  it('returns FAILED when provider status is Failed or Error', async () => {
    const mockFetch = async () =>
      new Response(JSON.stringify({ data: { status: 'Error', message: 'Job failed' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const res = await getTaskStatus('act-3', {
      apiKey: 'dummy-test-key',
      fetchImpl: mockFetch,
    });
    assert.equal(res.status, TASK_STATES.FAILED);
  });

  it('propagates 401/403/404/429/500 safely from status endpoint', async () => {
    for (const status of [401, 403, 404, 429, 500]) {
      const mockFetch = async () =>
        new Response(JSON.stringify({ message: `Error ${status}` }), {
          status,
          headers: { 'content-type': 'application/json' },
        });

      await assert.rejects(
        () =>
          getTaskStatus('act-err', {
            apiKey: 'dummy-test-key',
            fetchImpl: mockFetch,
          }),
        (err) => {
          assert.equal(err.statusCode, status);
          return true;
        }
      );
    }
  });
});

describe('GET /api/temperature/status/:activityId validation', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('returns 400 for invalid activityId characters', async () => {
    const res = await fetch(`${baseUrl}/api/temperature/status/invalid%20id!`);
    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
  });
});
