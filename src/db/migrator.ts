import fs from "node:fs";
import path from "node:path";

type SqlClient = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
};

export const applyMigrations = async (db: SqlClient, migrationsDir: string): Promise<void> => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const appliedRows = await db.query("SELECT name FROM schema_migrations ORDER BY name ASC");
  const applied = new Set(
    appliedRows.rows
      .map((row) => (typeof row.name === "string" ? row.name : ""))
      .filter(Boolean)
  );

  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".up.sql"))
    .sort();

  for (const fileName of migrationFiles) {
    if (applied.has(fileName)) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, fileName), "utf8");
    await db.query("BEGIN");
    try {
      await db.query(sql);
      await db.query(
        "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [fileName]
      );
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    }
  }
};

export const rollbackLastMigration = async (
  db: SqlClient,
  migrationsDir: string
): Promise<string | null> => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const lastRes = await db.query(
    "SELECT name FROM schema_migrations ORDER BY applied_at DESC, name DESC LIMIT 1"
  );
  const lastName = lastRes.rows.length > 0 && typeof lastRes.rows[0].name === "string"
    ? (lastRes.rows[0].name as string)
    : null;

  if (!lastName) return null;

  const downFile = lastName.replace(".up.sql", ".down.sql");
  const downPath = path.join(migrationsDir, downFile);
  if (!fs.existsSync(downPath)) {
    throw new Error(`Missing rollback migration file: ${downFile}`);
  }

  const downSql = fs.readFileSync(downPath, "utf8");
  await db.query("BEGIN");
  try {
    await db.query(downSql);
    await db.query("DELETE FROM schema_migrations WHERE name = $1", [lastName]);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }

  return lastName;
};
