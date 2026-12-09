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
    const errorMessage =
      err.message ||
      (Array.isArray(err.errors) &&
        err.errors
          .map((e) => e.message)
          .filter(Boolean)
          .join('; ')) ||
      err.code ||
      'Unknown database connection error';

    console.error('PostgreSQL connection check failed:', errorMessage);
    return {
      ok: false,
      error: errorMessage,
    };
  }
}

export default pool;
