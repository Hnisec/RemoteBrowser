import pg from "pg";
import { env } from "../env.js";
import { createLogger } from "../config.js";

const { Pool } = pg;
const logger = createLogger("database");

let pool: pg.Pool | null = null;

export function getConnectionConfig(): pg.PoolConfig {
  if (env.DATABASE_URL) {
    return {
      connectionString: env.DATABASE_URL,
      ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
    };
  }

  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  };
}

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new Pool(getConnectionConfig());

    pool.on("error", (err) => {
      logger.error({ error: err }, "Unexpected database pool error");
    });

    pool.on("connect", () => {
      logger.debug("New database connection established");
    });
  }

  return pool;
}

export async function query<T extends pg.QueryResultRow = Record<string, unknown>>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const result = await getPool().query<T>(text, params);
  const duration = Date.now() - start;

  logger.debug(
    {
      query: text.substring(0, 100),
      duration,
      rows: result.rowCount,
    },
    "Database query executed",
  );

  return result;
}

export async function getClient(): Promise<pg.PoolClient> {
  return getPool().connect();
}

export async function transaction<T>(callback: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getClient();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function testConnection(): Promise<boolean> {
  try {
    const result = await query("SELECT NOW()");
    logger.info("Database connection test successful");
    return result.rows.length > 0;
  } catch (error) {
    logger.error({ error }, "Database connection test failed");
    return false;
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info("Database pool closed");
  }
}

export { pool };
