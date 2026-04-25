import crypto from "node:crypto";
import { NextFunction, Request, Response } from "express";

export const attachRequestId = (_req: Request, res: Response, next: NextFunction): void => {
  const requestId = crypto.randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("x-request-id", requestId);
  next();
};
