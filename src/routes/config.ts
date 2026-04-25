import express, { Router } from "express";
import { env } from "../config/env.js";
import { ConfigRepository } from "../db/configRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { getPool } from "../db/pgPool.js";
import { createRequireAdminMiddleware } from "../middleware/adminAuth.js";

const pool = getPool();
const configRepository = new ConfigRepository(pool);
const workspaceRepository = new WorkspaceRepository(
  pool,
  env.encryptionKeyBase64
);
const requireAdmin = createRequireAdminMiddleware(configRepository, workspaceRepository);

export const configRouter = Router();
configRouter.use(express.json());
configRouter.use("/channel/:teamId/:channelId", requireAdmin);
configRouter.use("/workspace/:teamId", requireAdmin);

configRouter.get("/channel/:teamId/:channelId", async (req, res, next) => {
  const { teamId, channelId } = req.params;
  try {
    const config = await configRepository.getChannelConfig(teamId, channelId);
    res.status(200).json(config);
  } catch (error) {
    next(error);
  }
});

configRouter.put("/channel/:teamId/:channelId", async (req, res, next) => {
  const { teamId, channelId } = req.params;
  try {
    const current = await configRepository.getChannelConfig(teamId, channelId);
    const body = req.body as Partial<{
      monitoringEnabled: boolean;
      slaMinutes: number;
      escalationMinutes: number;
      escalationUserId: string | null;
    }>;

    const nextConfig = {
      ...current,
      monitoringEnabled:
        typeof body.monitoringEnabled === "boolean"
          ? body.monitoringEnabled
          : current.monitoringEnabled,
      slaMinutes:
        typeof body.slaMinutes === "number" && body.slaMinutes > 0
          ? body.slaMinutes
          : current.slaMinutes,
      escalationMinutes:
        typeof body.escalationMinutes === "number" && body.escalationMinutes > 0
          ? body.escalationMinutes
          : current.escalationMinutes,
      escalationUserId:
        body.escalationUserId === null || typeof body.escalationUserId === "string"
          ? body.escalationUserId
          : current.escalationUserId
    };

    await configRepository.upsertChannelConfig(nextConfig);
    console.log("[audit] channel_config_updated", {
      teamId,
      channelId,
      adminUserId: res.locals.adminUserId
    });
    res.status(200).json(nextConfig);
  } catch (error) {
    next(error);
  }
});

configRouter.get("/workspace/:teamId", async (req, res, next) => {
  const { teamId } = req.params;
  try {
    const config = await configRepository.getWorkspaceConfig(teamId);
    res.status(200).json(config);
  } catch (error) {
    next(error);
  }
});

configRouter.put("/workspace/:teamId", async (req, res, next) => {
  const { teamId } = req.params;
  let current;
  try {
    current = await configRepository.getWorkspaceConfig(teamId);
  } catch (error) {
    next(error);
    return;
  }
  const body = req.body as Partial<{
    onboardingEnabled: boolean;
    adminUserId: string | null;
  }>;

  const nextWorkspaceConfig = {
    ...current,
    onboardingEnabled:
      typeof body.onboardingEnabled === "boolean"
        ? body.onboardingEnabled
        : current.onboardingEnabled,
    adminUserId:
      body.adminUserId === null || typeof body.adminUserId === "string"
        ? body.adminUserId
        : current.adminUserId
  };

  try {
    await configRepository.upsertWorkspaceConfig(nextWorkspaceConfig);
    console.log("[audit] workspace_config_updated", {
      teamId,
      adminUserId: res.locals.adminUserId
    });
    return res.status(200).json(nextWorkspaceConfig);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return res.status(400).json({ error: `Failed to update workspace config: ${message}` });
  }
});
