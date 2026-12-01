export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown, code = "BAD_REQUEST") =>
  new AppError(400, code, message, details);

export const unauthorized = (message = "Authentication required", code = "UNAUTHORIZED") =>
  new AppError(401, code, message, code === "UNAUTHORIZED" ? undefined : undefined);

export const forbidden = (message = "Insufficient permissions", code = "FORBIDDEN") =>
  new AppError(403, code, message);

export const notFound = (message = "Resource not found", code = "NOT_FOUND") =>
  new AppError(404, code, message);

export const conflict = (message: string, details?: unknown, code = "CONFLICT") =>
  new AppError(409, code, message, details);

export const unprocessableEntity = (
  message: string,
  details?: unknown,
  code = "UNPROCESSABLE_ENTITY"
) => new AppError(422, code, message, details);

export const tooManyRequests = (message = "Too many requests, please try again later") =>
  new AppError(429, "RATE_LIMIT_EXCEEDED", message);

export const internalError = (message = "An unexpected internal error occurred") =>
  new AppError(500, "INTERNAL_ERROR", message);
