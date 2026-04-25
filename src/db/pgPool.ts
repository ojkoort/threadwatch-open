import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

let pool: pg.Pool | null = null;

export const getPool = (): pg.Pool => {
  if (pool) return pool;
  pool = new Pool({
    connectionString: env.databaseUrl,
    ssl: env.databaseSsl ? { rejectUnauthorized: false } : undefined
  });
  return pool;
};

export const closePool = async (): Promise<void> => {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
};
