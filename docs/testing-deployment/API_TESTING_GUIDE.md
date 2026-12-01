# RoadWatch — API Testing Guide

## Automated Unit & Integration Tests (Mocked DB/Storage + Real `jose` JWT)

Run from the repository root:

```bash
npm test
```

Or inside `services/api`:

```bash
npm --workspace=@roadwatch/api run test
```

Tests in `services/api/src/__tests__/api.test.ts` verify JWT validation (using `jose` ES256 keypairs), RBAC, self-promotion blocks, report/evidence validation, public discovery privacy, confirmations, moderation approval, and notification ownership.

## Runtime Database Verification (Requires Docker + Supabase CLI)

When Docker Desktop and Supabase CLI are installed locally:

```bash
supabase start
supabase db reset
```

Then run `services/api` (`npm run dev:api`) against the local PostgreSQL instance to verify PostGIS spatial queries, triggers, and RLS policies end-to-end.
