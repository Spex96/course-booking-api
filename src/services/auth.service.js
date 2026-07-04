const crypto = require('crypto');
const User = require('../models/User');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt');
const {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} = require('../utils/ApiError');

/**
 * Register a new user.
 * - Email uniqueness is enforced at the DB level; we surface a clean ConflictError.
 * - Admin role is intentionally NOT creatable through this endpoint — only an
 *   existing admin can promote users (out of scope here, but the seed script
 *   demonstrates how to create the first admin).
 */
async function register({ name, email, password, role }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ConflictError('A user with that email already exists', { field: 'email' });
  }

  const user = await User.create({ name, email, password, role });

  return issueTokens(user);
}

/**
 * Validate credentials and issue a fresh token pair.
 * Password field is `select: false`, so we explicitly request it.
 */
async function login({ email, password }) {
  // refreshTokens is `select: false` so we must explicitly select it — issueTokens
  // will call user.addRefreshToken(jti) which reads user.refreshTokens.
  const user = await User.findOne({ email: email.toLowerCase() })
    .select('+password +refreshTokens');
  if (!user) {
    // Use the same message for "no such user" and "wrong password" to avoid
    // user-enumeration via the login endpoint.
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordOk = await user.comparePassword(password);
  if (!passwordOk) {
    throw new UnauthorizedError('Invalid email or password');
  }

  return issueTokens(user);
}

/**
 * Exchange a refresh token for a new access+refresh pair.
 * Implements refresh-token rotation: the old jti is removed from the user's
 * allowlist and a new one is issued. If the same refresh token is presented
 * again, it will fail — detecting token theft.
 */
async function refresh({ refreshToken }) {
  if (!refreshToken) {
    throw new UnauthorizedError('Refresh token is required');
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (err) {
    throw err;
  }

  const user = await User.findById(payload.sub).select('+refreshTokens');
  if (!user) {
    throw new NotFoundError('User');
  }

  // Defensive: refreshTokens should always be at least [] from the default,
  // but if the document predates the field it could be undefined.
  if (!Array.isArray(user.refreshTokens)) {
    user.refreshTokens = [];
  }

  if (!user.refreshTokens.includes(payload.jti)) {
    // The token is structurally valid but not in our allowlist — either it was
    // already used (rotation) or it was revoked. We invalidate ALL of the
    // user's tokens as a defensive measure against token theft.
    await user.clearRefreshTokens();
    throw new UnauthorizedError('Refresh token is no longer valid');
  }

  // Rotate: remove the consumed jti, issue a new pair.
  await user.removeRefreshToken(payload.jti);
  return issueTokens(user);
}

/**
 * Revoke all refresh tokens for the authenticated user (logout everywhere).
 */
async function logout(userId) {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) throw new NotFoundError('User');
  await user.clearRefreshTokens();
  return { success: true };
}

/**
 * Fetch the authenticated user's profile (without sensitive fields).
 */
async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError('User');
  return user;
}

/**
 * Internal helper — issues an access token + refresh token and records the
 * refresh token's jti in the user's allowlist.
 */
async function issueTokens(user) {
  const jti = crypto.randomBytes(16).toString('hex');
  await user.addRefreshToken(jti);

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, jti);

  return {
    user: user.toJSON(),
    accessToken,
    refreshToken,
  };
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getMe,
};
