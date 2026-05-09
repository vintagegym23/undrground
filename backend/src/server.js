'use strict';

const config = require('./config');
const { testConnection } = require('./config/database');
const app = require('./app');
const { startQueue } = require('./jobs/queue');
const { startMatchingJob } = require('./jobs/matching.job');

async function start() {
  await testConnection();

  app.listen(config.port, () => {
    console.log(`UNDRGROUND backend running on http://localhost:${config.port} [${config.nodeEnv}]`);
  });

  startQueue();
  startMatchingJob();
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
