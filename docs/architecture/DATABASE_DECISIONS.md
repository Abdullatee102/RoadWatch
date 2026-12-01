# RoadWatch — Database Decisions & Trade-offs

## 1. Configurable `hazard_categories` Table vs. SQL Enum

- **Decision:** Implemented `public.hazard_categories` as a database table rather than a PostgreSQL `ENUM`.
- **Rationale:** Satisfies the requirement that categories be configurable by administrators without schema migrations.

## 2. Column-Level Privileges + `security_invoker` View for `exact_location`

- **Decision:** Revoked `SELECT` on `public.hazards` for `anon` and `authenticated`, granted `SELECT` only on non-sensitive columns (excluding `exact_location`), and exposed `public.public_hazards_view` with `security_invoker = true`.
- **Rationale:** Guarantees that even direct Supabase PostgREST queries by `anon` or `authenticated` users cannot retrieve `exact_location`, while keeping `service_role` backend access intact for moderation and duplicate proximity checks.

## 3. Non-Recursive `SECURITY DEFINER` Role Helpers

- **Decision:** Used `SECURITY DEFINER` SQL functions (`has_role`, `is_moderator_or_above`, `is_admin_or_above`) with `SET search_path = public`.
- **Rationale:** Prevents PostgreSQL infinite recursion when RLS policies on `user_roles` or other tables check user roles.

## 4. Append-Only Points Ledger with Idempotency Key

- **Decision:** `contributor_points` uses `(user_id, action_key)` unique indexing and restricts writes to `service_role`.
- **Rationale:** Prevents client tampering and duplicate point awards for the same action.

## 5. Unresolved / Deferred Items

- **Ogbomoso Pilot Boundary Polygon:** Stored as `null` in `platform_config` (`pilot_boundary`) until the project owner approves the exact GeoJSON boundary.
- **Confirmation Thresholds & Expiry Windows:** Stored as `null` placeholders in `platform_config` (`verification_thresholds`) until finalized for RW-06.
- **Road Segment Foreign Key:** `hazards.road_segment_id` is a nullable `uuid` placeholder reserved for post-MVP road-network integration.
