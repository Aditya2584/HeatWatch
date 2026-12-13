import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getActivePollerCount,
  startTaskPolling,
} from '../src/services/taskPollingService.js';
import { TASK_STATES } from '../src/utils/taskState.js';

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('Frontend taskPollingService', () => {
  it('transitions SUBMITTED -> PROCESSING -> COMPLETED and preserves GeoJSON result', async () => {
    const states = [];
    let completedResult = null;
    const geoJson = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { temp: 38.2 } }],
    };

    let call = 0;
    const mockFetch = async () => {
      call += 1;
      if (call === 1) {
        return jsonResponse({ success: true, status: 'PROCESSING' });
      }
      return jsonResponse({
        success: true,
        status: 'COMPLETED',
        result: geoJson,
      });
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-complete-1',
        intervalMs: 10,
        fetchImpl: mockFetch,
        onStateChange: (s) => states.push(s),
        onComplete: (res) => {
          completedResult = res;
          resolve();
        },
      });
    });

    assert.deepEqual(states, [
      TASK_STATES.SUBMITTED,
      TASK_STATES.PROCESSING,
      TASK_STATES.COMPLETED,
    ]);
    assert.deepEqual(completedResult, geoJson);
    assert.equal(getActivePollerCount(), 0);
  });

  it('transitions PROCESSING -> FAILED and stops polling', async () => {
    const states = [];
    let capturedError = null;
    let call = 0;

    const mockFetch = async () => {
      call += 1;
      if (call === 1) {
        return jsonResponse({ success: true, status: 'PROCESSING' });
      }
      return jsonResponse({
        success: true,
        status: 'FAILED',
        message: 'Provider processing failed',
      });
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-fail-1',
        intervalMs: 10,
        fetchImpl: mockFetch,
        onStateChange: (s) => states.push(s),
        onError: (err) => {
          capturedError = err;
          resolve();
        },
      });
    });

    assert.deepEqual(states, [
      TASK_STATES.SUBMITTED,
      TASK_STATES.PROCESSING,
      TASK_STATES.FAILED,
    ]);
    assert.match(capturedError.message, /Provider processing failed/);
    assert.equal(getActivePollerCount(), 0);
  });

  it('survives temporary network failure and completes', async () => {
    const states = [];
    let completed = false;
    let call = 0;

    const mockFetch = async () => {
      call += 1;
      if (call === 1) {
        throw new TypeError('Failed to fetch');
      }
      return jsonResponse({ success: true, status: 'COMPLETED', result: { ok: true } });
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-net-1',
        intervalMs: 10,
        fetchImpl: mockFetch,
        onStateChange: (s) => states.push(s),
        onComplete: () => {
          completed = true;
          resolve();
        },
      });
    });

    assert.equal(completed, true);
    assert.equal(states.at(-1), TASK_STATES.COMPLETED);
  });

  it('handles transient 404 after submission and succeeds when ready', async () => {
    const states = [];
    let call = 0;

    const mockFetch = async () => {
      call += 1;
      if (call <= 2) {
        return jsonResponse({ success: false, message: 'Not found yet' }, 404);
      }
      return jsonResponse({ success: true, status: 'COMPLETED', result: { ok: true } });
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-404-1',
        intervalMs: 10,
        maxTransient404s: 3,
        fetchImpl: mockFetch,
        onStateChange: (s) => states.push(s),
        onComplete: resolve,
      });
    });

    assert.equal(call, 3);
    assert.equal(states.at(-1), TASK_STATES.COMPLETED);
  });

  it('fails when 404 exceeds transient retry allowance', async () => {
    const states = [];
    let call = 0;

    const mockFetch = async () => {
      call += 1;
      return jsonResponse({ success: false, message: 'Not found' }, 404);
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-404-fail',
        intervalMs: 10,
        maxTransient404s: 2,
        fetchImpl: mockFetch,
        onStateChange: (s) => states.push(s),
        onError: resolve,
      });
    });

    assert.equal(call, 3);
    assert.equal(states.at(-1), TASK_STATES.FAILED);
  });

  it('transitions to TIMED_OUT when max polling duration is reached', async () => {
    const states = [];
    let fakeNow = 0;

    const mockFetch = async () => {
      fakeNow += 60;
      return jsonResponse({ success: true, status: 'PROCESSING' });
    };

    await new Promise((resolve) => {
      startTaskPolling({
        activityId: 'task-timeout-1',
        intervalMs: 10,
        maxDurationMs: 100,
        now: () => fakeNow,
        fetchImpl: mockFetch,
        onStateChange: (s) => {
          states.push(s);
          if (s === TASK_STATES.TIMED_OUT) {
            resolve();
          }
        },
      });
    });

    assert.equal(states.at(-1), TASK_STATES.TIMED_OUT);
    assert.equal(getActivePollerCount(), 0);
  });

  it('prevents duplicate polling loops and supports cancellation', async () => {
    const states = [];
    let calls = 0;

    const mockFetch = async () => {
      calls += 1;
      return jsonResponse({ success: true, status: 'PROCESSING' });
    };

    const handle1 = startTaskPolling({
      activityId: 'task-dup-1',
      intervalMs: 50,
      fetchImpl: mockFetch,
      onStateChange: (s) => states.push(s),
    });

    const handle2 = startTaskPolling({
      activityId: 'task-dup-1',
      intervalMs: 50,
      fetchImpl: mockFetch,
      onStateChange: (s) => states.push(s),
    });

    assert.equal(handle1, handle2);
    assert.equal(getActivePollerCount(), 1);

    handle1.cancel();
    assert.equal(getActivePollerCount(), 0);

    await new Promise((r) => setTimeout(r, 80));
    assert.equal(calls, 1);
  });
});
