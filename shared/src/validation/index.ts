import { z } from "zod";
import {
  CONFIRMATION_TYPES,
  EVIDENCE_ALLOWED_MIME_TYPES,
  EVIDENCE_MAX_FILE_SIZE_BYTES,
  HAZARD_LIFECYCLE_STATUSES,
  HAZARD_SEVERITIES,
  RESERVED_USERNAMES,
  USER_ROLES,
} from "../constants/index.js";

/**
 * Formats Zod validation issues into a safe summary containing only
 * field names and error messages (never raw secret values).
 */
export function formatEnvValidationErrors(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const key = issue.path.join(".") || "ENV";
      return `  - ${key}: ${issue.message}`;
    })
    .join("\n");
}

export const uuidSchema = z.string().uuid();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const geoPointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const evidenceMetadataSchema = z.object({
  storagePath: z.string().min(5).max(500),
  mediaType: z.enum(EVIDENCE_ALLOWED_MIME_TYPES),
  fileSize: z.number().int().positive().max(EVIDENCE_MAX_FILE_SIZE_BYTES),
  caption: z.string().trim().max(300).optional(),
});

export const createEvidenceUploadUrlSchema = z.object({
  reportId: z.string().uuid(),
  mediaType: z.enum(EVIDENCE_ALLOWED_MIME_TYPES),
  fileSize: z.number().int().positive().max(EVIDENCE_MAX_FILE_SIZE_BYTES),
  fileName: z.string().trim().min(1).max(120),
});

export const createHazardReportSchema = z.object({
  reportId: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  description: z.string().trim().min(10).max(2000),
  suggestedSeverity: z.enum(HAZARD_SEVERITIES),
  observedLocation: geoPointSchema,
  locationAccuracyMeters: z.number().nonnegative().max(10000).nullable().optional(),
  isManualLocation: z.boolean().default(false),
  evidence: z.array(evidenceMetadataSchema).min(1).max(5),
});

export const createConfirmationSchema = z.object({
  confirmationType: z.enum(CONFIRMATION_TYPES),
  comment: z.string().trim().max(500).optional(),
});

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use 3–30 characters.")
  .max(30, "Use 3–30 characters.")
  .regex(/^[a-z0-9_]+$/, "Only letters, numbers, and underscores are allowed.")
  .refine(
    (val) => !(RESERVED_USERNAMES as readonly string[]).includes(val),
    "This username is reserved. Please choose another."
  );

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80).optional(),
    username: usernameSchema.nullable().optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    avatarPath: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const approveReportSchema = z.object({
  mode: z.enum(["new_hazard", "link_existing"]),
  targetHazardId: z.string().uuid().optional(),
  adjustedSeverity: z.enum(HAZARD_SEVERITIES).optional(),
  title: z.string().trim().min(3).max(120).optional(),
  reason: z.string().trim().min(3).max(500),
});

export const rejectReportSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const disputeReportSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const updateHazardStatusSchema = z.object({
  lifecycleStatus: z.enum(HAZARD_LIFECYCLE_STATUSES),
  severity: z.enum(HAZARD_SEVERITIES).optional(),
  reason: z.string().trim().min(5).max(500),
});

export const assignUserRoleSchema = z.object({
  roleSlug: z.enum(USER_ROLES),
});

export const createCategorySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(300),
  iconName: z.string().trim().min(2).max(60),
  displayOrder: z.number().int().min(0).default(0),
});

export const updateCategorySchema = createCategorySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type CreateHazardReportInput = z.infer<typeof createHazardReportSchema>;
export type CreateConfirmationInput = z.infer<typeof createConfirmationSchema>;
export type EvidenceMetadataInput = z.infer<typeof evidenceMetadataSchema>;
export type CreateEvidenceUploadUrlInput = z.infer<typeof createEvidenceUploadUrlSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ApproveReportInput = z.infer<typeof approveReportSchema>;
export type RejectReportInput = z.infer<typeof rejectReportSchema>;
export type UpdateHazardStatusInput = z.infer<typeof updateHazardStatusSchema>;
