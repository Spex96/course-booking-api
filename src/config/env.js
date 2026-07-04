const path = require('path');
const dotenv = require('dotenv');

// Load the appropriate .env file. In tests, .env is intentionally NOT loaded —
// the in-memory MongoDB URI is injected by Jest's globalSetup.
if (process.env.NODE_ENV !== 'test') {
  const envFile = process.env.NODE_ENV === 'production' ? '.env' : '.env';
  dotenv.config({ path: path.resolve(process.cwd(), envFile) });
}

/**
 * Centralized, validated environment configuration.
 * Every other module reads from here — never from process.env directly —
 * so a typo in an env var name fails fast at boot instead of silently
 * propagating `undefined` through the app.
 */
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  appName: process.env.APP_NAME || 'course-booking-api',

  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/course_booking',

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessTtl: process.env.JWT_ACCESS_TTL || '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL || '7d',
  },

  cookie: {
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: process.env.COOKIE_SAMESITE || 'lax',
  },

  corsOrigin: (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  rateLimit: {
    loginWindowMs: parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || '900000', 10),
    loginMax: parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '10', 10),
  },

  pagination: {
    defaultLimit: parseInt(process.env.DEFAULT_PAGE_LIMIT || '10', 10),
    maxLimit: parseInt(process.env.MAX_PAGE_LIMIT || '100', 10),
  },

  logLevel: process.env.LOG_LEVEL || 'info',

  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
};

/** Fail fast if secrets required for production are missing. */
function assertRequiredEnv() {
  if (env.isProduction) {
    const missing = [];
    if (!env.jwt.accessSecret) missing.push('JWT_ACCESS_SECRET');
    if (!env.jwt.refreshSecret) missing.push('JWT_REFRESH_SECRET');
    if (missing.length) {
      throw new Error(
        `Missing required environment variables in production: ${missing.join(', ')}`
      );
    }
  }
}

assertRequiredEnv();

module.exports = env;
module.exports.assertRequiredEnv = assertRequiredEnv;
