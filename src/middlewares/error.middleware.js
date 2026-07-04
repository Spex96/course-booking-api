const mongoose = require('mongoose');
const { ApiError, ValidationError, NotFoundError } = require('../utils/ApiError');

/**
 * Generate a short, unique-ish request id for log correlation. We don't need
 * a full UUID — 8 hex chars are enough to grep logs across a single request.
 */
function requestId(req, res, next) {
  req.id = req.headers['x-request-id'] || req.id || Math.random().toString(16).slice(2, 10);
  res.setHeader('x-request-id', req.id);
  next();
}

/** 404 handler for unmatched routes — kept separate from the main error handler. */
function notFound(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
}

/**
 * Centralized error handler. Maps every kind of error we expect to see —
 * our own ApiError subclasses, Mongoose errors, Zod errors, JWT errors —
 * onto the unified error envelope:
 *
 *   { success: false, error: { code, message, details? } }
 *
 * Programmer bugs (non-operational errors) get a generic 500 message in
 * production so we never leak stack traces to clients.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const log = buildLogEntry(err, req);

  let status = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Something went wrong';
  let details = err.details;

  // Mongoose: bad ObjectId / cast failure
  if (err instanceof mongoose.Error.CastError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = `Invalid ${err.path}: ${err.value}`;
    details = { field: err.path, value: err.value };
  }

  // Mongoose: schema validation failure
  else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // MongoDB duplicate key (e.g. unique email, unique (user,course) enrollment)
  else if (err && err.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    message = 'A resource with that unique value already exists';
    details = err.keyValue
      ? Object.entries(err.keyValue).map(([field, value]) => ({ field, value }))
      : undefined;
  }

  // JWT errors (caught here as a safety net; verifyAccessToken already wraps these)
  else if (err.name === 'TokenExpiredError') {
    status = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Token expired';
  } else if (err.name === 'JsonWebTokenError') {
    status = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid token';
  }

  // Zod errors (safety net — our validate middleware should catch these first)
  else if (err.name === 'ZodError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = err.issues;
  }

  // Non-operational errors (programmer bugs) — never leak internals in prod.
  if (!err.isOperational && !(err instanceof ApiError)) {
    status = 500;
    code = 'INTERNAL_ERROR';
    message = 'Internal server error';
    // eslint-disable-next-line no-console
    console.error('[unhandled]', err);
  }

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error(JSON.stringify(log));
  } else if (process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.warn(JSON.stringify(log));
  }

  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(req.id ? { requestId: req.id } : {}),
    },
  });
}

function buildLogEntry(err, req) {
  return {
    timestamp: new Date().toISOString(),
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    ip: req.ip,
    userId: req.user ? req.user.id : null,
    errorName: err.name,
    message: err.message,
    statusCode: err.statusCode || 500,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
  };
}

module.exports = {
  requestId,
  notFound,
  errorHandler,
};
