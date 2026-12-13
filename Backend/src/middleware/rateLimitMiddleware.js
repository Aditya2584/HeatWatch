import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const createRateLimiter = (options = {}) => {
  const windowMs = options.windowMs || config.chat.rateLimitWindowMs;
  const maxRequests = options.maxRequests || config.chat.rateLimitMaxRequests;
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const timestamps = (hits.get(key) || []).filter(
      (ts) => now - ts < windowMs
    );

    if (timestamps.length >= maxRequests) {
      return next(
        new AppError('Too many chat requests. Please slow down.', 429)
      );
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    return next();
  };
};

export const chatRateLimiter = createRateLimiter();
