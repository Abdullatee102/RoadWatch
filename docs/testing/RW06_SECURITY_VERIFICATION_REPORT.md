# RW-06 — Security Verification Report (Updated with RW-06B Live Results)

**Status:** Live RLS, Storage, JWT & RBAC Verified Against Local Supabase

---

## 1. Live PostgreSQL RLS Results (Non-Superuser Roles)

Tested directly against `127.0.0.1:54322` using `BEGIN` + `SET LOCAL ROLE anon` / `SET LOCAL ROLE authenticated` + `request.jwt.claims`:

- **`anon` Role:** `SELECT id FROM public.hazard_reports` returned `0` rows; `SELECT exact_location FROM public.hazards` threw a PostgreSQL permission error (blocked by column-level `REVOKE ALL` / selective `GRANT SELECT`).
- **`authenticated` Role (User A):** `SELECT id FROM public.profiles WHERE id = <userA>` returned `1` row; `WHERE id = <userB>` returned `0` rows; `INSERT INTO public.contributor_points` threw a PostgreSQL RLS error.

## 2. Live API Security & RBAC Results

- **JWT Verification:** Local Supabase JWKS (`http://127.0.0.1:54321/auth/v1/.well-known/jwks.json`) rejected missing/malformed tokens (`401`) and accepted valid local user JWTs (`200`).
- **Role Boundaries:** Ordinary `registered_user` received `403` on `/api/v1/moderation/reports`. `administrator` received `403` attempting self-role modification (`PATCH /admin/users/:self/roles`) and `403` attempting to assign `super_administrator`.
- **Storage Privacy:** Unauthenticated `GET` to `/storage/v1/object/hazard-evidence/...` failed (`!= 200`); backend-generated 300s signed download URL succeeded (`200`).
- **Geolocation Privacy:** Public `GET /api/v1/hazards` and `GET /api/v1/hazards/:id` returned snapped `public_location` only, with `exact_location` and `reporter_id` absent.
