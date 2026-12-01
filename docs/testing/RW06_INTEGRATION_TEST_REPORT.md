# RW-06 — Integration Test Report (Updated with RW-06B Live Results)

**Status:** Live Backend, DB, PostGIS, RLS & Storage Verified  
**Environment:** Windows 11, Docker Engine `29.10.1` (`desktop-linux`), Local Supabase (`127.0.0.1:54321` / `54322`), Node.js `v24.19.0`.

---

## 1. Infrastructure & Database State (Live Verified)

- **Docker & Local Supabase:** `docker info` passed (`ServerVersion=29.10.1`); `npx supabase status` confirmed local Supabase running (`linked_project: null`, `DB_URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres`, `API_URL: http://127.0.0.1:54321`).
- **Migrations (`0001`–`0006`):** All 6 applied in `supabase_migrations.schema_migrations`.
- **Tables & RLS:** All 16 `public` tables exist with `relrowsecurity = true`, **30** `public` policies, and **3** `storage` policies.
- **View & Extensions:** `public_hazards_view` exists with `security_invoker=true`; `postgis 3.3.7` and `pgcrypto 1.3` installed.
- **Seed Data:** 5 hazard categories, 5 roles, and `platform_config` (`evidence_upload_policy`, `pilot_boundary`, `verification_thresholds`) verified.
- **Bucket Reconciliation:** Reconciled `backend/.env` `SUPABASE_STORAGE_BUCKET` from `roadwatch-evidence` to `hazard-evidence` to match `0006` and `storage.buckets`.

---

## 2. Live API, Storage, PostGIS & RLS Results (`rw06b_live_e2e.mjs`)

| Test Area                                 | Status                 | Actual Result & Evidence                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth & JWKS (`127.0.0.1:54321`)**       | **Passed (Live)**      | Missing/invalid JWT → `401`; valid local Supabase user JWT → `200` on `GET /api/v1/me` with `roles: ["registered_user"]`.                                                                                                                                                                |
| **Categories (`GET /api/v1/categories`)** | **Passed (Live)**      | Returned `200` with all 5 seeded categories.                                                                                                                                                                                                                                             |
| **Storage (`hazard-evidence`)**           | **Passed (Live)**      | Signed upload URLs (`201`) for JPEG/PNG/WebP; `PUT` binary upload (`200`); PDF & 11 MiB rejected (`400`); unauthenticated object fetch blocked (`!= 200`); 300s signed download URL returned `200`.                                                                                      |
| **Report Submission & Privacy**           | **Passed (Live)**      | `POST /api/v1/reports` → `201` (`pending_review`); excluded from `GET /api/v1/hazards` until moderator approval.                                                                                                                                                                         |
| **Moderation, Merge & Transitions**       | **Passed (Live)**      | Queue (`200`), approve `new_hazard` (`200`), duplicate approval (`409`), 150m PostGIS `ST_DWithin` duplicate detection & `link_existing` (`200`), `verified` → `resolved` (`200`), resolved excluded from public (`404`), invalid `resolved` → `verified` blocked by DB trigger (`400`). |
| **Community Confirmations**               | **Passed (Live)**      | `POST /api/v1/hazards/:id/confirmations` → `201`; hazard remained `unconfirmed` (does not auto-verify).                                                                                                                                                                                  |
| **PostGIS `bbox` & Radius Discovery**     | **Passed (Live)**      | `GET /api/v1/hazards?bbox=...` (`200`) and `?lat=...&lng=...&radiusMeters=500` (`200`) returned snapped `public_location` with no `exact_location` or `reporter_id`.                                                                                                                     |
| **Notifications**                         | **Passed (Live)**      | `GET /api/v1/notifications` (`200`, `unreadCount >= 1`), `PATCH /:id/read` (`200`).                                                                                                                                                                                                      |
| **Frontend Server Routes**                | **Passed (Live HTTP)** | `next start` on `localhost:3000` returned `200` on `/`, `/map`, `/auth/login`, `/auth/register`, `/report`, `/dashboard`, `/notifications`, `/moderation`, `/admin`.                                                                                                                     |
| **Interactive Browser / Google OAuth**    | **Not Tested**         | Interactive multi-viewport browser E2E & Google OAuth require live browser session + external Google Cloud credentials.                                                                                                                                                                  |

---

## 3. Application Code Corrections Made During RW-06B

1. **`backend/src/middleware/errorHandler.ts`:** Fixed cross-workspace `ZodError` detection (`err.name === "ZodError" && "issues" in err`) so `@roadwatch/shared` validation failures return `400 VALIDATION_ERROR` instead of `500`.
2. **`backend/src/modules/moderation/moderationRouter.ts`:** Added explicit PostgreSQL enum casts (`$1::public.hazard_lifecycle_status`, `$2::public.hazard_severity`) in `PATCH /hazards/:id/status` to resolve `42P08: inconsistent types deduced for parameter $1`.
3. **`backend/.env`:** Reconciled `SUPABASE_STORAGE_BUCKET=hazard-evidence`.
