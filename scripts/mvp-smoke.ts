import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

process.env.NODE_ENV = "test";
process.env.PORT = "3000";
process.env.BASE_URL = "http://localhost:3000";
process.env.SLACK_CLIENT_ID = "smoke-client-id";
process.env.SLACK_CLIENT_SECRET = "smoke-client-secret";
process.env.SLACK_SIGNING_SECRET = "smoke-signing-secret";
process.env.SLACK_REDIRECT_URI = "http://localhost:3000/slack/oauth/callback";
process.env.ENCRYPTION_KEY_BASE64 = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
process.env.ADMIN_API_KEY = "smoke-admin-key";
process.env.SQLITE_DB_PATH = "./data/smoke-mvp.db";
process.env.ONBOARDING_FAILURE_ALERT_THRESHOLD = "5";
process.env.WORKER_READY_WINDOW_MINUTES = "15";

const dbPath = path.resolve(process.cwd(), process.env.SQLITE_DB_PATH);
if (fs.existsSync(dbPath)) {
  fs.rmSync(dbPath, { force: true });
}

const { createApp } = await import("../src/app.ts");
const { WorkspaceRepository } = await import("../src/db/workspaceRepository.ts");
const { SchedulerWorkerService } = await import("../src/services/schedulerWorkerService.ts");

const workspaceRepo = new WorkspaceRepository(dbPath, process.env.ENCRYPTION_KEY_BASE64);
workspaceRepo.upsertWorkspace({
  teamId: "T_SMOKE",
  teamName: "Smoke Team",
  enterpriseId: null,
  enterpriseName: null,
  botUserId: "B_SMOKE",
  scope: "chat:write,im:write",
  botAccessToken: "xoxb-smoke-token",
  installedByUserId: "U_ADMIN",
  appId: "A_SMOKE",
  authedUserId: "U_ADMIN",
  rawInstallationJson: JSON.stringify({ smoke: true })
});

const app = createApp();
const server = await new Promise<import("node:http").Server>((resolve, reject) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
  s.on("error", reject);
});

const addr = server.address();
const port = typeof addr === "object" && addr ? addr.port : 0;
const baseUrl = `http://127.0.0.1:${port}`;

const expect = (condition: unknown, message: string): void => {
  if (!condition) throw new Error(message);
};

const adminHeaders = {
  "content-type": "application/json",
  "x-admin-api-key": process.env.ADMIN_API_KEY,
  "x-admin-user-id": "U_ADMIN"
};

const postSlackEvent = async (payload: Record<string, unknown>): Promise<Response> => {
  const rawBody = JSON.stringify(payload);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = `v0=${crypto
    .createHmac("sha256", process.env.SLACK_SIGNING_SECRET ?? "")
    .update(`v0:${ts}:${rawBody}`)
    .digest("hex")}`;

  return fetch(`${baseUrl}/slack/events`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": ts,
      "x-slack-signature": sig
    },
    body: rawBody
  });
};

try {
  const healthRes = await fetch(`${baseUrl}/health`);
  expect(healthRes.status === 200, `health failed: ${healthRes.status}`);

  const unauthorizedRes = await fetch(`${baseUrl}/api/config/workspace/T_SMOKE`);
  expect(
    unauthorizedRes.status === 401,
    `expected 401 without auth, got ${unauthorizedRes.status}`
  );

  const workspaceRes = await fetch(`${baseUrl}/api/config/workspace/T_SMOKE`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify({ onboardingEnabled: true, adminUserId: "U_ADMIN" })
  });
  expect(workspaceRes.status === 200, `workspace config update failed: ${workspaceRes.status}`);

  const channelRes = await fetch(`${baseUrl}/api/config/channel/T_SMOKE/C_SUPPORT`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify({
      monitoringEnabled: true,
      slaMinutes: 60,
      escalationMinutes: 120,
      escalationUserId: "U_ESCALATION"
    })
  });
  expect(channelRes.status === 200, `channel config update failed: ${channelRes.status}`);

  const onboardingRes = await fetch(`${baseUrl}/api/onboarding/T_SMOKE/messages`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({
      stepOrder: 1,
      delayMinutes: 10,
      content: "Welcome to the team!",
      isActive: true
    })
  });
  expect(
    onboardingRes.status === 201,
    `create onboarding message failed: ${onboardingRes.status}`
  );

  const questionEvent = {
    type: "event_callback",
    event_id: "SMOKE-EVT-QUESTION-1",
    team_id: "T_SMOKE",
    event: {
      type: "message",
      channel: "C_SUPPORT",
      channel_type: "channel",
      user: "U_ASKER",
      text: "How do I deploy this?",
      ts: "1711970000.000100"
    }
  };

  const questionRes = await postSlackEvent(questionEvent);
  expect(questionRes.status === 200, `question event failed: ${questionRes.status}`);

  const duplicateRes = await postSlackEvent(questionEvent);
  expect(duplicateRes.status === 200, `duplicate event failed: ${duplicateRes.status}`);
  const duplicateBody = (await duplicateRes.json()) as { duplicate?: boolean };
  expect(duplicateBody.duplicate === true, "expected duplicate event to be ignored");

  const replyRes = await postSlackEvent({
    type: "event_callback",
    event_id: "SMOKE-EVT-REPLY-1",
    team_id: "T_SMOKE",
    event: {
      type: "message",
      channel: "C_SUPPORT",
      user: "U_HELPER",
      thread_ts: "1711970000.000100",
      ts: "1711970000.000200",
      text: "Use npm run build and deploy."
    }
  });
  expect(replyRes.status === 200, `reply event failed: ${replyRes.status}`);

  const joinRes = await postSlackEvent({
    type: "event_callback",
    event_id: "SMOKE-EVT-JOIN-1",
    team_id: "T_SMOKE",
    event: {
      type: "team_join",
      user: { id: "U_NEW_MEMBER", deleted: false }
    }
  });
  expect(joinRes.status === 200, `team_join event failed: ${joinRes.status}`);

  const worker = new SchedulerWorkerService();
  await worker.runCycle();

  const metricsRes = await fetch(`${baseUrl}/api/worker/metrics`);
  expect(metricsRes.status === 200, `worker metrics failed: ${metricsRes.status}`);
  const metrics = (await metricsRes.json()) as { lastSuccessAt: string | null };
  expect(Boolean(metrics.lastSuccessAt), "expected worker lastSuccessAt to be populated");

  const readyRes = await fetch(`${baseUrl}/api/worker/ready`);
  expect(readyRes.status === 200, `worker ready should be 200, got ${readyRes.status}`);

  const failedDeliveryRes = await fetch(`${baseUrl}/api/onboarding/T_SMOKE/deliveries/failed`, {
    headers: {
      "x-admin-api-key": process.env.ADMIN_API_KEY ?? "",
      "x-admin-user-id": "U_ADMIN"
    }
  });
  expect(
    failedDeliveryRes.status === 200,
    `failed deliveries endpoint failed: ${failedDeliveryRes.status}`
  );

  const db = new Database(dbPath, { readonly: true });
  const question = db
    .prepare("SELECT status, first_reply_at FROM questions WHERE team_id = ? AND thread_ts = ? LIMIT 1")
    .get("T_SMOKE", "1711970000.000100") as
    | { status: string; first_reply_at: string | null }
    | undefined;

  expect(question?.status === "answered", "expected question status to be answered");
  expect(Boolean(question?.first_reply_at), "expected first_reply_at to be set");

  const replyCount = (db
    .prepare("SELECT COUNT(*) AS count FROM replies WHERE team_id = ? AND thread_ts = ?")
    .get("T_SMOKE", "1711970000.000100") as { count: number }).count;
  expect(replyCount === 1, `expected exactly one reply row, got ${replyCount}`);

  const dedupCount = (db
    .prepare("SELECT COUNT(*) AS count FROM processed_slack_events WHERE team_id = ?")
    .get("T_SMOKE") as { count: number }).count;
  expect(dedupCount === 3, `expected 3 processed events, got ${dedupCount}`);

  const scheduledDeliveries = (db
    .prepare("SELECT COUNT(*) AS count FROM onboarding_deliveries WHERE team_id = ?")
    .get("T_SMOKE") as { count: number }).count;
  expect(scheduledDeliveries >= 1, "expected onboarding deliveries to be scheduled");

  console.log("MVP smoke run passed", {
    baseUrl,
    questionStatus: question?.status,
    replyCount,
    dedupCount,
    scheduledDeliveries,
    workerLastSuccessAt: metrics.lastSuccessAt
  });
} finally {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}
