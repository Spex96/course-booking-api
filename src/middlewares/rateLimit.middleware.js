const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { TooManyRequestsError } = require('../utils/ApiError');

/**
 * Brute-force protection for the login endpoint. We use a custom handler so the
 * response matches the rest of our error envelope instead of express-rate-limit's
 * default `{ error: 'Too many requests...' }` shape.
 *
 * Keyed by IP+email when available, falls back to IP only.
 */
const loginLimiter = rateLimit({
  windowMs: env.rateLimit.loginWindowMs,
  max: env.rateLimit.loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = (req.body && req.body.email) ? String(req.body.email).toLowerCase() : '';
    return `${req.ip}|${email}`;
  },
  handler: (req, res, next, options) => {
    next(
      new TooManyRequestsError(
        `Too many login attempts. Please try again in ${Math.ceil(options.windowMs / 60000)} minutes.`
      )
    );
  },
});

/**
 * Generic API-wide limiter to protect against floods. Less aggressive than the
 * login limiter — applied globally in app.js.
 */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new TooManyRequestsError('Too many requests, please slow down.'));
  },
});

module.exports = {
  loginLimiter,
  apiLimiter,
};
