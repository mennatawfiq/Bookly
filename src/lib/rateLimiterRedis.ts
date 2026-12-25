import { Redis } from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

export const rateLimiterClient = new Redis({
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

export let isRateLimiterHealthy = false;

rateLimiterClient.on('connect', () => {
  logger.info('Rate limiter client connected successfully!');
  isRateLimiterHealthy = false;
});

rateLimiterClient.on('ready', () => {
  logger.info('Rate limiter client is ready to accept commands');
  isRateLimiterHealthy = false;
});

rateLimiterClient.on('error', (error) => {
  logger.error({ err: error }, 'Rate limiter client error');
  isRateLimiterHealthy = false;
});

rateLimiterClient.on('close', () => {
  logger.warn('Rate limiter client connection closed');
  isRateLimiterHealthy = false;
});

rateLimiterClient.on('reconnecting', (delay: number) => {
  logger.warn({ delay }, 'Rate limiter client reconnecting');
  isRateLimiterHealthy = false;
});

rateLimiterClient.on('end', () => {
  logger.info('Rate limiter client connection ended');
  isRateLimiterHealthy = false;
});

let isCheckingHealth = false; // prevent overlapping health checks, only one running check at a time

async function checkCacheHealth() {
  if (isCheckingHealth) return;

  if (rateLimiterClient.status !== 'ready') {
    isRateLimiterHealthy = false;
    return;
  }

  isCheckingHealth = true;

  try {
    const response = await rateLimiterClient.ping();

    isRateLimiterHealthy = response === 'PONG' && rateLimiterClient.status === 'ready';
  } catch {
    isRateLimiterHealthy = false;
  } finally {
    isCheckingHealth = false;
  }
}

setInterval(checkCacheHealth, 10_000);
