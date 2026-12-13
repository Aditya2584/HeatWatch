import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReportLines,
  generatePdfBytes,
} from '../src/utils/reportExport.js';

describe('PDF analysis report export', () => {
  it('builds report lines with only available data and marks missing stats unavailable', () => {
    const lines = buildReportLines({
      city: { name: 'Phoenix', state: 'AZ' },
      date: '2024-07-15',
      time: '14:00',
      activityId: 'act-123',
      taskStatus: 'COMPLETED',
      geoAnalytics: {
        avgTemp: 38.4,
        maxTemp: null,
        minTemp: null,
        tempRange: null,
        featureCount: 2,
        geometryTypes: ['Polygon'],
        temperatureSampleCount: 1,
      },
      measurements: [{ label: 'granularity', value: 100 }],
    });

    const joined = lines.join('\n');
    assert.match(joined, /HeatWatch - Urban Heat Intelligence Analysis Report/);
    assert.match(joined, /Phoenix, AZ/);
    assert.match(joined, /act-123/);
    assert.match(joined, /Average Temperature: 38.4/);
    assert.match(joined, /Maximum Temperature: Unavailable/);
    assert.match(joined, /granularity: 100/);
  });

  it('generates valid PDF 1.4 bytes without external dependencies', () => {
    const pdf = generatePdfBytes(['HeatWatch Test', 'Line (2)']);
    assert.equal(pdf.startsWith('%PDF-1.4\n'), true);
    assert.equal(pdf.includes('%%EOF'), true);
    assert.equal(pdf.includes('Line \\(2\\)'), true);
  });
});
