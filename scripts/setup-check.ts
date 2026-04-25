import { Buffer } from "node:buffer";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;
const shouldCheckDb = process.argv.includes("--check-db");

const requiredEnvVars = [
  "BASE_URL",
  "SLACK_CLIENT_ID",
  "SLACK_CLIENT_SECRET",
  "SLACK_SIGNING_SECRET",
  "SLACK_REDIRECT_URI",
  "ENCRYPTION_KEY_BASE64",
  "DATABASE_URL",
  "ADMIN_API_KEY",
  "CRON_SECRET"
];

const requiredBotScopes = [
  "channels:history",
  "channels:read",
  "chat:write",
  "groups:read",
  "im:write",
  "reactions:read",
  "users:read",
  "users:read.email"
];

const failures: string[] = [];
const warnings: string[] = [];

const isPlaceholder = (value: string): boolean => {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 0 || normalized === "change-me";
};

for (const key of requiredEnvVars) {
  const value = process.env[key];
  if (!value || value.trim().length === 0) {
    failures.push(`${key} is missing.`);
    continue;
  }

  if (isPlaceholder(value)) {
    failures.push(`${key} still has a placeholder value.`);
  }
}

const baseUrl = process.env.BASE_URL?.trim() ?? "";
if (baseUrl) {
  try {
    new URL(baseUrl);
  } catch {
    failures.push("BASE_URL must be a valid URL.");
  }
}

const redirectUri = process.env.SLACK_REDIRECT_URI?.trim() ?? "";
if (redirectUri) {
  try {
    const parsed = new URL(redirectUri);
    if (parsed.pathname !== "/slack/oauth/callback") {
      warnings.push("SLACK_REDIRECT_URI path is not /slack/oauth/callback.");
    }
  } catch {
    failures.push("SLACK_REDIRECT_URI must be a valid URL.");
  }
}

const encryptionKeyBase64 = process.env.ENCRYPTION_KEY_BASE64?.trim() ?? "";
if (encryptionKeyBase64) {
  try {
    const bytes = Buffer.from(encryptionKeyBase64, "base64");
    if (bytes.length !== 32) {
      failures.push("ENCRYPTION_KEY_BASE64 must decode to exactly 32 bytes.");
    }
  } catch {
    failures.push("ENCRYPTION_KEY_BASE64 is not valid base64.");
  }
}

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
if (databaseUrl && !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
  failures.push("DATABASE_URL must start with postgres:// or postgresql://.");
}

const slackBotScopesRaw = process.env.SLACK_BOT_SCOPES ?? "";
const providedBotScopes = new Set(
  slackBotScopesRaw
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean)
);
const missingScopes = requiredBotScopes.filter((scope) => !providedBotScopes.has(scope));
if (missingScopes.length > 0) {
  failures.push(
    `SLACK_BOT_SCOPES is missing required scopes: ${missingScopes.join(", ")}.`
  );
}

if (shouldCheckDb && databaseUrl && failures.length === 0) {
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.DATABASE_SSL === "1" ? { rejectUnauthorized: false } : undefined
  });

  try {
    await pool.query("SELECT 1");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    failures.push(`Database connectivity check failed: ${message}`);
  } finally {
    await pool.end();
  }
}

if (warnings.length > 0) {
  console.warn("Setup check warnings:");
  for (const warning of warnings) {
    console.warn(`- ${warning}`);
  }
}

if (failures.length > 0) {
  console.error(`Setup check failed with ${failures.length} issue(s):`);
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exitCode = 1;
} else {
  const dbSuffix = shouldCheckDb ? " and database connectivity is valid" : "";
  console.log(`Setup check passed: required environment values are configured${dbSuffix}.`);
}
