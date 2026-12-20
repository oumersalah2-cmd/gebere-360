import { prepareMaize } from './modules/crop-health/maize-classifier';
import { createApp } from './app';
import { config } from './config';
import { initializeDatabase } from './lib/db';

const app = createApp();

async function startServer() {
  if (config.isProduction && config.jwtSecret.length < 32) {
    throw new Error('Set a random JWT_SECRET of at least 32 characters.');
  }
  void prepareMaize().catch(() => console.warn('Maize model preload failed, will load on demand.'));
  await initializeDatabase();
  const server = app.listen(config.port, () => {
    console.log(`Gebere360 API listening on port ${config.port} (${config.nodeEnv})`);
  });

  function shutdown(signal: NodeJS.Signals) {
    console.log(`${signal} received. Closing the HTTP server.`);
    server.close(() => process.exit(0));
  }

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((error) => {
  console.error('[DATABASE] Startup failed:', error.message);
  process.exit(1);
});
