import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify, errors as joseErrors } from "jose";
import { env } from "../config/env.js";
import { unauthorized } from "../utils/errors.js";

export interface VerifiedTokenIdentity {
  userId: string;
  email?: string;
}

export type TokenVerifier = (token: string) => Promise<VerifiedTokenIdentity>;

export function createSupabaseJwksVerifier(): TokenVerifier {
  const jwks = createRemoteJWKSet(new URL(env.SUPABASE_JWKS_URL));
  const expectedIssuer = `${env.SUPABASE_URL.replace(/\/$/, "")}/auth/v1`;

  return async (token: string): Promise<VerifiedTokenIdentity> => {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: expectedIssuer,
        audience: "authenticated",
        algorithms: ["ES256", "RS256"],
      });

      if (!payload.sub || typeof payload.sub !== "string") {
        throw unauthorized("Token subject claim is missing", "INVALID_TOKEN");
      }

      return {
        userId: payload.sub,
        email: typeof payload.email === "string" ? payload.email : undefined,
      };
    } catch (err) {
      if (err instanceof joseErrors.JWTExpired) {
        throw unauthorized("Authentication token has expired", "TOKEN_EXPIRED");
      }
      if (err instanceof joseErrors.JWTClaimValidationFailed) {
        throw unauthorized("Token claims validation failed", "INVALID_TOKEN_CLAIMS");
      }
      if (err instanceof joseErrors.JOSEError) {
        throw unauthorized("Invalid authentication token", "INVALID_TOKEN");
      }
      throw err;
    }
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.header("authorization");
  if (!header) return null;
  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1].trim()) {
    return null;
  }
  return parts[1].trim();
}

export function createAuthMiddleware(verifyToken: TokenVerifier) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw unauthorized("Missing or malformed Authorization Bearer token", "MISSING_TOKEN");
      }
      const identity = await verifyToken(token);
      req.auth = {
        userId: identity.userId,
        email: identity.email,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function createOptionalAuthMiddleware(verifyToken: TokenVerifier) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (token) {
        const identity = await verifyToken(token);
        req.auth = {
          userId: identity.userId,
          email: identity.email,
        };
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
