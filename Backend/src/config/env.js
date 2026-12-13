import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  fortyguard: {
    baseUrl: process.env.FORTYGUARD_BASE_URL || 'https://api.fortyguard.com/v1',
    apiKey: process.env.FORTYGUARD_API_KEY || '',
    timeoutMs: Number(process.env.FORTYGUARD_TIMEOUT_MS) || 15000,
  },
  mcp: {
    url:
      process.env.FORTYGUARD_MCP_URL || 'https://tos-mcp.app.fortyguard.com/mcp',
    timeoutMs: Number(process.env.FORTYGUARD_MCP_TIMEOUT_MS) || 20000,
  },
  llm: {
    provider: process.env.LLM_PROVIDER || '',
    apiKey:
      process.env.LLM_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      '',
    model: process.env.LLM_MODEL || '',
    baseUrl: process.env.LLM_BASE_URL || '',
  },
  chat: {
    confirmationTtlMs:
      Number(process.env.CHAT_CONFIRMATION_TTL_MS) || 5 * 60 * 1000,
    rateLimitWindowMs:
      Number(process.env.CHAT_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
    rateLimitMaxRequests: Number(process.env.CHAT_RATE_LIMIT_MAX) || 30,
  },
};
