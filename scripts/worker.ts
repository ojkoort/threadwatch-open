import dotenv from "dotenv";
import { SchedulerWorkerService } from "../src/services/schedulerWorkerService.js";

dotenv.config();

const INTERVAL_MS = 5 * 60 * 1000;
const runOnce = process.argv.includes("--once");

const worker = new SchedulerWorkerService();

const runCycle = async (): Promise<void> => {
  const startedAt = new Date().toISOString();
  console.log("[worker] cycle_start", { startedAt });
  try {
    await worker.runCycle();
    console.log("[worker] cycle_done", { startedAt, finishedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("[worker] cycle_failed", { startedAt, message });
  }
};

if (runOnce) {
  void runCycle();
} else {
  void runCycle();
  setInterval(() => {
    void runCycle();
  }, INTERVAL_MS);
}
