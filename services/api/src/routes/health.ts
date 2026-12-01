import { Router } from "express";
import type { ApiHealthResponse } from "@roadwatch/shared";
import { env } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const payload: ApiHealthResponse = {
    status: "ok",
    service: "roadwatch-api",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(payload);
});
