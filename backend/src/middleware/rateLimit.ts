import rateLimit from "express-rate-limit";
import type { Request, Response } from "express";
import { sendError } from "../utils/response.js";

function createLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      sendError(res, 429, "RATE_LIMIT_EXCEEDED", message, undefined, req.requestId);
    },
  });
}

export const globalLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  "Too many requests from this IP, please try again later."
);

export const reportingLimiter = createLimiter(
  15 * 60 * 1000,
  15,
  "Report submission rate limit exceeded. Please wait before submitting again."
);

export const uploadUrlLimiter = createLimiter(
  15 * 60 * 1000,
  30,
  "Upload URL rate limit exceeded. Please wait before uploading again."
);

export const confirmationLimiter = createLimiter(
  15 * 60 * 1000,
  40,
  "Confirmation rate limit exceeded. Please wait before trying again."
);
