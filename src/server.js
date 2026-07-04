const app = require('./app');
const env = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/database');

/**
 * Server bootstrap. `app.js` only configures the Express app; this file
 * is responsible for connecting to MongoDB and binding the HTTP listener.
 * Keeping them separate is what lets integration tests import `app` without
 * binding a port or requiring a live database.
 */
async function start() {
  // Skip DB connection when running unit tests (the test harness connects
  // to an in-memory Mongo itself).
  if (process.env.NODE_ENV !== 'test') {
    await connectDatabase();
  }

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(
      `[${env.appName}] listening on :${env.port} (${env.nodeEnv})`
    );
    // eslint-disable-next-line no-console
    console.log(`[${env.appName}] Swagger docs at /api-docs`);
  });

  // Graceful shutdown.
  const shutdown = async (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[${env.appName}] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    // Force-exit after 10s if connections don't drain.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  return server;
}

// Only auto-start when run directly (not when imported by tests).
if (require.main === module) {
  start().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
