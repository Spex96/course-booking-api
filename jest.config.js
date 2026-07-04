module.exports = {
  testEnvironment: 'node',
  testTimeout: 15000,
  forceExit: true,
  detectOpenHandles: true,
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  // Boots an in-memory MongoDB once for the whole test run and exposes its URI
  // via process.env.MONGODB_URI so the app can pick it up.
  globalSetup: '<rootDir>/tests/global-setup.js',
  globalTeardown: '<rootDir>/tests/global-teardown.js',
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',
    '!src/docs/**',
  ],
};
