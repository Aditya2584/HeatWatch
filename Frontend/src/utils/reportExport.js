const escapePdfText = (text) =>
  String(text)
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

export const buildReportLines = ({
  city,
  date,
  time,
  activityId,
  taskStatus,
  geoAnalytics,
  measurements = [],
}) => {
  const lines = [
    'HeatWatch - Urban Heat Intelligence Analysis Report',
    '====================================================',
    `Generated: ${new Date().toISOString()}`,
    `Location: ${city ? `${city.name}, ${city.state}` : 'Unavailable'}`,
    `Analysis Date & Time: ${date || 'Unavailable'} ${time || ''}`.trim(),
    `Activity ID: ${activityId || 'Unavailable'}`,
    `Task Status: ${taskStatus || 'Unavailable'}`,
    '',
    'Temperature Statistics',
    '----------------------',
    `Average Temperature: ${geoAnalytics?.avgTemp ?? 'Unavailable'}`,
    `Maximum Temperature: ${geoAnalytics?.maxTemp ?? 'Unavailable'}`,
    `Minimum Temperature: ${geoAnalytics?.minTemp ?? 'Unavailable'}`,
    `Temperature Range: ${geoAnalytics?.tempRange ?? 'Unavailable'}`,
    '',
    'Geographic Analysis Summary',
    '---------------------------',
    `Geographic Features: ${geoAnalytics?.featureCount ?? 0}`,
    `Geometry Types: ${
      geoAnalytics?.geometryTypes?.length
        ? geoAnalytics.geometryTypes.join(', ')
        : 'Unavailable'
    }`,
    `Valid Temperature Samples: ${geoAnalytics?.temperatureSampleCount ?? 0}`,
  ];

  if (Array.isArray(measurements) && measurements.length > 0) {
    lines.push('', 'Environmental Measurements', '--------------------------');
    for (const item of measurements) {
      lines.push(`${item.label}: ${item.value}`);
    }
  }

  return lines;
};

/**
 * Generates a minimal, valid PDF 1.4 document from plain text lines
 * without introducing any external reporting framework.
 */
export const generatePdfBytes = (lines) => {
  const streamLines = [
    'BT',
    '/F1 11 Tf',
    '50 760 Td',
    '16 TL',
  ];

  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      streamLines.push(`(${escaped}) Tj`);
    } else {
      streamLines.push(`T* (${escaped}) Tj`);
    }
  });

  streamLines.push('ET');
  const streamContent = streamLines.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return pdf;
};

export const downloadAnalysisReport = (params) => {
  const lines = buildReportLines(params);
  const pdfString = generatePdfBytes(lines);
  const blob = new Blob([pdfString], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeId = (params.activityId || 'analysis').replace(/[^a-zA-Z0-9_-]/g, '');
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `heatwatch-report-${safeId}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
};
