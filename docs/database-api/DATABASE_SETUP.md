# RoadWatch — Database Setup & Migration Guide

## Prerequisites

- **Supabase CLI** (`supabase`)
- **Docker Desktop** (for local Supabase PostgreSQL + PostGIS + Storage)

## Local Development Workflow

1. **Start local Supabase:**
   ```bash
   supabase start
   ```
2. **Apply migrations locally:**
   ```bash
   supabase db reset
   ```
   This applies `supabase/migrations/0001_*.sql` through `0006_*.sql` in order and executes `supabase/seed.sql`.

## Migration Files

1. `0001_extensions_and_enums.sql` — PostGIS, `pgcrypto`, domain enums, `hazard_categories`, `platform_config`
2. `0002_identity_and_rbac.sql` — `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, RBAC helpers, `auth.users` trigger
3. `0003_hazards_reports_and_evidence.sql` — `hazards`, `hazard_reports`, `hazard_evidence`, PostGIS `GIST` indexes, `compute_approximate_location()`
4. `0004_confirmations_history_points_notifications.sql` — `hazard_confirmations`, `hazard_status_history`, `moderation_actions`, `contributor_points`, `notifications`, `device_tokens`, transition guards
5. `0005_public_views_and_rls_policies.sql` — RLS enablement, column-level `exact_location` protection, `public_hazards_view`, table policies
6. `0006_storage_bucket_and_policies.sql` — Private `hazard-evidence` bucket and storage RLS policies

## Safety Rules

- **Never** run `supabase db push` or `supabase db reset` against a remote production project without explicit project-owner approval.
- **Never** commit database credentials or service-role keys.
