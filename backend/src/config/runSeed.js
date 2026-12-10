import { initDb } from './initDb.js';
import { seedIfEmpty } from './seed.js';
import { closeDb } from './db.js';

await initDb();
await seedIfEmpty();
await closeDb();
console.log('Database initialized and seeded.');
