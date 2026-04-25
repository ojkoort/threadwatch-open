import crypto from "node:crypto";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const sign = (secret: string, body: string): { timestamp: string; signature: string } => {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sigBase = `v0:${timestamp}:${body}`;
  const signature = `v0=${crypto.createHmac("sha256", secret).update(sigBase).digest("hex")}`;
  return { timestamp, signature };
};

test(
  "signed slack event flow persists expected DB side effects",
  { skip: !process.env.DATABASE_URL },
  async () => {
    const databaseUrl = process.env.DATABASE_URL as string;
    const signingSecret = "integration-signing-secret";
    const adminApiKey = "integration-admin-key";
    const cronSecret = "integration-cron-secret";
    const encryptionKeyBase64 = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

    process.env.NODE_ENV = "test";
    process.env.PORT = "3999";
    process.env.BASE_URL = "http://localhost:3999";
    process.env.SLACK_CLIENT_ID = "x";
    process.env.SLACK_CLIENT_SECRET = "x";
    process.env.SLACK_SIGNING_SECRET = signingSecret;
    process.env.SLACK_REDIRECT_URI = "http://localhost:3999/slack/oauth/callback";
    process.env.SLACK_BOT_SCOPES =
      "channels:read,channels:history,chat:write,groups:read,im:write,reactions:read,users:read,users:read.email";
    process.env.SLACK_USER_SCOPES = "";
    process.env.ENCRYPTION_KEY_BASE64 = encryptionKeyBase64;
    process.env.DATABASE_URL = databaseUrl;
    process.env.DATABASE_SSL = process.env.DATABASE_SSL ?? "0";
    process.env.ADMIN_API_KEY = adminApiKey;
    process.env.CRON_SECRET = cronSecret;
    process.env.ONBOARDING_FAILURE_ALERT_THRESHOLD = "5";
    process.env.WORKER_READY_WINDOW_MINUTES = "15";

    const { getPool, closePool } = await import("../db/pgPool.js");
    const { applyMigrations } = await import("../db/migrator.js");
    const { WorkspaceRepository } = await import("../db/workspaceRepository.js");
    const { ConfigRepository } = await import("../db/configRepository.js");
    const { AnalyticsRepository } = await import("../db/analyticsRepository.js");
    const { OnboardingRepository } = await import("../db/onboardingRepository.js");
    const { handleSlackEventsRaw } = await import("./slack.js");

    const migrationsDir = path.resolve(process.cwd(), "migrations");
    const pool = getPool();

    try {
      await applyMigrations(pool, migrationsDir);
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

      const workspaceRepository = new WorkspaceRepository(pool, encryptionKeyBase64);
      await workspaceRepository.upsertWorkspace({
        teamId: "T1",
        teamName: "Workspace One",
        enterpriseId: null,
        enterpriseName: null,
        botUserId: "B1",
        scope:
          "channels:read,channels:history,chat:write,groups:read,im:write,reactions:read,users:read,users:read.email",
        botAccessToken: "xoxb-test-token",
        installedByUserId: "U_ADMIN",
        appId: "A1",
        authedUserId: "U_ADMIN",
        rawInstallationJson: JSON.stringify({ seeded: true })
      });

      const configRepository = new ConfigRepository(pool);
      const analyticsRepository = new AnalyticsRepository(pool);
      const onboardingRepository = new OnboardingRepository(pool);
      await configRepository.upsertWorkspaceConfig({
        teamId: "T1",
        onboardingEnabled: true,
        adminUserId: "U_ADMIN"
      });
      await onboardingRepository.createOnboardingMessage({
        teamId: "T1",
        stepOrder: 1,
        delayMinutes: 0,
        content: "Welcome!"
      });
      await onboardingRepository.createOnboardingMessage({
        teamId: "T1",
        stepOrder: 2,
        delayMinutes: 60,
        content: "Read handbook."
      });

      const invalidSigRes = await handleSlackEventsRaw({
        requestId: "REQ-INVALID",
        timestamp: String(Math.floor(Date.now() / 1000)),
        signature: "v0=invalid",
        rawBody: JSON.stringify({ type: "url_verification", challenge: "x" })
      });
      assert.equal(invalidSigRes.status, 401);

      const urlVerificationBody = JSON.stringify({
        type: "url_verification",
        challenge: "abc123"
      });
      const uvSig = sign(signingSecret, urlVerificationBody);
      const uvRes = await handleSlackEventsRaw({
        requestId: "REQ-UV",
        timestamp: uvSig.timestamp,
        signature: uvSig.signature,
        rawBody: urlVerificationBody
      });
      assert.equal(uvRes.status, 200);
      if (uvRes.format !== "text") {
        throw new Error("Expected text response for URL verification");
      }
      assert.equal(uvRes.body, "abc123");

      const questionPayload = {
        team_id: "T1",
        type: "event_callback",
        event_id: "EVT-QUESTION-1",
        event: {
          type: "message",
          channel: "C1",
          channel_type: "channel",
          user: "U_ASKER",
          text: "How do we deploy this?",
          ts: "1710000000.001"
        }
      };
      const questionBody = JSON.stringify(questionPayload);
      const questionSig = sign(signingSecret, questionBody);
      const qRes = await handleSlackEventsRaw({
        requestId: "REQ-Q1",
        timestamp: questionSig.timestamp,
        signature: questionSig.signature,
        rawBody: questionBody
      });
      assert.equal(qRes.status, 200);
      if (qRes.format !== "json") {
        throw new Error("Expected json response for question callback");
      }
      assert.equal(qRes.body.ok, true);

      const dupSig = sign(signingSecret, questionBody);
      const dupRes = await handleSlackEventsRaw({
        requestId: "REQ-Q1-DUP",
        timestamp: dupSig.timestamp,
        signature: dupSig.signature,
        rawBody: questionBody
      });
      assert.equal(dupRes.status, 200);
      if (dupRes.format !== "json") {
        throw new Error("Expected json response for duplicate callback");
      }
      assert.equal(dupRes.body.duplicate, true);

      const replyPayload = {
        team_id: "T1",
        type: "event_callback",
        event_id: "EVT-REPLY-1",
        event: {
          type: "message",
          channel: "C1",
          channel_type: "channel",
          user: "U_HELPER",
          text: "Use npm run worker.",
          ts: "1710000000.002",
          thread_ts: "1710000000.001"
        }
      };
      const replyBody = JSON.stringify(replyPayload);
      const replySig = sign(signingSecret, replyBody);
      const replyRes = await handleSlackEventsRaw({
        requestId: "REQ-R1",
        timestamp: replySig.timestamp,
        signature: replySig.signature,
        rawBody: replyBody
      });
      assert.equal(replyRes.status, 200);

      const questionPayload2 = {
        team_id: "T1",
        type: "event_callback",
        event_id: "EVT-QUESTION-2",
        event: {
          type: "message",
          channel: "C1",
          channel_type: "channel",
          user: "U_ASKER_2",
          text: "Can someone review this?",
          ts: "1710000000.010"
        }
      };
      const questionBody2 = JSON.stringify(questionPayload2);
      const questionSig2 = sign(signingSecret, questionBody2);
      const qRes2 = await handleSlackEventsRaw({
        requestId: "REQ-Q2",
        timestamp: questionSig2.timestamp,
        signature: questionSig2.signature,
        rawBody: questionBody2
      });
      assert.equal(qRes2.status, 200);

      const reactionPayload = {
        team_id: "T1",
        type: "event_callback",
        event_id: "EVT-REACTION-1",
        event: {
          type: "reaction_added",
          user: "U_HELPER_2",
          reaction: "white_check_mark",
          item: {
            type: "message",
            channel: "C1",
            ts: "1710000000.010"
          },
          event_ts: "1710000000.011"
        }
      };
      const reactionBody = JSON.stringify(reactionPayload);
      const reactionSig = sign(signingSecret, reactionBody);
      const reactionRes = await handleSlackEventsRaw({
        requestId: "REQ-REACT-1",
        timestamp: reactionSig.timestamp,
        signature: reactionSig.signature,
        rawBody: reactionBody
      });
      assert.equal(reactionRes.status, 200);

      const joinPayload = {
        team_id: "T1",
        type: "event_callback",
        event_id: "EVT-JOIN-1",
        event: {
          type: "team_join",
          user: {
            id: "U_NEW",
            deleted: false
          }
        }
      };
      const joinBody = JSON.stringify(joinPayload);
      const joinSig = sign(signingSecret, joinBody);
      const joinRes = await handleSlackEventsRaw({
        requestId: "REQ-J1",
        timestamp: joinSig.timestamp,
        signature: joinSig.signature,
        rawBody: joinBody
      });
      assert.equal(joinRes.status, 200);

      const questionRes = await pool.query(
        `
        SELECT status, first_reply_at, answered_at
        FROM questions
        WHERE team_id = 'T1' AND channel_id = 'C1' AND message_ts = '1710000000.001'
        LIMIT 1
      `
      );
      const replyCountRes = await pool.query(
        "SELECT COUNT(*)::int AS count FROM replies WHERE team_id = 'T1' AND channel_id = 'C1'"
      );
      const reactedQuestionRes = await pool.query(
        `
        SELECT status, first_reply_at, answered_at
        FROM questions
        WHERE team_id = 'T1' AND channel_id = 'C1' AND message_ts = '1710000000.010'
        LIMIT 1
      `
      );
      const deliveryCountRes = await pool.query(
        `
        SELECT COUNT(*)::int AS count
        FROM onboarding_deliveries
        WHERE team_id = 'T1' AND user_id = 'U_NEW'
      `
      );

      const question = questionRes.rows[0];
      const reactedQuestion = reactedQuestionRes.rows[0];
      assert.equal(question.status, "answered");
      assert.ok(question.first_reply_at);
      assert.ok(question.answered_at);
      assert.equal(reactedQuestion.status, "answered");
      assert.ok(reactedQuestion.first_reply_at);
      assert.ok(reactedQuestion.answered_at);
      assert.equal(Number(replyCountRes.rows[0]?.count ?? 0), 2);
      assert.equal(Number(deliveryCountRes.rows[0]?.count ?? 0), 2);

      const sinceIso = "1970-01-01T00:00:00.000Z";
      const workspaceMessages = await analyticsRepository.getWorkspaceMessageCount("T1", sinceIso);
      const channelMessages = await analyticsRepository.getChannelMessageCount("T1", "C1", sinceIso);
      const channels = await analyticsRepository.listChannelMessageCounts("T1", sinceIso);

      assert.equal(workspaceMessages, 3);
      assert.equal(channelMessages, 3);
      assert.equal(channels.length, 1);
      assert.equal(channels[0]?.channelId, "C1");
      assert.equal(channels[0]?.messageCount, 3);
    } finally {
      await closePool();
    }
  }
);

