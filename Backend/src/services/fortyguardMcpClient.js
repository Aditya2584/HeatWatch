import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const parseMcpToolPayload = (rawResult) => {
  if (!rawResult || typeof rawResult !== 'object') {
    return { parsed: null, trace: null };
  }

  let parsed = rawResult.structuredContent ?? null;
  const textContent = Array.isArray(rawResult.content)
    ? rawResult.content.find((item) => item?.type === 'text')?.text
    : null;

  if (textContent && typeof textContent === 'string') {
    try {
      const json = JSON.parse(textContent);
      parsed = json;
    } catch {
      if (!parsed) {
        parsed = { text: textContent };
      }
    }
  }

  const trace = parsed?.trace ?? null;
  return { parsed, trace, isError: Boolean(rawResult.isError) };
};

export const createFortyGuardMcpClient = (options = {}) => {
  const mcpUrl = options.mcpUrl || config.mcp.url;
  const timeoutMs = options.timeoutMs || config.mcp.timeoutMs;
  const getApiKey = () =>
    options.apiKey !== undefined ? options.apiKey : config.fortyguard.apiKey;

  const clientFactory =
    options.clientFactory ||
    (() => new Client({ name: 'heatwatch-backend-mcp', version: '1.0.0' }));

  const transportFactory =
    options.transportFactory ||
    ((apiKey) =>
      new StreamableHTTPClientTransport(new URL(mcpUrl), {
        requestInit: {
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
        },
      }));

  const withConnection = async (fn) => {
    const apiKey = getApiKey();
    if (!apiKey || !String(apiKey).trim()) {
      throw new AppError('FortyGuard API key is not configured for MCP', 500);
    }

    const client = clientFactory();
    const transport = transportFactory(apiKey);
    let timeoutId = null;

    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new AppError('FortyGuard MCP request timed out', 504));
      }, timeoutMs);
    });

    try {
      await Promise.race([client.connect(transport), timeoutPromise]);
      const result = await Promise.race([fn(client), timeoutPromise]);
      return result;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('FortyGuard MCP communication failed', 502, {
        reason: error?.message || 'MCP connection error',
      });
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      try {
        await client.close();
      } catch {
        // Ignore cleanup errors
      }
    }
  };

  const listTools = async () =>
    withConnection(async (client) => {
      const response = await client.listTools();
      return Array.isArray(response?.tools) ? response.tools : [];
    });

  const callTool = async (name, args = {}) =>
    withConnection(async (client) => {
      const rawResult = await client.callTool({
        name,
        arguments: args,
      });

      const { parsed, trace, isError } = parseMcpToolPayload(rawResult);
      if (isError || parsed?.ok === false) {
        throw new AppError(
          parsed?.error?.message ||
            parsed?.error ||
            parsed?.message ||
            `MCP tool ${name} failed`,
          502,
          { toolName: name, trace }
        );
      }

      return {
        raw: rawResult,
        data: parsed,
        trace,
      };
    });

  return {
    listTools,
    callTool,
  };
};

export const fortyguardMcpClient = createFortyGuardMcpClient();
