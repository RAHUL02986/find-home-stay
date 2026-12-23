import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from './config/db';
import { createApp } from './app';
import { env, authorizeNetConfigured, webhookConfigured } from './config/env';
import { sweep } from './services/booking.service';

async function main() {
  await connectDatabase();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] StayFinder API listening on :${env.PORT} (${env.NODE_ENV})`);
    // eslint-disable-next-line no-console
    console.log(`[api] Authorize.Net: ${authorizeNetConfigured ? 'configured' : 'NOT configured'} · webhook secret: ${webhookConfigured ? 'set' : 'MISSING'}`);
  });

  // Periodic housekeeping: expire unpaid holds, complete finished stays.
  const sweeper = setInterval(() => {
    void sweep().catch(() => undefined);
  }, 60_000);
  sweeper.unref();

  const shutdown = async (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`[api] ${signal} received — shutting down`);
    clearInterval(sweeper);
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[api] fatal', err);
  process.exit(1);
});