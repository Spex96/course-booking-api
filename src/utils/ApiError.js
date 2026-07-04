/**
 * Custom error hierarchy. Controllers and services throw these; the centralized
 * error-handling middleware maps each subclass to an HTTP status and a stable
 * error code. This keeps error responses consistent across the entire API and
 * avoids scattered try/catch blocks with ad-hoc res.status(...) calls.
 *
 * Pattern:
 *   throw new NotFoundError('Course', courseId);
 *   throw new UnauthorizedError('Token expired');
 *   throw new ForbiddenError('Only the instructor can modify this course');
 */

class ApiError extends Error {
  /**
   * @param {number} statusCode HTTP status code
   * @param {string} message    Human-readable message
   * @param {object} [options]
   * @param {string} [options.code]  Stable machine-readable error code
   * @param {object} [options.details] Additional structured details
   */
  constructor(statusCode, message, options = {}) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = options.code || this.constructor.defaultCode || 'ERROR';
    this.details = options.details;
    this.isOperational = true; // marks errors we expect vs programmer bugs
    Error.captureStackTrace?.(this, this.constructor);
  }
}

class ValidationError extends ApiError {
  constructor(message = 'Validation failed', details) {
    super(400, message, { code: 'VALIDATION_ERROR', details });
  }
  static get defaultCode() { return 'VALIDATION_ERROR'; }
}

class UnauthorizedError extends ApiError {
  constructor(message = 'Authentication required', details) {
    super(401, message, { code: 'UNAUTHORIZED', details });
  }
  static get defaultCode() { return 'UNAUTHORIZED'; }
}

class ForbiddenError extends ApiError {
  constructor(message = 'You do not have permission to perform this action', details) {
    super(403, message, { code: 'FORBIDDEN', details });
  }
  static get defaultCode() { return 'FORBIDDEN'; }
}

class NotFoundError extends ApiError {
  constructor(resource = 'Resource', id) {
    const message = id ? `${resource} not found (id: ${id})` : `${resource} not found`;
    super(404, message, { code: 'NOT_FOUND' });
  }
  static get defaultCode() { return 'NOT_FOUND'; }
}

class ConflictError extends ApiError {
  constructor(message = 'Conflict', details) {
    super(409, message, { code: 'CONFLICT', details });
  }
  static get defaultCode() { return 'CONFLICT'; }
}

class TooManyRequestsError extends ApiError {
  constructor(message = 'Too many requests, please try again later') {
    super(429, message, { code: 'RATE_LIMIT_EXCEEDED' });
  }
  static get defaultCode() { return 'RATE_LIMIT_EXCEEDED'; }
}

module.exports = {
  ApiError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
};
