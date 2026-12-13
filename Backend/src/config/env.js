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
};
