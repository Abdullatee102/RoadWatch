# RoadWatch — Database Schema

Implemented in `supabase/migrations/0001_extensions_and_enums.sql` through `0006_storage_bucket_and_policies.sql`.

---

## 1. Extensions

- `postgis` (installed in `extensions` schema) — geospatial `geography(Point, 4326)` and `GIST` spatial indexing.
- `pgcrypto` (installed in `extensions` schema).

---

## 2. Enums

| Enum                              | Values                                                                                                                                                                                       |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.account_status`           | `active`, `suspended`, `deactivated`                                                                                                                                                         |
| `public.hazard_severity`          | `low`, `moderate`, `high`                                                                                                                                                                    |
| `public.hazard_lifecycle_status`  | `unconfirmed`, `corroborated`, `verified`, `disputed`, `resolved`, `expired`                                                                                                                 |
| `public.report_moderation_status` | `pending_review`, `approved`, `rejected`, `disputed`                                                                                                                                         |
| `public.confirmation_type`        | `confirm_exists`, `dispute_inaccurate`, `report_resolved`                                                                                                                                    |
| `public.moderation_action_type`   | `approve_report`, `reject_report`, `mark_report_disputed`, `link_report_to_hazard`, `adjust_severity`, `verify_hazard`, `dispute_hazard`, `resolve_hazard`, `expire_hazard`, `reopen_hazard` |
| `public.device_platform`          | `web`, `android`, `ios`                                                                                                                                                                      |
| `public.notification_channel`     | `in_app`, `push`, `email`                                                                                                                                                                    |

---

## 3. Tables

### Reference & Configuration

- **`public.hazard_categories`**: `id` (uuid PK), `slug` (unique), `name` (unique), `description`, `icon_name`, `display_order`, `is_active`, `created_at`, `updated_at`.
- **`public.platform_config`**: `key` (text PK), `value` (`jsonb`), `description`, `updated_by` (uuid), `created_at`, `updated_at`.

### Identity & RBAC

- **`public.profiles`**: `id` (uuid PK → `auth.users.id` ON DELETE CASCADE), `display_name`, `username` (unique, `^[a-z0-9_]{3,30}$`), `avatar_path`, `bio`, `account_status`, `created_at`, `updated_at`.
- **`public.roles`**: `id` (uuid PK), `slug` (unique), `name` (unique), `description`, `hierarchy_level` (unique int), `created_at`.
- **`public.permissions`**: `id` (uuid PK), `slug` (unique), `description`, `created_at`.
- **`public.role_permissions`**: `role_id` (FK → `roles`), `permission_id` (FK → `permissions`), `created_at`, PK `(role_id, permission_id)`.
- **`public.user_roles`**: `id` (uuid PK), `user_id` (FK → `profiles` CASCADE), `role_id` (FK → `roles` RESTRICT), `assigned_by` (FK → `profiles`), `assigned_at`, `revoked_at`, `created_at`. Partial unique index `uq_user_roles_active` on `(user_id, role_id) WHERE revoked_at IS NULL`.

### Hazards, Reports & Evidence

- **`public.hazards`**: `id` (uuid PK), `category_id` (FK → `hazard_categories`), `title`, `description`, `severity` (`hazard_severity`), `lifecycle_status` (`hazard_lifecycle_status` default `'unconfirmed'`), `is_public` (boolean default `false`), `exact_location` (`extensions.geography(Point, 4326)`), `public_location` (`extensions.geography(Point, 4326)`), `road_segment_id` (uuid nullable), `confirmation_count`, `dispute_count`, `first_reported_at`, `last_confirmed_at`, `verified_at`, `resolved_at`, `expired_at`, `created_at`, `updated_at`.
- **`public.hazard_reports`**: `id` (uuid PK), `hazard_id` (nullable FK → `hazards` SET NULL), `reporter_id` (FK → `profiles` RESTRICT), `category_id` (FK → `hazard_categories`), `description`, `suggested_severity` (`hazard_severity`), `observed_location` (`extensions.geography(Point, 4326)`), `location_accuracy_meters`, `is_manual_location`, `moderation_status` (`report_moderation_status` default `'pending_review'`), `reviewed_by` (FK → `profiles`), `reviewed_at`, `rejection_reason`, `submitted_at`, `created_at`, `updated_at`.
- **`public.hazard_evidence`**: `id` (uuid PK), `report_id` (FK → `hazard_reports` CASCADE), `uploaded_by` (FK → `profiles` RESTRICT), `storage_bucket` (default `'hazard-evidence'`), `storage_path` (unique), `media_type` (`image/jpeg | image/png | image/webp`), `file_size` (`1..10485760`), `caption`, `created_at`.

### Community, Audit, Points & Notifications

- **`public.hazard_confirmations`**: `id` (uuid PK), `hazard_id` (FK → `hazards` CASCADE), `user_id` (FK → `profiles` CASCADE), `confirmation_type`, `comment`, `is_active`, `created_at`, `updated_at`. Partial unique index `uq_hazard_confirmations_active_user` on `(hazard_id, user_id) WHERE is_active = true`.
- **`public.hazard_status_history`**: `id` (uuid PK), `hazard_id` (FK → `hazards` CASCADE), `previous_status`, `new_status`, `changed_by` (FK → `profiles`), `reason`, `created_at`.
- **`public.moderation_actions`**: `id` (uuid PK), `report_id` (FK → `hazard_reports`), `hazard_id` (FK → `hazards`), `moderator_id` (FK → `profiles` RESTRICT), `action_type`, `previous_value` (`jsonb`), `new_value` (`jsonb`), `reason`, `created_at`. Check constraint ensures `report_id IS NOT NULL OR hazard_id IS NOT NULL`.
- **`public.contributor_points`**: `id` (uuid PK), `user_id` (FK → `profiles` CASCADE), `points_delta` (`<> 0`), `reason`, `action_key`, `related_report_id`, `related_hazard_id`, `awarded_by`, `created_at`. Unique index `uq_contributor_points_idempotency` on `(user_id, action_key)`.
- **`public.notifications`**: `id` (uuid PK), `user_id` (FK → `profiles` CASCADE), `notification_type`, `title`, `body`, `related_entity_type`, `related_entity_id`, `read_at`, `created_at`.
- **`public.device_tokens`**: `id` (uuid PK), `user_id` (FK → `profiles` CASCADE), `token`, `platform`, `is_active`, `last_used_at`, `created_at`, `updated_at`. Unique `(user_id, token)`.

---

## 4. Key Indexes

- **Spatial (`GIST`):** `idx_hazards_exact_location_gist`, `idx_hazards_public_location_gist`, `idx_hazard_reports_observed_location_gist`.
- **Discovery & Queues:** `idx_hazards_public_discovery`, `idx_hazard_reports_moderation_queue`, `idx_hazard_reports_reporter`, `idx_hazard_reports_hazard_id`.
- **Uniqueness & Idempotency:** `uq_user_roles_active`, `uq_hazard_confirmations_active_user`, `uq_contributor_points_idempotency`, `uq_device_tokens_user_token`.
