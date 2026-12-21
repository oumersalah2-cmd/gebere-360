import { prepareMaize } from './modules/crop-health/maize-classifier';
import { expirePending } from './modules/crop-health/diagnosis-review';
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
  // Expire private photo reviews at startup and every hour while a replica is running.
  // The database update is idempotent; multiple replicas can safely run it.
  let cleaning = false;
  async function cleanup() {
    if (cleaning) return;
    cleaning = true;
    try { await expirePending(); }
    catch { console.warn('Diagnosis review expiry cleanup failed; retry on next interval.'); }
    finally { cleaning = false; }
  }
  await cleanup();
  const timer = setInterval(() => { void cleanup(); }, 60 * 60 * 1000);
  timer.unref();
  const server = app.listen(config.port, () => {
    console.log(`Gebere360 API listening on port ${config.port} (${config.nodeEnv})`);
  });

  function shutdown(signal: NodeJS.Signals) {
    clearInterval(timer);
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
