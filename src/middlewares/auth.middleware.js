const { verifyAccessToken } = require('../utils/jwt');
const { UnauthorizedError, ForbiddenError } = require('../utils/ApiError');

/**
 * Extract a Bearer token from the Authorization header and verify it.
 * On success attaches `req.user = { id, role, name, email }`.
 */
function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (!scheme || !token) {
    return next(new UnauthorizedError('Missing Authorization header'));
  }
  if (scheme.toLowerCase() !== 'bearer') {
    return next(new UnauthorizedError('Authorization scheme must be Bearer'));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role,
      name: payload.name,
      email: payload.email,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Role-based access control. Usage:
 *   router.post('/courses', authenticate, authorize('instructor', 'admin'), handler)
 *
 * Must run AFTER `authenticate`.
 */
function authorize(...roles) {
  if (roles.length === 0) {
    throw new Error('authorize() requires at least one role');
  }
  return function authorizeMiddleware(req, _res, next) {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `This action requires one of the following roles: ${roles.join(', ')}`
        )
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
};
