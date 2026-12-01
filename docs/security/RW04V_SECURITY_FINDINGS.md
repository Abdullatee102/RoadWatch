# RoadWatch — RW-04V Security Findings & Compensating Controls

---

## 1. Service-Role & `pg.Pool` RLS Bypass Boundary

All backend database queries in `services/api` execute via `pg.Pool` (`DATABASE_URL`, connecting as the `postgres` role) and `supabaseAdmin` (`SUPABASE_SERVICE_ROLE_KEY`, used exclusively in `storageService.ts`). **Both bypass PostgreSQL Row Level Security.**

### Compensating Server-Side Authorization Controls

| Operation                    | Bypassed RLS                                                            | Compensating Server-Side Control                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `/me/*`, `/notifications/*`  | `profiles`, `hazard_reports`, `contributor_points`, `notifications`     | `requireAuth` (JWKS `sub`) + `loadRbac` (`account_status = 'active'`) + explicit `WHERE user_id = $1` / `reporter_id = $1`          |
| `/reports/*`                 | `hazard_reports`, `hazard_evidence`, `storage.objects`                  | `requireAuth` + `storagePath.startsWith(userId + '/')` + `verifyObjectExists()` + server-set `moderation_status = 'pending_review'` |
| `/hazards/*` (public)        | `hazards`, `hazard_evidence`                                            | Queries `public.public_hazards_view` only (never `exact_location` or `reporter_id`); 300s signed URLs for approved evidence only    |
| `/hazards/:id/confirmations` | `hazard_confirmations`, `hazards`                                       | `requireAuth` + checks hazard is in `public_hazards_view` + deactivates prior active confirmation for `(hazard_id, user_id)`        |
| `/moderation/*`              | `hazards`, `hazard_reports`, `moderation_actions`, `contributor_points` | `requireModeratorOrAbove` + `withTransaction` + `FOR UPDATE` + DB transition triggers (`P0001`) + idempotent `action_key`           |
| `/admin/*`                   | `user_roles`, `hazard_categories`, `platform_config`                    | `requireAdminOrAbove` + `requirePermission` + blocks `targetUserId === actorId` + restricts `super_administrator` assignment        |

---

## 2. Critical Findings & Resolutions

1. **Resolved — Express 4 Runtime / Express 5 Types Mismatch:** Downgraded `@types/express` from `^5.0.0` to `^4.17.21` to match `express@^4.21.2`.
2. **Verified — Transaction Atomicity:** `withTransaction()` uses `pg.Pool` `BEGIN`/`COMMIT`/`ROLLBACK`; no multi-request PostgREST split-transaction risk exists.
3. **Verified — No Secret Leaks:** No service-role keys, DB credentials, or stack traces are exposed in API responses or `apps/web`.
4. **Open Risk — Live RLS & Storage Policies Unexecuted:** Must be verified against local `supabase start` before production deployment.
