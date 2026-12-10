import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let pool = null;
let pgliteInstance = null;

function isPlaceholderDatabaseUrl(url) {
  return !url || url.includes('user:password@localhost') || url.trim() === '';
}

async function getDbClient() {
  if (pool) return { type: 'pg', client: pool };
  if (pgliteInstance) return { type: 'pglite', client: pgliteInstance };

  if (!isPlaceholderDatabaseUrl(env.databaseUrl)) {
    const useSsl =
      env.isProduction ||
      env.databaseUrl.includes('render.com') ||
      env.databaseUrl.includes('sslmode=require');

    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
    return { type: 'pg', client: pool };
  }

  if (env.isProduction) {
    throw new Error('DATABASE_URL must be configured in production');
  }

  // Local development fallback when Postgres is not running locally
  const { PGlite } = await import('@electric-sql/pglite');
  const dataDir =
    process.env.PGLITE_DATA_DIR ||
    path.resolve(__dirname, '../../.pglite-data');
  pgliteInstance = dataDir === ':memory:' ? new PGlite() : new PGlite(dataDir);
  await pgliteInstance.waitReady;
  console.log(`[DB] Using embedded PGlite at ${dataDir}`);
  return { type: 'pglite', client: pgliteInstance };
}

export async function query(text, params = []) {
  const db = await getDbClient();
  return db.client.query(text, params);
}

export async function exec(sql) {
  const db = await getDbClient();
  if (db.type === 'pglite') {
    return db.client.exec(sql);
  }
  return db.client.query(sql);
}

export async function withTransaction(callback) {
  const db = await getDbClient();

  if (db.type === 'pglite') {
    return db.client.transaction(async (tx) => callback(tx));
  }

  const client = await db.client.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
}
