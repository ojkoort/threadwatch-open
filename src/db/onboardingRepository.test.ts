import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { applyMigrations } from "./migrator.js";
import { OnboardingRepository } from "./onboardingRepository.js";

const shouldSkip = !process.env.DATABASE_URL;
const it = (name: string, fn: () => Promise<void>) =>
  test(name, { skip: shouldSkip }, fn);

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

it("schedules onboarding deliveries with delay offsets and prevents duplicates", async () => {
  const repository = new OnboardingRepository(pool);
  const teamId = "T-ONB";
  const userId = "U-NEW";

  await repository.createOnboardingMessage({
    teamId,
    stepOrder: 1,
    delayMinutes: 0,
    content: "Welcome!",
    isActive: true
  });
  await repository.createOnboardingMessage({
    teamId,
    stepOrder: 2,
    delayMinutes: 10,
    content: "Read the onboarding guide.",
    isActive: true
  });

  const base = new Date("2026-01-01T00:00:00.000Z");
  const firstCreated = await repository.scheduleDeliveriesForMember(teamId, userId, base);
  const secondCreated = await repository.scheduleDeliveriesForMember(teamId, userId, base);

  assert.equal(firstCreated, 2);
  assert.equal(secondCreated, 0);

  const dueAtFive = await repository.listDueDeliveries("2026-01-01T00:05:00.000Z");
  assert.equal(dueAtFive.length, 1);
  assert.equal(dueAtFive[0]?.content, "Welcome!");

  const dueAtFifteen = await repository.listDueDeliveries("2026-01-01T00:15:00.000Z");
  assert.equal(dueAtFifteen.length, 2);
});

