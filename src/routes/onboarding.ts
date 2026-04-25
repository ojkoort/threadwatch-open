import express, { Router } from "express";
import { env } from "../config/env.js";
import { ConfigRepository } from "../db/configRepository.js";
import { OnboardingRepository } from "../db/onboardingRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { getPool } from "../db/pgPool.js";
import { createRequireAdminMiddleware } from "../middleware/adminAuth.js";

const pool = getPool();
const onboardingRepository = new OnboardingRepository(pool);
const configRepository = new ConfigRepository(pool);
const workspaceRepository = new WorkspaceRepository(
  pool,
  env.encryptionKeyBase64
);
const requireAdmin = createRequireAdminMiddleware(configRepository, workspaceRepository);

const isValidStepOrder = (value: number): boolean => value >= 1 && value <= 3;

export const onboardingRouter = Router();
onboardingRouter.use(express.json());
onboardingRouter.use("/:teamId", requireAdmin);

onboardingRouter.get("/:teamId/messages", async (req, res, next) => {
  try {
    const messages = await onboardingRepository.listOnboardingMessages(req.params.teamId);
    res.status(200).json(messages);
  } catch (error) {
    next(error);
  }
});

onboardingRouter.post("/:teamId/messages", async (req, res, next) => {
  const { teamId } = req.params;
  const body = req.body as Partial<{
    stepOrder: number;
    delayMinutes: number;
    content: string;
    isActive: boolean;
  }>;

  if (
    typeof body.stepOrder !== "number" ||
    !isValidStepOrder(body.stepOrder) ||
    typeof body.delayMinutes !== "number" ||
    body.delayMinutes < 0 ||
    typeof body.content !== "string" ||
    body.content.trim().length === 0
  ) {
    return res.status(400).json({ error: "Invalid payload for onboarding message." });
  }

  const isActive = body.isActive !== false;
  try {
    if (isActive && (await onboardingRepository.countActiveOnboardingMessages(teamId)) >= 3) {
      return res.status(400).json({ error: "Maximum of 3 active onboarding messages allowed." });
    }

    const id = await onboardingRepository.createOnboardingMessage({
      teamId,
      stepOrder: body.stepOrder,
      delayMinutes: body.delayMinutes,
      content: body.content.trim(),
      isActive
    });
    const created = await onboardingRepository.getOnboardingMessage(teamId, id);
    console.log("[audit] onboarding_message_created", {
      teamId,
      id,
      adminUserId: res.locals.adminUserId
    });
    return res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

onboardingRouter.put("/:teamId/messages/:id", async (req, res, next) => {
  const { teamId } = req.params;
  const id = Number(req.params.id);
  let existing;
  try {
    existing = await onboardingRepository.getOnboardingMessage(teamId, id);
    if (!existing) {
      return res.status(404).json({ error: "Onboarding message not found." });
    }
  } catch (error) {
    next(error);
    return;
  }

  const body = req.body as Partial<{
    stepOrder: number;
    delayMinutes: number;
    content: string;
    isActive: boolean;
  }>;

  const nextMessage = {
    ...existing,
    stepOrder:
      typeof body.stepOrder === "number" && isValidStepOrder(body.stepOrder)
        ? body.stepOrder
        : existing.stepOrder,
    delayMinutes:
      typeof body.delayMinutes === "number" && body.delayMinutes >= 0
        ? body.delayMinutes
        : existing.delayMinutes,
    content:
      typeof body.content === "string" && body.content.trim().length > 0
        ? body.content.trim()
        : existing.content,
    isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive
  };

  try {
    if (
      nextMessage.isActive &&
      !existing.isActive &&
      (await onboardingRepository.countActiveOnboardingMessages(teamId)) >= 3
    ) {
      return res.status(400).json({ error: "Maximum of 3 active onboarding messages allowed." });
    }

    await onboardingRepository.updateOnboardingMessage({
      id,
      teamId,
      stepOrder: nextMessage.stepOrder,
      delayMinutes: nextMessage.delayMinutes,
      content: nextMessage.content,
      isActive: nextMessage.isActive
    });
    const updated = await onboardingRepository.getOnboardingMessage(teamId, id);
    console.log("[audit] onboarding_message_updated", {
      teamId,
      id,
      adminUserId: res.locals.adminUserId
    });
    return res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
});

onboardingRouter.delete("/:teamId/messages/:id", async (req, res, next) => {
  const { teamId } = req.params;
  const id = Number(req.params.id);
  try {
    await onboardingRepository.deleteOnboardingMessage(teamId, id);
    console.log("[audit] onboarding_message_deleted", {
      teamId,
      id,
      adminUserId: res.locals.adminUserId
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

onboardingRouter.get("/:teamId/deliveries/failed", async (req, res, next) => {
  const { teamId } = req.params;
  const limit = Number(req.query.limit ?? "100");
  try {
    const failed = await onboardingRepository.listFailedDeliveries(
      teamId,
      Number.isInteger(limit) && limit > 0 ? limit : 100
    );
    res.status(200).json(failed);
  } catch (error) {
    next(error);
  }
});

onboardingRouter.post("/:teamId/deliveries/:id/requeue", async (req, res, next) => {
  const { teamId } = req.params;
  const id = Number(req.params.id);
  const body = req.body as Partial<{ delayMinutes: number }>;
  const delayMinutes =
    typeof body.delayMinutes === "number" && body.delayMinutes >= 0 ? body.delayMinutes : 0;
  const scheduledFor = new Date(Date.now() + delayMinutes * 60_000).toISOString();

  try {
    const requeued = await onboardingRepository.requeueFailedDelivery(teamId, id, scheduledFor);
    if (!requeued) {
      return res.status(404).json({ error: "Failed delivery not found for requeue." });
    }

    console.log("[audit] onboarding_delivery_requeued", {
      teamId,
      deliveryId: id,
      delayMinutes,
      adminUserId: res.locals.adminUserId
    });
    return res.status(200).json({ ok: true, deliveryId: id, scheduledFor });
  } catch (error) {
    next(error);
  }
});
