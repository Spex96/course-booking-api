const mongoose = require('mongoose');
const env = require('./env');

/**
 * Single mongoose connection shared across the app.
 * We use a function (not a top-level connect) so tests can connect after the
 * in-memory Mongo server has booted, and so the server lifecycle is explicit.
 */
let isConnected = false;

async function connectDatabase(uri = env.mongoUri) {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    // eslint-disable-next-line no-console
    console.log(`[mongo] connected to ${maskUri(uri)}`);
  });
  mongoose.connection.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('[mongo] connection error:', err.message);
  });
  mongoose.connection.on('disconnected', () => {
    // eslint-disable-next-line no-console
    console.log('[mongo] disconnected');
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: env.nodeEnv !== 'production',
  });

  isConnected = true;
  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

function maskUri(uri) {
  return uri.replace(/:\/\/[^@]*@/, '://***:***@');
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  mongoose,
};
