import { Router } from "express";
import { env } from "../config/env.js";
import { SchedulerWorkerService } from "../services/schedulerWorkerService.js";

const worker = new SchedulerWorkerService();

export const cronRouter = Router();

cronRouter.get("/worker", async (req, res, next) => {
  try {
    // Vercel Cron Jobs do not support custom headers, so we allow requests that Vercel tags as cron.
    // CRON_SECRET is still supported for manual / non-Vercel schedulers.
    const vercelCron = (req.header("x-vercel-cron") ?? "").trim() === "1";

    if (!vercelCron && env.cronSecret) {
      const auth = req.header("authorization") ?? "";
      const legacySecret = req.header("x-cron-secret") ?? "";
      const ok = auth === `Bearer ${env.cronSecret}` || legacySecret === env.cronSecret;
      if (!ok) {
        return res.status(401).json({ error: "Invalid cron secret." });
      }
    }

    await worker.runCycle();
    return res.status(200).json({ ok: true });
  } catch (error) {
    next(error);
  }
});
