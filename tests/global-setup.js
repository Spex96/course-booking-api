const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;

/**
 * Boot an in-memory MongoDB once for the whole test run and expose its URI
 * via process.env.MONGODB_URI so the app's config picks it up.
 *
 * We pin to MongoDB 7.x because the default (6.x) binary is not available
 * for Debian 12+ / Ubuntu 24.04 hosts.
 */
module.exports = async function globalSetup() {
  // Provide test-only JWT secrets so the app boots without a .env file.
  // These are never used in production (env.js asserts required secrets there).
  process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret-not-for-prod';
  process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-not-for-prod';
  process.env.NODE_ENV = 'test';

  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  process.env.MONGODB_URI = mongoServer.getUri();
  // Stash on global so globalTeardown (a separate module) can stop it.
  global.__MONGO_SERVER__ = mongoServer;
  // eslint-disable-next-line no-console
  console.log(`[jest globalSetup] in-memory mongo at ${process.env.MONGODB_URI}`);
};
