import { NextFunction, Request, Response } from "express";

const shouldReturnJsonError = (req: Request): boolean => {
  return req.path.startsWith("/api/") || req.path.startsWith("/slack/events");
};

export const notFoundHandler = (req: Request, res: Response): void => {
  const requestId = res.locals.requestId;
  if (shouldReturnJsonError(req)) {
    res.status(404).json({ error: "Not found", requestId });
    return;
  }
  res.status(404).send("Not found");
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestId = res.locals.requestId;
  const message = err instanceof Error ? err.message : "Unknown server error";
  console.error("[http] unhandled_error", { requestId, path: req.path, message });

  if (shouldReturnJsonError(req)) {
    res.status(500).json({ error: message, requestId });
    return;
  }

  res.status(500).send(`Server error (request: ${requestId})`);
};
