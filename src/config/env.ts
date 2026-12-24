import 'dotenv/config';
import type { StringValue } from 'ms';

const NODE_ENV = process.env.NODE_ENV;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN;
const LOGIN_RATE_LIMIT = process.env.LOGIN_RATE_LIMIT;
const REGISTER_RATE_LIMIT = process.env.REGISTER_RATE_LIMIT;
const VALKEY_HOST = process.env.VALKEY_HOST;
const VALKEY_CACHE_PORT = process.env.VALKEY_CACHE_PORT;
const VALKEY_JOBS_PORT = process.env.VALKEY_JOBS_PORT;
const CACHE_TTL_SECONDS = process.env.CACHE_TTL_SECONDS ?? 60;

if (!NODE_ENV || !['development', 'test', 'production'].includes(NODE_ENV)) {
  throw new Error('NODE_ENV is invalid');
}

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined');
}

if (!JWT_EXPIRES_IN) {
  throw new Error('JWT_EXPIRES_IN is not defined');
}

if (!LOGIN_RATE_LIMIT) {
  throw new Error('LOGIN_RATE_LIMIT is not defined ');
}

const loginVal = Number(LOGIN_RATE_LIMIT);

if (!Number.isInteger(loginVal) || loginVal < 1) {
  throw new Error('LOGIN_RATE_LIMIT is invalid');
}

if (!REGISTER_RATE_LIMIT) {
  throw new Error('REGISTER_RATE_LIMIT is not defined');
}

const registerVal = Number(REGISTER_RATE_LIMIT);

if (!Number.isInteger(registerVal) || registerVal < 1) {
  throw new Error('REGISTER_RATE_LIMIT is invalid');
}

const SENTRY_DSN = process.env.SENTRY_DSN;

if (!SENTRY_DSN) {
  throw new Error('SENTRY_DSN is not defined');
}

if (!VALKEY_HOST) {
  throw new Error('VALKEY_HOST is not defined');
}

if (!VALKEY_CACHE_PORT) {
  throw new Error('VALKEY_CACHE_PORT is not defined');
}

const cachePortVal = Number(VALKEY_CACHE_PORT);

if (!Number.isInteger(cachePortVal) || cachePortVal < 1 || cachePortVal > 65535) {
  throw new Error('VALKEY_CACHE_PORT is invalid');
}

if (!VALKEY_JOBS_PORT) {
  throw new Error('VALKEY_JOBS_PORT is not defined');
}

const jobsPortVal = Number(VALKEY_JOBS_PORT);

if (!Number.isInteger(jobsPortVal) || jobsPortVal < 1 || jobsPortVal > 65535) {
  throw new Error('VALKEY_JOBS_PORT is invalid');
}

if (cachePortVal === jobsPortVal) {
  throw new Error('VALKEY_JOBS has the same port as VALKEY_CACHE');
}

const ttlVal = Number(CACHE_TTL_SECONDS);

if (!Number.isInteger(ttlVal) || ttlVal < 1) {
  throw new Error('CACHE_TTL_SECONDS is invalid');
}

export const env = {
  NODE_ENV,
  JWT_SECRET,
  JWT_EXPIRES_IN: JWT_EXPIRES_IN as StringValue,
  LOGIN_RATE_LIMIT: Number(LOGIN_RATE_LIMIT),
  REGISTER_RATE_LIMIT: Number(REGISTER_RATE_LIMIT),
  SENTRY_DSN,
  VALKEY_HOST,
  VALKEY_CACHE_PORT: Number(VALKEY_CACHE_PORT),
  VALKEY_JOBS_PORT: Number(VALKEY_JOBS_PORT),
  CACHE_TTL_SECONDS: Number(CACHE_TTL_SECONDS),
};
