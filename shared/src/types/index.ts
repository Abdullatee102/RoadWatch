import type {
  CONFIRMATION_TYPES,
  HAZARD_CATEGORY_SLUGS,
  HAZARD_LIFECYCLE_STATUSES,
  HAZARD_SEVERITIES,
  REPORT_MODERATION_STATUSES,
  USER_ROLES,
} from "../constants/index.js";

export type HazardCategorySlug = (typeof HAZARD_CATEGORY_SLUGS)[number];
export type HazardSeverity = (typeof HAZARD_SEVERITIES)[number];
export type HazardLifecycleStatus = (typeof HAZARD_LIFECYCLE_STATUSES)[number];
export type ReportModerationStatus = (typeof REPORT_MODERATION_STATUSES)[number];
export type ConfirmationType = (typeof CONFIRMATION_TYPES)[number];
export type UserRole = (typeof USER_ROLES)[number];

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface ApiHealthResponse {
  status: "ok";
  service: string;
  environment: string;
  timestamp: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta?: M;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export interface PublicHazardSummary {
  id: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string | null;
  description: string;
  severity: HazardSeverity;
  lifecycleStatus: Exclude<HazardLifecycleStatus, "resolved" | "expired">;
  publicLocation: GeoPoint;
  confirmationCount: number;
  disputeCount: number;
  firstReportedAt: string;
  lastConfirmedAt: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}
