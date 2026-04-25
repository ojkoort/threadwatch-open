import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";
import { rollbackLastMigration } from "../src/db/migrator.js";

dotenv.config();

const migrationsDir = path.resolve(process.cwd(), "migrations");
const steps = Math.max(1, Number(process.argv[2] ?? "1"));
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
    for (let i = 0; i < steps; i += 1) {
      const rolledBack = await rollbackLastMigration(client, migrationsDir);
      if (!rolledBack) {
        console.log("No migrations left to roll back.");
        break;
      }
      console.log(`Rolled back: ${rolledBack}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
};

await run();
