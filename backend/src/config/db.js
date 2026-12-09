import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Prevent unhandled 'error' events on idle clients from crashing the process.
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Verifies that PostgreSQL is reachable using a lightweight query.
 * Returns { ok: true, timestamp } on success or { ok: false, error } on failure.
 */
export async function checkDbConnection() {
  try {
    const result = await pool.query('SELECT NOW() AS now');
    return {
      ok: true,
      timestamp: result.rows[0].now,
    };
  } catch (err) {
    console.error('PostgreSQL connection check failed:', err.message);
    return {
      ok: false,
      error: err.message,
    };
  }
}

export default pool;
