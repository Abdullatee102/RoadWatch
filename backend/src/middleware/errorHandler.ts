import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";
import { sendError } from "../utils/response.js";

interface PgErrorLike {
  code?: string;
  message?: string;
}

export function errorHandlerMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  void _next;

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details, req.requestId);
    return;
  }

  if (
    err instanceof ZodError ||
    (err instanceof Error && err.name === "ZodError" && "issues" in err)
  ) {
    const zodErr = err as ZodError;
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Request validation failed",
      zodErr.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      req.requestId
    );
    return;
  }

  const pgErr = err as PgErrorLike;
  if (pgErr && typeof pgErr.code === "string") {
    if (pgErr.code === "ENOTFOUND" || pgErr.code === "ECONNREFUSED" || pgErr.code === "ETIMEDOUT") {
      sendError(
        res,
        503,
        "DATABASE_UNAVAILABLE",
        "Database service is temporarily unreachable",
        undefined,
        req.requestId
      );
      return;
    }
    if (pgErr.code === "42P01") {
      sendError(
        res,
        503,
        "DATABASE_SCHEMA_MISSING",
        "Database schema is not initialized; required tables are missing",
        undefined,
        req.requestId
      );
      return;
    }
    if (pgErr.code === "23505") {
      sendError(
        res,
        409,
        "CONFLICT",
        "A conflicting record already exists",
        undefined,
        req.requestId
      );
      return;
    }
    if (pgErr.code === "23503") {
      sendError(
        res,
        400,
        "INVALID_REFERENCE",
        "Referenced record does not exist",
        undefined,
        req.requestId
      );
      return;
    }
    if (pgErr.code === "P0001") {
      sendError(
        res,
        400,
        "INVALID_STATE_TRANSITION",
        pgErr.message ?? "Invalid operation",
        undefined,
        req.requestId
      );
      return;
    }
  }

  if (process.env.NODE_ENV !== "test") {
    console.error(
      JSON.stringify({
        level: "error",
        requestId: req.requestId,
        message: err instanceof Error ? err.message : "Unknown error",
      })
    );
  }

  sendError(
    res,
    500,
    "INTERNAL_ERROR",
    "An unexpected internal error occurred",
    undefined,
    req.requestId
  );
}
