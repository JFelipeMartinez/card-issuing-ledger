import { migrate } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';

export async function setup() {
  if (!process.env.DATABASE_URL) return; // unit tests only
  const pool = createPool();
  try {
    await migrate(pool);
  } finally {
    await pool.end();
  }
}
