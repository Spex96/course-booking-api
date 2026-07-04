const env = require('../config/env');
const authService = require('../services/auth.service');
const { sendCreated, sendSuccess } = require('../utils/response');

/**
 * Set the refresh token as an httpOnly cookie AND return it in the body.
 * Browsers get the cookie automatically; non-browser clients use the body.
 */
function setRefreshCookie(res, refreshToken) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days — matches JWT_REFRESH_TTL
    path: '/api/auth',
  });
}

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    setRefreshCookie(res, result.refreshToken);
    return sendCreated(res, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    setRefreshCookie(res, result.refreshToken);
    return sendSuccess(res, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    // Prefer body, fall back to httpOnly cookie (browser flow).
    const refreshToken = req.body.refreshToken || req.cookies.refreshToken;
    const result = await authService.refresh({ refreshToken });
    setRefreshCookie(res, result.refreshToken);
    return sendSuccess(res, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    // req.user is guaranteed by the authenticate middleware.
    await authService.logout(req.user.id);
    res.clearCookie('refreshToken', { path: '/api/auth' });
    return sendSuccess(res, { success: true });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    return sendSuccess(res, user);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};
