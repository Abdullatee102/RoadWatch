# RoadWatch — RW-04 Implementation Status

## Implemented & Verified (TypeScript + Vitest/Supertest)

- **RW-04A:** Supabase JWKS JWT verification (`jose`), DB-backed RBAC middleware, Zod request validation, centralized error handler, request IDs, Helmet, CORS, rate limiting.
- **RW-04B:** `GET /categories`, `GET /me`, `GET/PATCH /me/profile`, `GET /me/reports`, `GET /me/points`.
- **RW-04C:** `POST /reports/evidence/upload-url` (private `hazard-evidence`), `POST /reports` (`pending_review` + evidence verification + pilot boundary check).
- **RW-04D:** `GET /hazards` (`public_hazards_view`, PostGIS `bbox`/`ST_DWithin`), `GET /hazards/:id`, `GET/POST /hazards/:id/confirmations`.
- **RW-04E:** `GET /moderation/reports`, `GET /moderation/reports/:id` (150m PostGIS duplicate candidates), `POST .../approve|reject|dispute`, `PATCH /moderation/hazards/:id/status`, idempotent `contributor_points`.
- **RW-04F:** `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET /admin/users`, `PATCH /admin/users/:id/roles`, `POST/PATCH /admin/categories`, `GET /admin/config`.

## Implemented, Pending Live PostgreSQL/Supabase Runtime Verification

- Live PostGIS SQL queries (`ST_DWithin`, `ST_MakeEnvelope`, `ST_Covers`) and PostgreSQL triggers require local Docker + Supabase CLI (`supabase db reset`).

## Blocked / Pending Owner Decisions

1. **Ogbomoso Pilot Boundary GeoJSON** (`platform_config.pilot_boundary`) — currently `enforced: false`.
2. **Reward Rules & Verification Thresholds** (`platform_config.reward_rules`, `verification_thresholds`) — points awards wait on configured values.
3. **Google OAuth Credentials** — must be configured in Supabase Dashboard + Google Cloud Console before RW-05 end-to-end testing.
4. **Optional Schema Additions (Unimplemented):** `profiles.primary_area` and `hazard_reports.landmark` (require forward-only migration approval if desired).
