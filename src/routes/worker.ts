import { Router } from "express";
import { env } from "../config/env.js";
import { WorkerMetricsRepository } from "../db/workerMetricsRepository.js";
import { getPool } from "../db/pgPool.js";

const pool = getPool();
const workerMetricsRepository = new WorkerMetricsRepository(pool);

export const workerRouter = Router();

workerRouter.get("/metrics", async (_req, res, next) => {
  try {
    const metrics = await workerMetricsRepository.getMetrics();
    res.status(200).json(metrics);
  } catch (error) {
    next(error);
  }
});

workerRouter.get("/ready", async (_req, res, next) => {
  try {
    const metrics = await workerMetricsRepository.getMetrics();
    const nowMs = Date.now();
    const lastSuccessMs = metrics.lastSuccessAt ? new Date(metrics.lastSuccessAt).getTime() : 0;
    const windowMs = env.workerReadyWindowMinutes * 60_000;
    const isReady = Boolean(lastSuccessMs) && nowMs - lastSuccessMs <= windowMs;

    res.status(isReady ? 200 : 503).json({
      ready: isReady,
      workerReadyWindowMinutes: env.workerReadyWindowMinutes,
      lastSuccessAt: metrics.lastSuccessAt,
      lastError: metrics.lastError
    });
  } catch (error) {
    next(error);
  }
});
