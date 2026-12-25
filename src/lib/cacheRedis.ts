import { Redis } from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

export const cacheClient = new Redis({
  port: env.VALKEY_CACHE_PORT,
  host: env.VALKEY_HOST,
  db: 0,

  enableOfflineQueue: false,
  commandTimeout: 250,

  retryStrategy(times) {
    const jitter = Math.floor(Math.random() * 200);
    return Math.min(Math.pow(2, times - 1) * 50, 5000) + jitter;
  },
});

export let isCacheHealthy = false;

cacheClient.on('connect', () => {
  logger.info('Cache client connected successfully!');
  isCacheHealthy = false;
});

cacheClient.on('ready', () => {
  logger.info('Cache client is ready to accept commands');
  isCacheHealthy = false;
});

cacheClient.on('error', (error) => {
  logger.error({ err: error }, 'Cache client error');
  isCacheHealthy = false;
});

cacheClient.on('close', () => {
  logger.warn('Cache client connection closed');
  isCacheHealthy = false;
});

cacheClient.on('reconnecting', (delay: number) => {
  logger.warn({ delay }, 'Cache client reconnecting');
  isCacheHealthy = false;
});

cacheClient.on('end', () => {
  logger.info('Cache client connection ended');
  isCacheHealthy = false;
});

let isCheckingHealth = false; // prevent overlapping health checks, only one running check at a time

async function checkCacheHealth() {
  if (isCheckingHealth) return;

  if (cacheClient.status !== 'ready') {
    isCacheHealthy = false;
    return;
  }

  isCheckingHealth = true;

  try {
    const response = await cacheClient.ping();

    isCacheHealthy = response === 'PONG' && cacheClient.status === 'ready';
  } catch {
    isCacheHealthy = false;
  } finally {
    isCheckingHealth = false;
  }
}

setInterval(checkCacheHealth, 10_000);
