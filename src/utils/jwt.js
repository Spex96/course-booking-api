const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError } = require('./ApiError');

/** Token types — distinguished so an access secret can't sign refresh tokens. */
const TOKEN_TYPES = {
  ACCESS: 'access',
  REFRESH: 'refresh',
};

/**
 * Sign a short-lived access token. Carries the user id and role so RBAC
 * decisions can be made without a DB lookup on every request.
 */
function signAccessToken(user) {
  return jwt.sign(
    {
      type: TOKEN_TYPES.ACCESS,
      sub: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessTtl }
  );
}

/**
 * Sign a long-lived refresh token. Carries only the user id and a type marker;
 * refresh tokens must be re-verified and exchanged, never used for authorization.
 */
function signRefreshToken(user, tokenId) {
  return jwt.sign(
    {
      type: TOKEN_TYPES.REFRESH,
      sub: user._id.toString(),
      jti: tokenId,
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshTtl }
  );
}

function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.jwt.accessSecret);
    if (payload.type !== TOKEN_TYPES.ACCESS) {
      throw new UnauthorizedError('Invalid token type');
    }
    return payload;
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new UnauthorizedError('Access token expired');
    }
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError('Invalid access token');
  }
}

function verifyRefreshToken(token) {
  try {
    const payload = jwt.verify(token, env.jwt.refreshSecret);
    if (payload.type !== TOKEN_TYPES.REFRESH) {
      throw new UnauthorizedError('Invalid token type');
    }
    return payload;
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new UnauthorizedError('Refresh token expired');
    }
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError('Invalid refresh token');
  }
}

module.exports = {
  TOKEN_TYPES,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
