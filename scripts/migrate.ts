import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";
import { applyMigrations } from "../src/db/migrator.js";

dotenv.config();

const migrationsDir = path.resolve(process.cwd(), "migrations");
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl) {
  throw new Error("Missing required environment variable: DATABASE_URL");
}

const { Pool } = pg;
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: process.env.DATABASE_SSL === "1" ? { rejectUnauthorized: false } : undefined
});

const run = async (): Promise<void> => {
  const client = await pool.connect();
  try {
    await applyMigrations(client, migrationsDir);
    console.log(`Applied migrations from ${migrationsDir}`);
  } finally {
    client.release();
    await pool.end();
  }
};

await run();
