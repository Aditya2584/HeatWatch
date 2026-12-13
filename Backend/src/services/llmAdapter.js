import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const US_CITY_POLYGONS = {
  'new york': {
    name: 'New York, NY',
    coordinates: [
      [-74.017, 40.705],
      [-74.003, 40.705],
      [-74.003, 40.718],
      [-74.017, 40.718],
      [-74.017, 40.705],
    ],
  },
  phoenix: {
    name: 'Phoenix, AZ',
    coordinates: [
      [-112.085, 33.442],
      [-112.065, 33.442],
      [-112.065, 33.458],
      [-112.085, 33.458],
      [-112.085, 33.442],
    ],
  },
  'las vegas': {
    name: 'Las Vegas, NV',
    coordinates: [
      [-115.155, 36.162],
      [-115.135, 36.162],
      [-115.135, 36.178],
      [-115.155, 36.178],
      [-115.155, 36.162],
    ],
  },
  'los angeles': {
    name: 'Los Angeles, CA',
    coordinates: [
      [-118.26, 34.042],
      [-118.24, 34.042],
      [-118.24, 34.058],
      [-118.26, 34.058],
      [-118.26, 34.042],
    ],
  },
  chicago: {
    name: 'Chicago, IL',
    coordinates: [
      [-87.64, 41.875],
      [-87.62, 41.875],
      [-87.62, 41.89],
      [-87.64, 41.89],
      [-87.64, 41.875],
    ],
  },
};

const MONTHS = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12',
};

const extractCity = (text) => {
  const lower = text.toLowerCase();
  for (const key of Object.keys(US_CITY_POLYGONS)) {
    if (lower.includes(key)) {
      return key;
    }
  }
  return null;
};

const extractDate = (text) => {
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const namedMatch = text.match(
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2}),?\s+(\d{4})\b/i
  );
  if (namedMatch) {
    const month = MONTHS[namedMatch[1].toLowerCase()];
    const day = namedMatch[2].padStart(2, '0');
    const year = namedMatch[3];
    return `${year}-${month}-${day}`;
  }

  return null;
};

const extractTime = (text) => {
  const match24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (match24) {
    return `${match24[1].padStart(2, '0')}:${match24[2]}`;
  }
  return null;
};

const extractUuid = (text) => {
  const match = text.match(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i
  );
  return match ? match[0] : null;
};

const SYSTEM_PROMPT = `You are HeatWatch AI, an urban temperature intelligence assistant backed by FortyGuard MCP tools.
Rules:
- Never invent temperature measurements, locations, activity IDs, or API results.
- Ask concise follow-up questions when required parameters (such as city or date) are missing.
- Only invoke tools from the provided tool definitions.`;

export const createLlmAdapter = (options = {}) => {
  const fetchImpl = options.fetchImpl || fetch;
  const llmConfig = options.llmConfig || config.llm;

  const isConfigured = Boolean(llmConfig?.apiKey && String(llmConfig.apiKey).trim());
  const providerName = isConfigured
    ? llmConfig.provider ||
      (process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY
        ? 'gemini'
        : 'openai')
    : 'deterministic-fallback';

  const callOpenAi = async ({ messages, tools }) => {
    const baseUrl = (
      llmConfig.baseUrl || 'https://api.openai.com/v1'
    ).replace(/\/+$/, '');
    const model = llmConfig.model || 'gpt-4o-mini';

    const openAiTools = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description?.slice(0, 1000) || t.name,
        parameters: t.inputSchema || { type: 'object', properties: {} },
      },
    }));

    const res = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${llmConfig.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        tools: openAiTools,
        tool_choice: 'auto',
      }),
    });

    if (!res.ok) {
      throw new AppError('LLM provider request failed', 502, {
        providerStatus: res.status,
      });
    }

    const data = await res.json();
    const choice = data?.choices?.[0]?.message;
    const toolCall = choice?.tool_calls?.[0];

    if (toolCall?.function?.name) {
      let args = {};
      try {
        args = JSON.parse(toolCall.function.arguments || '{}');
      } catch {
        args = {};
      }
      return {
        action: 'tool_call',
        toolName: toolCall.function.name,
        args,
      };
    }

    return {
      action: 'reply',
      reply: choice?.content || 'How can I help with urban heat analysis?',
    };
  };

  const callDeterministicFallback = ({ messages, context = {} }) => {
    const lastUserMessage =
      [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const lower = lastUserMessage.toLowerCase();

    if (
      /\b(credit|credits|balance)\b/i.test(lower) &&
      !/\bheatmap\b/i.test(lower)
    ) {
      return {
        action: 'tool_call',
        toolName: 'credit_balance',
        args: {},
      };
    }

    if (/\b(monitor|monitors|alert|alerts)\b/i.test(lower)) {
      const op = /\balert/i.test(lower) ? 'list_alerts' : 'list_monitors';
      return {
        action: 'tool_call',
        toolName: 'monitoring',
        args: { operation: op },
      };
    }

    const explicitUuid = extractUuid(lastUserMessage);
    if (
      /\b(status|check|read|result)\b/i.test(lower) &&
      (explicitUuid || context.lastActivityId)
    ) {
      return {
        action: 'tool_call',
        toolName: 'heatmap_read',
        args: { activity_id: explicitUuid || context.lastActivityId },
      };
    }

    const foundCity = extractCity(lastUserMessage) || context.city;
    const foundDate = extractDate(lastUserMessage) || context.date;
    const foundTime = extractTime(lastUserMessage) || context.time || '14:00';

    const contextPatch = {};
    if (foundCity) contextPatch.city = foundCity;
    if (foundDate) contextPatch.date = foundDate;
    if (foundTime && extractTime(lastUserMessage)) {
      contextPatch.time = foundTime;
    }

    if (
      /\bheatmap\b/i.test(lower) ||
      context.pendingIntent === 'heatmap' ||
      (foundCity && foundDate)
    ) {
      if (!foundCity) {
        return {
          action: 'reply',
          contextPatch: { ...contextPatch, pendingIntent: 'heatmap' },
          reply:
            'Which supported US city would you like to analyze (New York, Phoenix, Las Vegas, Los Angeles, or Chicago)?',
        };
      }

      if (!foundDate) {
        return {
          action: 'reply',
          contextPatch: { ...contextPatch, pendingIntent: 'heatmap' },
          reply: `What date would you like to analyze for ${US_CITY_POLYGONS[foundCity].name} (e.g., 2024-07-15)?`,
        };
      }

      const cityPreset = US_CITY_POLYGONS[foundCity];
      return {
        action: 'tool_call',
        contextPatch: { ...contextPatch, pendingIntent: null },
        toolName: 'heatmap',
        args: {
          polygon_aoi: {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'Polygon',
                  coordinates: [cityPreset.coordinates],
                },
              },
            ],
          },
          date_time: {
            start_date: foundDate,
            start_time: foundTime,
            filter_type: 1,
          },
          granularity: 100,
        },
      };
    }

    return {
      action: 'reply',
      reply:
        'I can check your FortyGuard credit balance, read an existing heatmap activity status, or prepare a heatmap analysis for a US city (e.g., "Generate a heatmap for Phoenix on 2024-07-15").',
    };
  };

  const decideAction = async ({ messages, context, tools }) => {
    if (!isConfigured) {
      return callDeterministicFallback({ messages, context });
    }

    if (providerName !== 'openai') {
      throw new AppError(
        `Configured LLM provider "${providerName}" is not supported yet; use an OpenAI-compatible LLM_API_KEY or leave it unset for deterministic mode`,
        501
      );
    }

    try {
      return await callOpenAi({ messages, tools });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Failed to process message with LLM provider', 502, {
        reason: error?.message || 'LLM request failed',
      });
    }
  };

  const summarizeToolResult = ({ toolName, data, trace }) => {
    if (toolName === 'credit_balance') {
      const credits =
        data?.result?.value?.available_credits ?? data?.available_credits;
      return credits !== undefined
        ? `Available FortyGuard credits: ${credits.toLocaleString('en-US')}.`
        : 'Credit balance retrieved.';
    }

    if (toolName === 'heatmap_read') {
      const val = data?.result?.value;
      const stats = val?.stats?.temperature_stats;
      if (val?.status === 'completed' && stats) {
        return `Heatmap ${val.heatmap_id} is completed. Mean: ${stats.mean_celsius?.toFixed(2)}°C, Min: ${stats.minimum_celsius?.toFixed(2)}°C, Max: ${stats.maximum_celsius?.toFixed(2)}°C.`;
      }
      return `Heatmap status: ${val?.status || 'retrieved'}.`;
    }

    if (toolName === 'heatmap') {
      const activityId =
        data?.activity_id ?? data?.result?.activity_id ?? data?.result?.value?.activity_id;
      const cost = trace?.cost_credits;
      return activityId
        ? `Heatmap task submitted (Activity ID: ${activityId})${cost !== undefined ? `, actual credits charged: ${cost}` : ''}.`
        : 'Heatmap task submitted.';
    }

    if (toolName === 'monitoring') {
      const val = data?.result?.value;
      if (Array.isArray(val?.monitors)) {
        return `Found ${val.monitors.length} active monitor(s).`;
      }
      if (Array.isArray(val?.alerts)) {
        return `Found ${val.alerts.length} alert(s).`;
      }
      return 'Monitoring query completed.';
    }

    return `Executed ${toolName} successfully.`;
  };

  return {
    isConfigured,
    providerName,
    decideAction,
    summarizeToolResult,
  };
};

export const llmAdapter = createLlmAdapter();
