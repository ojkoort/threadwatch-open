import express, { Express } from "express";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { attachRequestId } from "./middleware/requestContext.js";
import { configRouter } from "./routes/config.js";
import { cronRouter } from "./routes/cron.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { onboardingRouter } from "./routes/onboarding.js";
import { slackRouter } from "./routes/slack.js";
import { workerRouter } from "./routes/worker.js";
import { renderLandingPage } from "./views/landing.js";

export const createApp = (): Express => {
  const app = express();
  app.use(attachRequestId);

  app.get("/", (_req, res) => {
    res.status(200).send(renderLandingPage());
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true, service: "threadwatch-mvp" });
  });

  app.use("/slack", slackRouter);
  app.use("/dashboard", dashboardRouter);
  app.use("/api/config", configRouter);
  app.use("/api/cron", cronRouter);
  app.use("/api/onboarding", onboardingRouter);
  app.use("/api/worker", workerRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

// Vercel's Express runtime will deploy this file as the entrypoint if it exports a default Express app.
export default createApp();
