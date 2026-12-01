# RoadWatch — RW-04 Implementation Blueprint

Recommended backend/API & foundational auth implementation sequence following RW-D02 approval.

---

## 1. Recommended Implementation Order (RW-04)

1. **Auth & Security Middleware (`services/api`)**
   - Supabase JWKS JWT verification middleware (`SUPABASE_JWKS_URL`).
   - Database-backed RBAC middleware querying `user_roles` + `roles` (never trusting client claims).
   - Rate limiting, Helmet/CORS hardening, and structured error handler (no secret/stack leaks).
2. **Core Reference & Profile Endpoints**
   - `GET /api/v1/categories`, `GET /api/v1/me`, `PATCH /api/v1/me/profile`, `GET /api/v1/me/reports`, `GET /api/v1/me/points`.
3. **Geolocation, Storage & Report Submission Pipeline**
   - `POST /api/v1/reports/evidence/upload-url` (signed upload URLs into `hazard-evidence`).
   - `POST /api/v1/reports` (validates `createHazardReportSchema`, checks `pilot_boundary` if enabled, inserts `pending_review` report + `hazard_evidence` metadata).
4. **Public Discovery & Community Confirmations**
   - `GET /api/v1/hazards` (PostGIS `bbox` / `ST_DWithin` over `public_hazards_view`, returning `public_location` only).
   - `GET /api/v1/hazards/:id` (with short-lived signed URLs for approved evidence).
   - `POST /api/v1/hazards/:id/confirmations`.
5. **Moderation & Governance Endpoints**
   - `GET /api/v1/moderation/reports` (with PostGIS `ST_DWithin` duplicate candidates).
   - `POST /api/v1/moderation/reports/:id/approve` (new hazard or link to existing canonical hazard + idempotent `contributor_points` award + notification).
   - `POST /api/v1/moderation/reports/:id/reject` and `PATCH /api/v1/moderation/hazards/:id/status`.
6. **Notifications API**
   - `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.

---

## 2. Acceptance Criteria for RW-04

- Unauthenticated requests to protected endpoints return `401`; non-moderator requests to `/moderation/*` return `403`.
- Public `/hazards` responses never contain `exact_location` or `reporter_id`.
- Submitting a report creates a `pending_review` record invisible on public `/hazards` until moderator approval.
- Moderator approval either creates a canonical `hazards` row or links to an existing hazard while preserving original report & evidence.
- Automated integration tests cover auth, RBAC, duplicate proximity, state transitions, and privacy boundaries.

---

## 3. Unresolved Decisions Required Before RW-04 / RW-05

1. **Ogbomoso Pilot Boundary Polygon:** GeoJSON polygon needed in `platform_config.pilot_boundary` before enabling boundary enforcement.
2. **Points & Corroboration Rules:** Exact point values per approved report/confirmation and corroboration thresholds in `platform_config.verification_thresholds`.
3. **Google OAuth Credentials:** Confirm Google OAuth Client ID/Secret are configured in the Supabase Auth dashboard for `apps/web` callback testing.
