import { Redis } from 'ioredis';
import { env } from '../config/env';

export const rateLimiterRedis = new Redis({
  port: env.VALKEY_JOBS_PORT,
  host: env.VALKEY_HOST,
  db: 0,

  enableOfflineQueue: false,
  commandTimeout: 250,

  retryStrategy(times) {
    const jitter = Math.floor(Math.random() * 200);
    return Math.min(Math.pow(2, times - 1) * 50, 5000) + jitter;
  },
});
