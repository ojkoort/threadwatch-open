import express, { Router } from "express";
import crypto from "node:crypto";
import { env } from "../config/env.js";
import { SlackEventRepository } from "../db/slackEventRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { getPool } from "../db/pgPool.js";
import { OauthStateService } from "../services/oauthStateService.js";
import { routeSlackEvent } from "../services/slackEventRouter.js";
import { SlackOAuthService } from "../services/slackOAuthService.js";
import {
  getWorkspaceScopeStatus,
  mergeSlackScopes,
  THREADWATCH_REQUIRED_BOT_SCOPES
} from "../services/slackScopeService.js";
import { verifySlackSignature } from "../services/slackSignatureService.js";
import { SetupSessionService } from "../services/setupSessionService.js";
import { renderInstallPage } from "../views/install.js";

const oauthStateService = new OauthStateService();
const oauthService = new SlackOAuthService(
  env.slackClientId,
  env.slackClientSecret,
  env.slackRedirectUri
);
const pool = getPool();
const workspaceRepository = new WorkspaceRepository(
  pool,
  env.encryptionKeyBase64
);
const slackEventRepository = new SlackEventRepository(pool);
const setupSessionService = new SetupSessionService(env.encryptionKeyBase64);
const requestedBotScopes = mergeSlackScopes(
  env.slackBotScopes,
  THREADWATCH_REQUIRED_BOT_SCOPES
);

export const slackRouter = Router();

type SlackEventHandlerInput = {
  requestId: string;
  timestamp: string;
  signature: string;
  rawBody: string;
};

type SlackEventHandlerResult =
  | { status: number; body: string; format: "text" }
  | { status: number; body: Record<string, unknown>; format: "json" };

export const handleSlackEventsRaw = async (
  input: SlackEventHandlerInput
): Promise<SlackEventHandlerResult> => {
  const { requestId, timestamp, signature, rawBody } = input;
  const isValidSignature = verifySlackSignature(
    env.slackSigningSecret,
    timestamp,
    signature,
    rawBody
  );
  if (!isValidSignature) {
    console.warn("[slack.events] invalid_signature", { requestId, timestamp });
    return { status: 401, format: "json", body: { error: "Invalid signature" } };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    console.warn("[slack.events] invalid_json", { requestId });
    return { status: 400, format: "json", body: { error: "Invalid JSON payload" } };
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "type" in payload &&
    payload.type === "url_verification" &&
    "challenge" in payload &&
    typeof payload.challenge === "string"
  ) {
    return { status: 200, format: "text", body: payload.challenge };
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "type" in payload &&
    payload.type === "event_callback"
  ) {
    const eventId =
      "event_id" in payload && typeof payload.event_id === "string"
        ? payload.event_id
        : "";
    const teamId =
      "team_id" in payload && typeof payload.team_id === "string"
        ? payload.team_id
        : null;
    const eventType =
      "event" in payload &&
      payload.event &&
      typeof payload.event === "object" &&
      "type" in payload.event &&
      typeof payload.event.type === "string"
        ? payload.event.type
        : null;

    if (eventId) {
      const registered = await slackEventRepository.registerEvent(eventId, teamId, eventType);
      if (registered.duplicate) {
        console.log("[slack.events] duplicate_event_ignored", { requestId, eventId, teamId });
        return { status: 200, format: "json", body: { ok: true, duplicate: true } };
      }
    }

    console.log("[slack.events] inbound_event", {
      requestId,
      eventId: eventId || undefined,
      eventType:
        "event" in payload &&
        payload.event &&
        typeof payload.event === "object" &&
        "type" in payload.event
          ? payload.event.type
          : undefined
    });
    await routeSlackEvent(payload as Record<string, unknown>);
    return { status: 200, format: "json", body: { ok: true } };
  }

  console.log("[slack.events] ignored_payload", { requestId });
  return { status: 200, format: "json", body: { ok: true } };
};

slackRouter.post(
  "/events",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const requestId = crypto.randomUUID();
    const timestamp = req.header("x-slack-request-timestamp") ?? "";
    const signature = req.header("x-slack-signature") ?? "";

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: "Invalid request body" });
    }
    const rawBody = req.body.toString("utf8");

    const result = await handleSlackEventsRaw({ requestId, timestamp, signature, rawBody });
    if (result.format === "text") {
      return res.status(result.status).send(result.body);
    }
    return res.status(result.status).json(result.body);
  }
);

slackRouter.get("/install", (_req, res) => {
  const configuredScopeStatus = getWorkspaceScopeStatus(
    env.slackBotScopes.join(","),
    Array.from(THREADWATCH_REQUIRED_BOT_SCOPES)
  );

  return res.status(200).send(
    renderInstallPage({
      title: "Install ThreadWatch with a clear next step.",
      eyebrow: "Slack Install",
      body:
        configuredScopeStatus.missingScopes.length > 0
          ? `ThreadWatch will request the product's recommended scopes even though the current server config is missing: ${configuredScopeStatus.missingScopes.join(
              ", "
            )}.`
          : "ThreadWatch will request the permissions it needs for question detection, direct-message onboarding, and readable dashboard context.",
      primaryLabel: "Continue to Slack",
      primaryHref: "/slack/install/authorize",
      secondaryLabel: "Back to Landing",
      secondaryHref: "/",
      bullets: requestedBotScopes.map((scope) => `Scope requested: ${scope}`)
    })
  );
});

slackRouter.get("/install/authorize", (_req, res) => {
  const state = oauthStateService.createState();
  const installUrl = oauthService.buildInstallUrl(
    state,
    requestedBotScopes,
    env.slackUserScopes
  );
  return res.redirect(installUrl);
});

slackRouter.get("/oauth/callback", async (req, res) => {
  const requestId = crypto.randomUUID();
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const slackError =
    typeof req.query.error === "string" ? req.query.error : undefined;

  if (slackError) {
    return res
      .status(400)
      .send(
        renderInstallPage({
          title: "Slack stopped the install before ThreadWatch could finish.",
          eyebrow: "Install Interrupted",
          body: `Slack returned "${slackError}". You can retry the install and continue setup after the workspace reconnects. Request: ${requestId}.`,
          primaryLabel: "Try Install Again",
          primaryHref: "/slack/install",
          secondaryLabel: "Back to Landing",
          secondaryHref: "/",
          tone: "warning"
        })
      );
  }

  if (!code || !state) {
    return res
      .status(400)
      .send(
        renderInstallPage({
          title: "ThreadWatch did not receive a complete OAuth callback.",
          eyebrow: "Install Interrupted",
          body: `The callback was missing an OAuth code or state token. Retry the install from the beginning. Request: ${requestId}.`,
          primaryLabel: "Restart Install",
          primaryHref: "/slack/install",
          secondaryLabel: "Back to Landing",
          secondaryHref: "/",
          tone: "warning"
        })
      );
  }

  if (!oauthStateService.validateAndConsume(state)) {
    return res
      .status(400)
      .send(
        renderInstallPage({
          title: "The setup handoff expired before ThreadWatch could finish.",
          eyebrow: "Install Interrupted",
          body: `OAuth state was invalid or expired, so the workspace was not connected. Start the install again to reopen setup. Request: ${requestId}.`,
          primaryLabel: "Restart Install",
          primaryHref: "/slack/install",
          secondaryLabel: "Back to Landing",
          secondaryHref: "/",
          tone: "warning"
        })
      );
  }

  try {
    const oauth = await oauthService.exchangeCode(code);
    if (!oauth.bot_user_id) {
      return res
        .status(500)
        .send(
          renderInstallPage({
            title: "Slack responded, but ThreadWatch is missing required install data.",
            eyebrow: "Install Failed",
            body: `Slack did not return a bot_user_id, so the workspace could not be registered. Request: ${requestId}.`,
            primaryLabel: "Retry Install",
            primaryHref: "/slack/install",
            secondaryLabel: "Back to Landing",
            secondaryHref: "/",
            tone: "warning"
          })
        );
    }

    await workspaceRepository.upsertWorkspace({
      teamId: oauth.team.id,
      teamName: oauth.team.name,
      enterpriseId: oauth.enterprise?.id ?? null,
      enterpriseName: oauth.enterprise?.name ?? null,
      botUserId: oauth.bot_user_id,
      scope: oauth.scope ?? null,
      botAccessToken: oauth.access_token,
      installedByUserId: oauth.authed_user?.id ?? null,
      appId: oauth.app_id ?? null,
      authedUserId: oauth.authed_user?.id ?? null,
      rawInstallationJson: JSON.stringify(oauth)
    });

    const grantedScopeStatus = getWorkspaceScopeStatus(
      oauth.scope ?? null,
      Array.from(THREADWATCH_REQUIRED_BOT_SCOPES)
    );
    const setupCookieValue = setupSessionService.createCookieValue(
      oauth.team.id,
      oauth.authed_user?.id ?? null
    );
    res.setHeader(
      "Set-Cookie",
      `${setupSessionService.cookieName}=${encodeURIComponent(
        setupCookieValue
      )}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`
    );

    return res
      .status(200)
      .send(
        renderInstallPage({
          title: `Workspace "${oauth.team.name}" is connected. Finish setup in the dashboard.`,
          eyebrow: "Install Complete",
          body:
            grantedScopeStatus.missingScopes.length > 0
              ? `ThreadWatch registered the workspace, but Slack granted a narrower scope set than the product expects. Setup can continue, but reconnecting is recommended to unlock full dashboard context.`
              : "ThreadWatch registered the workspace and opened a short-lived setup session so you can configure monitoring and onboarding without extra headers.",
          primaryLabel: "Open Setup Dashboard",
          primaryHref: `/dashboard?teamId=${encodeURIComponent(
            oauth.team.id
          )}&notice=${encodeURIComponent("Workspace connected. Finish setup below.")}`,
          secondaryLabel: "Back to Landing",
          secondaryHref: "/",
          bullets:
            grantedScopeStatus.missingScopes.length > 0
              ? grantedScopeStatus.missingScopes.map(
                  (scope) => `Reconnect recommended to add missing scope: ${scope}`
                )
              : [
                  "Review channel monitoring settings",
                  "Draft onboarding messages for new members",
                  "Validate that dashboard metrics match your expectations"
                ],
          tone: grantedScopeStatus.missingScopes.length > 0 ? "warning" : "success"
        })
      );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[slack.oauth_callback] request failed", { requestId, message });
    return res
      .status(500)
      .send(
        renderInstallPage({
          title: "ThreadWatch could not finish the install.",
          eyebrow: "Install Failed",
          body: `OAuth exchange or workspace registration failed: ${message}. Request: ${requestId}.`,
          primaryLabel: "Retry Install",
          primaryHref: "/slack/install",
          secondaryLabel: "Back to Landing",
          secondaryHref: "/",
          tone: "warning"
        })
      );
  }
});
