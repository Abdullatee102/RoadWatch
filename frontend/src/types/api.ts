import type {
  ConfirmationType,
  HazardLifecycleStatus,
  HazardSeverity,
  PaginationMeta,
  ReportModerationStatus,
  UserRole,
} from "@roadwatch/shared";

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon_name: string;
  display_order: number;
  is_active: boolean;
}

export interface HazardItem {
  id: string;
  category_id: string;
  category_slug: string;
  category_name: string;
  title: string | null;
  description: string;
  severity: HazardSeverity;
  lifecycle_status: Exclude<HazardLifecycleStatus, "resolved" | "expired">;
  confirmation_count: number;
  dispute_count: number;
  first_reported_at: string;
  last_confirmed_at: string | null;
  verified_at: string | null;
  updated_at: string;
  latitude: number;
  longitude: number;
}

export interface HazardEvidencePublic {
  id: string;
  mediaType: string;
  caption: string | null;
  createdAt: string;
  signedUrl: string | null;
}

export interface HazardStatusHistoryItem {
  id: string;
  previous_status: HazardLifecycleStatus | null;
  new_status: HazardLifecycleStatus;
  reason: string;
  created_at: string;
}

export interface HazardDetailResponse {
  hazard: HazardItem;
  evidence: HazardEvidencePublic[];
  statusHistory: HazardStatusHistoryItem[];
}

export interface ConfirmationsSummaryResponse {
  summary: Array<{ confirmation_type: ConfirmationType; count: string }>;
  myConfirmation: {
    id: string;
    confirmation_type: ConfirmationType;
    comment: string | null;
    updated_at: string;
  } | null;
}

export interface UserProfile {
  id: string;
  display_name: string;
  username: string | null;
  avatar_path: string | null;
  bio: string | null;
  account_status: "active" | "suspended" | "deactivated";
  created_at: string;
  updated_at: string;
}

export interface MeResponse {
  profile: UserProfile;
  roles: UserRole[];
  permissions: string[];
  unreadNotifications: number;
}

export interface MyReportItem {
  id: string;
  hazard_id: string | null;
  category_id: string;
  category_slug: string;
  category_name: string;
  description: string;
  suggested_severity: HazardSeverity;
  moderation_status: ReportModerationStatus;
  rejection_reason: string | null;
  is_manual_location: boolean;
  submitted_at: string;
  reviewed_at: string | null;
  latitude: number;
  longitude: number;
  evidence_count: number;
}

export interface PointEntry {
  id: string;
  points_delta: number;
  reason: string;
  action_key: string;
  related_report_id: string | null;
  related_hazard_id: string | null;
  created_at: string;
}

export interface PointsResponse {
  balance: number;
  entries: PointEntry[];
}

export interface NotificationItem {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  unreadCount: number;
  items: NotificationItem[];
}

export interface ModerationReportItem {
  id: string;
  hazard_id: string | null;
  reporter_id: string;
  reporter_name: string;
  category_id: string;
  category_slug: string;
  category_name: string;
  description: string;
  suggested_severity: HazardSeverity;
  moderation_status: ReportModerationStatus;
  rejection_reason?: string | null;
  location_accuracy_meters: number | null;
  is_manual_location: boolean;
  submitted_at: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  exact_latitude: number;
  exact_longitude: number;
  evidence_count?: number;
}

export interface ModerationEvidenceItem {
  id: string;
  storagePath: string;
  mediaType: string;
  fileSize: number;
  caption: string | null;
  createdAt: string;
  signedUrl: string | null;
}

export interface DuplicateCandidateHazard {
  id: string;
  category_id: string;
  severity: HazardSeverity;
  lifecycle_status: HazardLifecycleStatus;
  description: string;
  distance_meters: number;
}

export interface ModerationReportDetailResponse {
  report: ModerationReportItem;
  evidence: ModerationEvidenceItem[];
  nearbyCandidateHazards: DuplicateCandidateHazard[];
}

export interface AdminUserItem {
  id: string;
  display_name: string;
  username: string | null;
  account_status: "active" | "suspended" | "deactivated";
  created_at: string;
  roles: UserRole[];
}

export interface PlatformConfigItem {
  key: string;
  value: Record<string, unknown>;
  description: string;
  updated_at: string;
}

export interface PaginatedResult<T> {
  data: T;
  meta: PaginationMeta;
}
