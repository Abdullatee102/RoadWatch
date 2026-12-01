import dotenv from "dotenv";
import { z } from "zod";
import { formatEnvValidationErrors } from "@roadwatch/shared";

dotenv.config();

const backendEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_PREFIX: z.string().min(1).startsWith("/").default("/api/v1"),
  CLIENT_URL: z.string().url(),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  SUPABASE_JWKS_URL: z.string().url(),
  SUPABASE_STORAGE_BUCKET: z.string().min(1, "SUPABASE_STORAGE_BUCKET is required"),

  FIREBASE_PROJECT_ID: z.string().min(1, "FIREBASE_PROJECT_ID is required"),
  FIREBASE_CLIENT_EMAIL: z.string().email(),
  FIREBASE_PRIVATE_KEY: z.string().min(1, "FIREBASE_PRIVATE_KEY is required"),

  EMAIL_PROVIDER: z.string().min(1, "EMAIL_PROVIDER is required"),
  EMAIL_API_KEY: z.string().min(1, "EMAIL_API_KEY is required"),
  EMAIL_FROM: z.string().min(1, "EMAIL_FROM is required"),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_LOGIN: z.string().min(1).optional(),
  SMTP_KEY: z.string().min(1).optional(),

  CORS_ORIGIN: z.string().min(1, "CORS_ORIGIN is required"),
  SENTRY_DSN: z.string().url().optional().or(z.literal("")),
});

export type BackendEnv = z.infer<typeof backendEnvSchema>;

function validateBackendEnv(): BackendEnv {
  const parsed = backendEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = formatEnvValidationErrors(parsed.error);
    throw new Error(`Invalid backend environment configuration:\n${details}`);
  }
  return parsed.data;
}

export const env = validateBackendEnv();
