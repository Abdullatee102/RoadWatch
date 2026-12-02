export const APP_NAME = "RoadWatch";
export const APP_TAGLINE = "See the road ahead. Understand the risk.";
export const INITIAL_PILOT_AREA = "Ogbomoso, Oyo State, Nigeria";

export const HAZARD_CATEGORY_SLUGS = [
  "potholes",
  "flooding-waterlogging",
  "road-erosion-surface-damage",
  "bridge-structural-damage",
  "road-obstructions",
] as const;

export const HAZARD_SEVERITIES = ["low", "moderate", "high"] as const;

export const HAZARD_LIFECYCLE_STATUSES = [
  "unconfirmed",
  "corroborated",
  "verified",
  "disputed",
  "resolved",
  "expired",
] as const;

export const REPORT_MODERATION_STATUSES = [
  "pending_review",
  "approved",
  "rejected",
  "disputed",
] as const;

export const CONFIRMATION_TYPES = [
  "confirm_exists",
  "dispute_inaccurate",
  "report_resolved",
] as const;

export const USER_ROLES = [
  "registered_user",
  "trusted_contributor",
  "moderator",
  "administrator",
  "super_administrator",
] as const;

export const EVIDENCE_STORAGE_BUCKET = "hazard-evidence";
export const EVIDENCE_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB
export const EVIDENCE_ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const RESERVED_USERNAMES = [
  "admin",
  "administrator",
  "super_administrator",
  "superadmin",
  "moderator",
  "mod",
  "staff",
  "support",
  "help",
  "root",
  "system",
  "api",
  "roadwatch",
  "official",
  "security",
  "null",
  "undefined",
] as const;
