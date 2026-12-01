import type { Response } from "express";
import type { ApiErrorResponse, ApiSuccessResponse } from "@roadwatch/shared";

export function sendSuccess<T, M = Record<string, unknown>>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: M
): void {
  const body: ApiSuccessResponse<T, M> =
    meta !== undefined ? { success: true, data, meta } : { success: true, data };
  res.status(statusCode).json(body);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
  requestId?: string
): void {
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  };
  res.status(statusCode).json(body);
}
