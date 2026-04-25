import express, { Request, Router } from "express";
import { env } from "../config/env.js";
import { AnalyticsRepository } from "../db/analyticsRepository.js";
import type { ChannelMessageCount } from "../db/analyticsRepository.js";
import { ConfigRepository } from "../db/configRepository.js";
import type { ChannelConfig } from "../db/configRepository.js";
import { OnboardingRepository } from "../db/onboardingRepository.js";
import type { OnboardingMessage } from "../db/onboardingRepository.js";
import { getPool } from "../db/pgPool.js";
import { SlackMetadataRepository } from "../db/slackMetadataRepository.js";
import { WorkerMetricsRepository } from "../db/workerMetricsRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { QuestionRepository } from "../db/questionRepository.js";
import { SlackApiService, SlackConnectedChannel } from "../services/slackApiService.js";
import { SetupSessionService } from "../services/setupSessionService.js";
import {
  getWorkspaceScopeStatus,
  THREADWATCH_REQUIRED_BOT_SCOPES
} from "../services/slackScopeService.js";
import { renderDashboardPage } from "../views/dashboard.js";
import type { DashboardModel } from "../views/dashboard.js";
import { renderSettingsPage } from "../views/settings.js";

const pool = getPool();
const analyticsRepository = new AnalyticsRepository(pool);
const configRepository = new ConfigRepository(pool);
const onboardingRepository = new OnboardingRepository(pool);
const metadataRepository = new SlackMetadataRepository(pool);
const workerMetricsRepository = new WorkerMetricsRepository(pool);
const workspaceRepository = new WorkspaceRepository(pool, env.encryptionKeyBase64);
const questionRepository = new QuestionRepository(pool);
const slackApiService = new SlackApiService(workspaceRepository, metadataRepository);
const setupSessionService = new SetupSessionService(env.encryptionKeyBase64);

const SETUP_WIZARD_DEFAULT_DELAYS = [0, 60, 1_440] as const;

export const dashboardRouter = Router();
dashboardRouter.use(express.urlencoded({ extended: false }));

dashboardRouter.post("/setup/workspace/:teamId", async (req, res, next) => {
  const { teamId } = req.params;
  if (!hasSetupAccess(req, teamId)) {
    return res.status(403).send("Setup access expired. Reinstall or reconnect to continue setup.");
  }

  try {
    const current = await configRepository.getWorkspaceConfig(teamId);
    await configRepository.upsertWorkspaceConfig({
      ...current,
      onboardingEnabled: req.body.onboardingEnabled === "on"
    });

    return redirectToSettings(res, teamId, "Workspace settings saved.");
  } catch (error) {
    next(error);
  }
});

dashboardRouter.post("/setup/channel/:teamId/:channelId", async (req, res, next) => {
  const { teamId, channelId } = req.params;
  if (!hasSetupAccess(req, teamId)) {
    return res.status(403).send("Setup access expired. Reinstall or reconnect to continue setup.");
  }

  try {
    const current = await configRepository.getChannelConfig(teamId, channelId);
    const nextCfg: ChannelConfig = {
      ...current,
      monitoringEnabled: req.body.monitoringEnabled === "on",
      slaMinutes: parsePositiveInt(req.body.slaMinutes, current.slaMinutes),
      escalationMinutes: parsePositiveInt(req.body.escalationMinutes, current.escalationMinutes),
      escalationUserId: normalizeNullableText(req.body.escalationUserId)
    };

    await configRepository.upsertChannelConfig(nextCfg);
    return redirectToSettings(res, teamId, `Saved ${channelId} channel settings.`);
  } catch (error) {
    next(error);
  }
});

dashboardRouter.post("/setup/onboarding/:teamId", async (req, res, next) => {
  const { teamId } = req.params;
  if (!hasSetupAccess(req, teamId)) {
    return res.status(403).send("Setup access expired. Reinstall or reconnect to continue setup.");
  }

  try {
    const existingMessages = (await onboardingRepository.listOnboardingMessages(teamId)).sort(
      (a, b) => a.stepOrder - b.stepOrder
    );

    const desiredMessages = [1, 2, 3].map((stepOrder, index) => {
      const existing =
        existingMessages.find((message) => message.stepOrder === stepOrder) ?? null;
      const content = normalizeText(req.body[`content${stepOrder}`]);
      return {
        existingId: existing?.id ?? null,
        stepOrder,
        delayMinutes: parseNonNegativeInt(
          req.body[`delayMinutes${stepOrder}`],
          existing?.delayMinutes ?? SETUP_WIZARD_DEFAULT_DELAYS[index]
        ),
        content,
        isActive: req.body[`isActive${stepOrder}`] === "on"
      };
    });

    for (const message of existingMessages) {
      const desired = desiredMessages.find((candidate) => candidate.existingId === message.id);
      if (!desired || desired.content === null) {
        await onboardingRepository.deleteOnboardingMessage(teamId, message.id);
      }
    }

    for (const desired of desiredMessages) {
      if (!desired.content) continue;

      if (desired.existingId) {
        await onboardingRepository.updateOnboardingMessage({
          id: desired.existingId,
          teamId,
          stepOrder: desired.stepOrder,
          delayMinutes: desired.delayMinutes,
          content: desired.content,
          isActive: desired.isActive
        });
        continue;
      }

      await onboardingRepository.createOnboardingMessage({
        teamId,
        stepOrder: desired.stepOrder,
        delayMinutes: desired.delayMinutes,
        content: desired.content,
        isActive: desired.isActive
      });
    }

    return redirectToSettings(res, teamId, "Onboarding sequence saved.");
  } catch (error) {
    next(error);
  }
});

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const model = await buildDashboardModel(req, res);
    return res.status(200).send(renderDashboardPage(model));
  } catch (error) {
    return next(error);
  }
});

dashboardRouter.get("/settings", async (req, res, next) => {
  try {
    const model = await buildDashboardModel(req, res);
    return res.status(200).send(renderSettingsPage(model));
  } catch (error) {
    return next(error);
  }
});

const queueMetadataRefresh = (input: {
  teamId: string;
  selectableChannels: SlackConnectedChannel[];
  unresolvedUserIds: string[];
  scopeStatus: ReturnType<typeof getWorkspaceScopeStatus>;
}): void => {
  const allowedChannelTypes: Array<"public_channel" | "private_channel"> = [];
  if (input.scopeStatus.installedScopes.includes("channels:read")) {
    allowedChannelTypes.push("public_channel");
  }
  if (input.scopeStatus.installedScopes.includes("groups:read")) {
    allowedChannelTypes.push("private_channel");
  }

  if (allowedChannelTypes.length > 0) {
    void slackApiService.listConnectedChannels(input.teamId, allowedChannelTypes).catch((error) => {
      const message = error instanceof Error ? error.message : "unknown";
      console.warn("[dashboard] connected_channels_refresh_failed", {
        teamId: input.teamId,
        message
      });
    });

    if (input.selectableChannels.length > 0) {
      void slackApiService
        .resolveChannelNames(
          input.teamId,
          input.selectableChannels.map((channel) => channel.channelId)
        )
        .catch((error) => {
          const message = error instanceof Error ? error.message : "unknown";
          console.warn("[dashboard] channel_name_refresh_failed", {
            teamId: input.teamId,
            message
          });
        });
    }
  }

  if (input.scopeStatus.hasUserMetadataScopes && input.unresolvedUserIds.length > 0) {
    void slackApiService.resolveUserIdentities(input.teamId, input.unresolvedUserIds).catch((error) => {
      const message = error instanceof Error ? error.message : "unknown";
      console.warn("[dashboard] user_identity_refresh_failed", {
        teamId: input.teamId,
        message
      });
    });
  }
};

const mergeSelectableChannels = (
  cachedChannels: SlackConnectedChannel[],
  channelCounts: ChannelMessageCount[],
  knownChannelIds: string[]
): SlackConnectedChannel[] => {
  const merged = new Map<string, SlackConnectedChannel>();
  for (const channel of cachedChannels) {
    merged.set(channel.channelId, channel);
  }

  for (const channel of channelCounts) {
    if (!merged.has(channel.channelId)) {
      merged.set(channel.channelId, {
        channelId: channel.channelId,
        channelName: channel.channelId
      });
    }
  }

  for (const channelId of knownChannelIds) {
    if (!merged.has(channelId)) {
      merged.set(channelId, {
        channelId,
        channelName: channelId
      });
    }
  }

  return Array.from(merged.values()).sort((a, b) => a.channelName.localeCompare(b.channelName));
};

const resolveSelectedChannel = (
  selectableChannels: SlackConnectedChannel[],
  channelQuery: string
): SlackConnectedChannel | null => {
  if (!channelQuery) {
    return null;
  }

  return selectableChannels.find((channel) => channel.channelId === channelQuery) ?? null;
};

const parseCookieHeader = (value: string | undefined): Record<string, string> => {
  if (!value) {
    return {};
  }

  const pairs = value
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);

  const cookies: Record<string, string> = {};
  for (const pair of pairs) {
    const [name, ...rest] = pair.split("=");
    if (!name || rest.length === 0) {
      continue;
    }
    cookies[name] = decodeURIComponent(rest.join("="));
  }
  return cookies;
};

const hasSetupAccess = (req: Request, teamId: string): boolean => {
  const cookies = parseCookieHeader(req.header("cookie"));
  const session = setupSessionService.verifyCookieValue(cookies[setupSessionService.cookieName]);
  return Boolean(session && session.teamId === teamId);
};

const buildDashboardModel = async (req: Request, res: express.Response): Promise<DashboardModel> => {
  const workspaces = await workspaceRepository.listWorkspaces();
  const notice = typeof req.query.notice === "string" ? req.query.notice : null;

  if (workspaces.length === 0) {
    return {
      requestId: res.locals.requestId,
      availableWorkspaces: [],
      selectedWorkspace: null,
      invalidWorkspaceId: null,
      days: 30,
      selectedChannelId: "",
      selectedChannelName: "All monitored channels",
      messagesInViewCount: 0,
      workspaceMessageCount: 0,
      summary: null,
      topAskers: [],
      topResponders: [],
      userIdentities: {},
      selectableChannels: [],
      channelConfigs: [],
      setupAccess: false,
      onboardingEnabled: true,
      onboardingMessages: [],
      scopeStatus: null,
      installRequestedScopes: Array.from(THREADWATCH_REQUIRED_BOT_SCOPES),
      notice,
      warning: null,
      lastWorkerSuccessAt: null,
      recentQuestions: [],
      openQuestions: []
    };
  }

  const teamIdQuery = typeof req.query.teamId === "string" ? req.query.teamId : "";
  const invalidWorkspaceId =
    teamIdQuery && !workspaces.some((workspace) => workspace.teamId === teamIdQuery)
      ? teamIdQuery
      : null;
  const selectedWorkspace =
    invalidWorkspaceId === null
      ? workspaces.find((workspace) => workspace.teamId === teamIdQuery) ?? workspaces[0]
      : null;

  if (!selectedWorkspace) {
    return {
      requestId: res.locals.requestId,
      availableWorkspaces: workspaces,
      selectedWorkspace: null,
      invalidWorkspaceId,
      days: 30,
      selectedChannelId: "",
      selectedChannelName: "All monitored channels",
      messagesInViewCount: 0,
      workspaceMessageCount: 0,
      summary: null,
      topAskers: [],
      topResponders: [],
      userIdentities: {},
      selectableChannels: [],
      channelConfigs: [],
      setupAccess: false,
      onboardingEnabled: true,
      onboardingMessages: [],
      scopeStatus: null,
      installRequestedScopes: Array.from(THREADWATCH_REQUIRED_BOT_SCOPES),
      notice,
      warning: "The requested workspace could not be found. Pick a valid workspace to continue.",
      lastWorkerSuccessAt: (await workerMetricsRepository.getMetrics()).lastSuccessAt,
      recentQuestions: [],
      openQuestions: []
    };
  }

  const daysParam = typeof req.query.days === "string" ? Number(req.query.days) : 30;
  const days = Number.isInteger(daysParam) && daysParam > 0 && daysParam <= 365 ? daysParam : 30;
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const channelQuery = typeof req.query.channelId === "string" ? req.query.channelId : "";

  const summary = await analyticsRepository.getSummaryMetrics(selectedWorkspace.teamId, sinceIso);
  const workspaceMessageCount = await analyticsRepository.getWorkspaceMessageCount(
    selectedWorkspace.teamId,
    sinceIso
  );
  const channelCounts = await analyticsRepository.listChannelMessageCounts(
    selectedWorkspace.teamId,
    sinceIso,
    100
  );

  const cachedChannels = await metadataRepository.listChannels(selectedWorkspace.teamId);
  const selectableChannels = mergeSelectableChannels(
    cachedChannels,
    channelCounts,
    (await analyticsRepository.listKnownChannels(selectedWorkspace.teamId)).map(
      (channel) => channel.channelId
    )
  );
  const selectedChannel = resolveSelectedChannel(selectableChannels, channelQuery);
  const messagesInViewCount = selectedChannel
    ? await analyticsRepository.getChannelMessageCount(
        selectedWorkspace.teamId,
        selectedChannel.channelId,
        sinceIso
      )
    : workspaceMessageCount;

  const topAskers = await analyticsRepository.getTopAskers(selectedWorkspace.teamId, sinceIso, 10);
  const topResponders = await analyticsRepository.getTopResponders(
    selectedWorkspace.teamId,
    sinceIso,
    10
  );
  const userIds = Array.from(
    new Set([...topAskers.map((row) => row.userId), ...topResponders.map((row) => row.userId)])
  );
  const userIdentities = await metadataRepository.getUserIdentities(selectedWorkspace.teamId, userIds);

  const scopeStatus = getWorkspaceScopeStatus(
    selectedWorkspace.scope,
    Array.from(THREADWATCH_REQUIRED_BOT_SCOPES)
  );
  const warning =
    scopeStatus.missingScopes.length > 0
      ? `This workspace is missing recommended Slack scopes: ${scopeStatus.missingScopes.join(
          ", "
        )}. Reinstall to unlock the full dashboard and setup experience.`
      : null;

  const workspaceConfig = await configRepository.getWorkspaceConfig(selectedWorkspace.teamId);
  const onboardingMessages = await onboardingRepository.listOnboardingMessages(selectedWorkspace.teamId);
  const channelConfigs = await Promise.all(
    selectableChannels.map((channel) =>
      configRepository.getChannelConfig(selectedWorkspace.teamId, channel.channelId)
    )
  );
  const setupAccess = hasSetupAccess(req, selectedWorkspace.teamId);
  const workerMetrics = await workerMetricsRepository.getMetrics();
  const recentQuestions = await questionRepository.listRecentQuestions(selectedWorkspace.teamId, 5);
  const openQuestionsList = await questionRepository.listOpenQuestions(selectedWorkspace.teamId, 5);

  queueMetadataRefresh({
    teamId: selectedWorkspace.teamId,
    selectableChannels,
    unresolvedUserIds: userIds.filter((userId) => !userIdentities[userId]),
    scopeStatus
  });

  return {
    requestId: res.locals.requestId,
    availableWorkspaces: workspaces,
    selectedWorkspace,
    invalidWorkspaceId: null,
    days,
    selectedChannelId: selectedChannel?.channelId ?? "",
    selectedChannelName: selectedChannel?.channelName ?? "All monitored channels",
    messagesInViewCount,
    workspaceMessageCount,
    summary,
    topAskers,
    topResponders,
    userIdentities,
    selectableChannels,
    channelConfigs,
    setupAccess,
    onboardingEnabled: workspaceConfig.onboardingEnabled,
    onboardingMessages,
    scopeStatus,
    installRequestedScopes: Array.from(THREADWATCH_REQUIRED_BOT_SCOPES),
    notice,
    warning,
    lastWorkerSuccessAt: workerMetrics.lastSuccessAt,
    recentQuestions,
    openQuestions: openQuestionsList
  };
};

const redirectToSettings = (res: express.Response, teamId: string, notice: string) => {
  const params = new URLSearchParams({
    teamId,
    notice
  });
  return res.redirect(`/dashboard/settings?${params.toString()}`);
};

const parsePositiveInt = (value: unknown, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseNonNegativeInt = (value: unknown, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const normalizeText = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeNullableText = (value: unknown): string | null => normalizeText(value);
