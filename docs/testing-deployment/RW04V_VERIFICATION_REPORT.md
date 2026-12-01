# RoadWatch — RW-04V Verification Report

**Workstream:** RW-04V (Backend Security, Database & Integration Verification)  
**Scope:** Independent verification of `services/api`, `packages/shared`, `supabase/migrations/0001..0006`, and documentation.

---

## 1. Verification Scope & Environment Limitation

- **Inspected:** All backend modules (`services/api/src/`), `services/api/package.json`, `packages/shared/src/`, `supabase/migrations/0001..0006`, `supabase/seed.sql`, `.env.example`, and RW-04 docs.
- **Local Infrastructure Blocker:** `docker` and `supabase` CLI are **not installed** in this environment. Remote production database testing is prohibited. Therefore:
  - **Verified at runtime (HTTP + `jose` cryptography + mocked DB/storage):** 21 Vitest + Supertest tests (`api.test.ts` + `rw04v-hardening.test.ts`), `tsc`, `eslint`, `prettier`, and `next build`.
  - **Verified by static inspection only (not runtime-executed against live PostgreSQL):** Live PostgreSQL RLS policies, PostGIS spatial execution, Storage bucket enforcement, and PostgreSQL trigger execution.

---

## 2. Database & Transaction Integrity Results

- **Moderator Approval Atomicity:** **Verified (Code & Mocked Rollback).** `services/api/src/config/db.ts` uses `pg.Pool` (`BEGIN` / `COMMIT` / `ROLLBACK`) via `withTransaction()`. Moderator approval (`POST /moderation/reports/:id/approve`) locks the report with `FOR UPDATE`, creates/links `hazards`, updates `hazard_reports`, writes `moderation_actions`, writes `hazard_status_history`, awards idempotent `contributor_points`, and inserts `notifications` inside **one PostgreSQL ACID transaction** (not split PostgREST requests).
- **Idempotency & Constraints:** `contributor_points` uses `ON CONFLICT (user_id, action_key) DO NOTHING`; `hazard_reports` approval rejects non-`pending_review`/`disputed` rows with `409 Conflict`.
- **Live PostgreSQL Execution:** **Untested (Blocked by missing Docker/Supabase CLI).**

---

## 3. RLS, Storage & PostGIS Results

- **RLS Policies (`0005`):** Static audit confirms RLS enabled on all 16 tables, 30 table policies, non-recursive `SECURITY DEFINER` helpers, and column-level `REVOKE ALL` / `GRANT SELECT` excluding `hazards.exact_location` for `anon` and `authenticated`. **Live RLS execution: Untested (Blocked).**
- **Storage (`0006` + `storageService.ts`):** Private `hazard-evidence` bucket, `{userId}/{reportId}/{uuid}.{ext}` path enforcement, JPEG/PNG/WebP + 10 MiB limit, object existence verification before report creation, and 300s signed read URLs. **Live bucket upload/delete: Untested (Blocked).**
- **PostGIS (`hazardsRouter.ts` + `moderationRouter.ts`):** Parameterized `ST_MakeEnvelope`/`ST_Intersects`, `ST_DWithin`, and `ST_Covers` over `public_hazards_view` (`security_invoker = true`, excluding `resolved`/`expired` and `exact_location`). **Live spatial query execution: Untested (Blocked).**

---

## 4. Authentication, RBAC & Dependency Hardening

- **Express Type Discrepancy Resolved:** `services/api` had `express@^4.21.2` (`4.22.3` installed) paired with `@types/express@^5.0.0` (`5.0.6`). Aligned `@types/express` to `^4.17.21` without an unnecessary major-version upgrade.
- **JWT & RBAC:** Verified with real `jose` ES256 keypair tests: rejects missing, malformed, expired, invalid-issuer, invalid-audience tokens (`401`); rejects suspended accounts (`403 ACCOUNT_INACTIVE`); enforces `registered_user`, `trusted_contributor`, `moderator`, `administrator`, `super_administrator` boundaries; blocks self-promotion.

---

## 5. Automated Test Results (21/21 Passed)

- `services/api/src/__tests__/api.test.ts`: **15/15 passed**
- `services/api/src/__tests__/rw04v-hardening.test.ts`: **6/6 passed** (suspended account, trusted contributor, 409 duplicate approval, `P0001` transition mapping, transaction rollback, super-admin role assignment)
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`: **All Passed**

---

## 6. Remaining Blockers to Complete Local Runtime Verification

1. Install **Docker Desktop** and **Supabase CLI** (`winget install Supabase.CLI` or Scoop/npm global).
2. Run `supabase start` and `supabase db reset` to execute `0001`–`0006` + `seed.sql` locally.
3. Run live integration tests against local PostgreSQL (`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres`).
