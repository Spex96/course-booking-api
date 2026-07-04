/**
 * Stop the in-memory MongoDB started by global-setup.
 * The instance is stashed on `global.__MONGO_SERVER__` because Jest runs
 * globalSetup and globalTeardown in the same Jest worker process.
 */
module.exports = async function globalTeardown() {
  if (global.__MONGO_SERVER__) {
    await global.__MONGO_SERVER__.stop();
    delete global.__MONGO_SERVER__;
  }
};
