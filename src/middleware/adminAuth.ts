import { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { ConfigRepository } from "../db/configRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";

export const createRequireAdminMiddleware = (
  configRepository: ConfigRepository,
  workspaceRepository: WorkspaceRepository
) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const teamIdParam = req.params.teamId;
    const teamId = Array.isArray(teamIdParam) ? teamIdParam[0] : teamIdParam;
    const apiKey = req.header("x-admin-api-key") ?? "";
    const adminUserId = req.header("x-admin-user-id") ?? "";

    if (!env.adminApiKey) {
      res.status(500).json({ error: "ADMIN_API_KEY is not configured on server." });
      return;
    }

    if (!apiKey || apiKey !== env.adminApiKey) {
      res.status(401).json({ error: "Invalid admin API key." });
      return;
    }

    try {
      if (!teamId || !(await workspaceRepository.workspaceExists(teamId))) {
        res.status(400).json({ error: "Workspace is not installed yet." });
        return;
      }

      if (!adminUserId) {
        res.status(401).json({ error: "Missing x-admin-user-id header." });
        return;
      }

      const workspaceConfig = await configRepository.getWorkspaceConfig(teamId);
      const fallbackAdmin = await workspaceRepository.getInstalledByUserId(teamId);
      const expectedAdmin = workspaceConfig.adminUserId ?? fallbackAdmin;

      if (!expectedAdmin) {
        res.status(403).json({ error: "Workspace has no configured admin user." });
        return;
      }

      if (adminUserId !== expectedAdmin) {
        res.status(403).json({ error: "Caller is not authorized as workspace admin." });
        return;
      }

      res.locals.adminUserId = adminUserId;
      next();
    } catch (error) {
      next(error);
    }
  };
};
