import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { applyMigrations } from "./migrator.js";
import { ConfigRepository } from "./configRepository.js";
import { QuestionRepository } from "./questionRepository.js";

const shouldSkip = !process.env.DATABASE_URL;
const it = (name: string, fn: () => Promise<void>) =>
  test(name, { skip: shouldSkip }, fn);

const diffMinutes = (fromIso: string, toIso: string): number => {
  return (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000;
};

const { Pool } = pg;
const migrationsDir = path.resolve(process.cwd(), "migrations");

let pool: pg.Pool;

test.before(async () => {
  if (shouldSkip) return;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "1" ? { rejectUnauthorized: false } : undefined
  });
  await applyMigrations(pool, migrationsDir);
});

test.beforeEach(async () => {
  if (shouldSkip) return;
  await pool.query(`
    TRUNCATE
      replies,
      questions,
      channel_configs,
      onboarding_deliveries,
      onboarding_messages,
      workspace_configs,
      workspaces,
      processed_slack_events,
      observed_channel_messages,
      slack_channel_cache,
      slack_user_cache
    RESTART IDENTITY CASCADE
  `);
  await pool.query(
    `
    INSERT INTO worker_metrics (id) VALUES (1)
    ON CONFLICT (id) DO NOTHING
  `
  );
});

test.after(async () => {
  if (shouldSkip) return;
  await pool.end();
});

it("sets default 60-minute SLA timer on question detection", async () => {
  const repo = new QuestionRepository(pool);

  const result = await repo.saveDetectedQuestion({
    teamId: "T1",
    channelId: "C1",
    messageTs: "1000.1",
    threadTs: "1000.1",
    authorUserId: "U1",
    messageText: "How do we deploy this?"
  });

  assert.equal(result.saved, true);
  assert.equal(result.reason, "saved");

  const res = await pool.query(
    `
    SELECT detected_at, sla_deadline_at
    FROM questions
    WHERE team_id = $1 AND channel_id = $2
    LIMIT 1
  `,
    ["T1", "C1"]
  );

  assert.equal(res.rows.length, 1);
  const row = res.rows[0];
  const detectedAt = row.detected_at instanceof Date ? row.detected_at.toISOString() : row.detected_at;
  const slaDeadlineAt =
    row.sla_deadline_at instanceof Date ? row.sla_deadline_at.toISOString() : row.sla_deadline_at;
  const minutes = diffMinutes(detectedAt, slaDeadlineAt);
  assert.ok(minutes >= 59 && minutes <= 61, `expected ~60 minutes, got ${minutes}`);
});

it("uses channel-config SLA timer when configured", async () => {
  const cfgRepo = new ConfigRepository(pool);
  await cfgRepo.upsertChannelConfig({
    teamId: "T2",
    channelId: "C2",
    monitoringEnabled: true,
    slaMinutes: 30,
    escalationMinutes: 90,
    escalationUserId: null
  });

  const repo = new QuestionRepository(pool);
  const result = await repo.saveDetectedQuestion({
    teamId: "T2",
    channelId: "C2",
    messageTs: "2000.1",
    threadTs: "2000.1",
    authorUserId: "U2",
    messageText: "What is the release status?"
  });

  assert.equal(result.saved, true);
  assert.equal(result.reason, "saved");

  const res = await pool.query(
    `
    SELECT detected_at, sla_deadline_at
    FROM questions
    WHERE team_id = $1 AND channel_id = $2
    LIMIT 1
  `,
    ["T2", "C2"]
  );

  assert.equal(res.rows.length, 1);
  const row = res.rows[0];
  const detectedAt = row.detected_at instanceof Date ? row.detected_at.toISOString() : row.detected_at;
  const slaDeadlineAt =
    row.sla_deadline_at instanceof Date ? row.sla_deadline_at.toISOString() : row.sla_deadline_at;
  const minutes = diffMinutes(detectedAt, slaDeadlineAt);
  assert.ok(minutes >= 29 && minutes <= 31, `expected ~30 minutes, got ${minutes}`);
});

it("duplicate question detection does not create duplicate timers", async () => {
  const repo = new QuestionRepository(pool);

  const first = await repo.saveDetectedQuestion({
    teamId: "T3",
    channelId: "C3",
    messageTs: "3000.1",
    threadTs: "3000.1",
    authorUserId: "U3",
    messageText: "Can someone review this?"
  });
  const second = await repo.saveDetectedQuestion({
    teamId: "T3",
    channelId: "C3",
    messageTs: "3000.1",
    threadTs: "3000.1",
    authorUserId: "U3",
    messageText: "Can someone review this?"
  });

  assert.equal(first.reason, "saved");
  assert.equal(second.reason, "duplicate");

  const res = await pool.query(
    "SELECT COUNT(*)::int AS count FROM questions WHERE team_id = $1 AND channel_id = $2",
    ["T3", "C3"]
  );
  assert.equal(Number(res.rows[0]?.count ?? 0), 1);
});
