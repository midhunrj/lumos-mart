import { env } from './config/env.js';
import { initDb } from './config/initDb.js';
import { seedIfEmpty } from './config/seed.js';
import { createApp } from './app.js';

async function start() {
  await initDb();
  await seedIfEmpty();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[Server] Lumos E-Commerce API listening on port ${env.port}`);
  });
}

start().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
