import dotenv from "dotenv";

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const parsePort = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return parsed;
};

const parseScopes = (value: string | undefined): string[] => {
  if (!value) return [];
  return value
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);
};

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive integer value: ${value}`);
  }
  return parsed;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parsePort(process.env.PORT, 3000),
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
  slackClientId: requireEnv("SLACK_CLIENT_ID"),
  slackClientSecret: requireEnv("SLACK_CLIENT_SECRET"),
  slackSigningSecret: requireEnv("SLACK_SIGNING_SECRET"),
  slackRedirectUri: requireEnv("SLACK_REDIRECT_URI"),
  slackBotScopes: parseScopes(process.env.SLACK_BOT_SCOPES),
  slackUserScopes: parseScopes(process.env.SLACK_USER_SCOPES),
  encryptionKeyBase64: requireEnv("ENCRYPTION_KEY_BASE64"),
  databaseUrl: requireEnv("DATABASE_URL"),
  databaseSsl: process.env.DATABASE_SSL === "1",
  adminApiKey: process.env.ADMIN_API_KEY ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  onboardingFailureAlertThreshold: parsePositiveInt(
    process.env.ONBOARDING_FAILURE_ALERT_THRESHOLD,
    5
  ),
  workerReadyWindowMinutes: parsePositiveInt(process.env.WORKER_READY_WINDOW_MINUTES, 15)
};
