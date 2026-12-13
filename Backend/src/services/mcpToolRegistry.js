import { fortyguardMcpClient } from './fortyguardMcpClient.js';
import { AppError } from '../utils/AppError.js';

export const ALLOWED_MCP_TOOLS = new Set([
  'credit_balance',
  'heatmap_read',
  'heatmap',
  'env_params',
  'monitoring',
  'report',
  'report_read',
  'satellite',
  'streetview',
  'temperature_routing',
  'temperature_routing_read',
]);

const READ_ONLY_TOOLS = new Set([
  'credit_balance',
  'heatmap_read',
  'report_read',
  'temperature_routing_read',
]);

const READ_ONLY_MONITORING_OPS = new Set(['list_monitors', 'list_alerts']);

const extractCostHint = (description = '') => {
  const match = description.match(/Paid:\s*([^.]+\.)/i);
  if (match) return match[1].trim();
  if (/free and read-only/i.test(description)) return 'Free (read-only)';
  return null;
};

const validatePropertyType = (key, value, schema) => {
  if (!schema || typeof schema !== 'object') return;

  if (schema.type === 'number' || schema.type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new AppError(`Parameter "${key}" must be a valid number`, 400);
    }
    if (schema.type === 'integer' && !Number.isInteger(value)) {
      throw new AppError(`Parameter "${key}" must be an integer`, 400);
    }
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      throw new AppError(
        `Parameter "${key}" must be >= ${schema.minimum}`,
        400
      );
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      throw new AppError(
        `Parameter "${key}" must be <= ${schema.maximum}`,
        400
      );
    }
  } else if (schema.type === 'string') {
    if (typeof value !== 'string') {
      throw new AppError(`Parameter "${key}" must be a string`, 400);
    }
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) {
      throw new AppError(
        `Parameter "${key}" must be at least ${schema.minLength} characters`,
        400
      );
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      throw new AppError(`Parameter "${key}" has an invalid format`, 400);
    }
  } else if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') {
      throw new AppError(`Parameter "${key}" must be a boolean`, 400);
    }
  } else if (schema.type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new AppError(`Parameter "${key}" must be an object`, 400);
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      throw new AppError(`Parameter "${key}" must be an array`, 400);
    }
  }
};

export const createMcpToolRegistry = (mcpClient = fortyguardMcpClient) => {
  let cachedTools = null;

  const refreshTools = async () => {
    const discovered = await mcpClient.listTools();
    const allowlisted = discovered.filter((tool) =>
      ALLOWED_MCP_TOOLS.has(tool.name)
    );
    cachedTools = allowlisted;
    return cachedTools;
  };

  const getTools = async () => {
    if (!cachedTools) {
      return refreshTools();
    }
    return cachedTools;
  };

  const getTool = async (toolName) => {
    if (!ALLOWED_MCP_TOOLS.has(toolName)) {
      throw new AppError(`Tool "${toolName}" is not permitted`, 403);
    }
    const tools = await getTools();
    const found = tools.find((t) => t.name === toolName);
    if (!found) {
      throw new AppError(`Tool "${toolName}" is unavailable on MCP server`, 404);
    }
    return found;
  };

  const isPaidOperation = (toolName, args = {}) => {
    if (!ALLOWED_MCP_TOOLS.has(toolName)) {
      return true;
    }
    if (READ_ONLY_TOOLS.has(toolName)) {
      return false;
    }
    if (toolName === 'monitoring') {
      const op = String(args?.operation || '').trim().toLowerCase();
      return !READ_ONLY_MONITORING_OPS.has(op);
    }
    return true;
  };

  const validateToolArguments = async (toolName, args = {}) => {
    if (typeof args !== 'object' || args === null || Array.isArray(args)) {
      throw new AppError('Tool arguments must be a JSON object', 400);
    }

    const tool = await getTool(toolName);
    const schema = tool.inputSchema || {};
    const required = Array.isArray(schema.required) ? schema.required : [];
    const properties = schema.properties || {};

    for (const reqKey of required) {
      const val = args[reqKey];
      if (val === undefined || val === null || val === '') {
        throw new AppError(
          `Missing required parameter "${reqKey}" for tool "${toolName}"`,
          400
        );
      }
    }

    if (schema.additionalProperties === false) {
      for (const argKey of Object.keys(args)) {
        if (!Object.prototype.hasOwnProperty.call(properties, argKey)) {
          throw new AppError(
            `Unexpected parameter "${argKey}" for tool "${toolName}"`,
            400
          );
        }
      }
    }

    for (const [argKey, argVal] of Object.entries(args)) {
      if (argVal !== undefined && argVal !== null && properties[argKey]) {
        validatePropertyType(argKey, argVal, properties[argKey]);
      }
    }

    return tool;
  };

  const getPublicTools = async () => {
    const tools = await getTools();
    return tools.map((tool) => ({
      name: tool.name,
      title: tool.title || tool.name,
      description: tool.description || '',
      readOnly: Boolean(tool.annotations?.readOnlyHint),
      estimatedCostNote: extractCostHint(tool.description),
      requiredParameters: tool.inputSchema?.required || [],
    }));
  };

  return {
    refreshTools,
    getTools,
    getTool,
    isPaidOperation,
    validateToolArguments,
    getPublicTools,
  };
};

export const mcpToolRegistry = createMcpToolRegistry();
