import http from 'node:http';
import app from '../src/app.js';

const QUICKSTART_PAYLOAD = {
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

const run = async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/api/temperature/heatmap`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(QUICKSTART_PAYLOAD),
    });

    const body = await response.json();
    console.log('HTTP Status:', response.status);
    console.log('Response Body:', JSON.stringify(body, null, 2));

    if (response.status !== 202 || !body?.activityId) {
      process.exitCode = 1;
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

run().catch((err) => {
  console.error('Integration test failed:', err.message);
  process.exitCode = 1;
});
