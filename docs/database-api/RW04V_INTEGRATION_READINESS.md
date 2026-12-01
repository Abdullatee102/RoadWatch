# RoadWatch — RW-04V Frontend Integration Readiness

---

## 1. Integration Readiness Summary

- **Backend API (`/api/v1`):** **Ready for RW-05 frontend integration** against local/staging Supabase once Docker + Supabase CLI (or staging DB) is connected.
- **Google OAuth:** **Pending external configuration** (Google Cloud Console + Supabase Dashboard setup per `docs/development/GOOGLE_OAUTH_SETUP.md`).
- **Pilot Boundary & Reward Rules:** `platform_config.pilot_boundary` (`enforced: false`) and `platform_config.reward_rules` (`unset`) are safely handled without inventing coordinates or thresholds; points awards remain disabled until `reward_rules.approved_report_points` is configured.

---

## 2. Schema Gap Decisions (RW-D02 → RW-05)

1. **`profiles.primary_area` (User Dashboard):**
   - _Assessment:_ Optional for MVP; not required for core reporting/map/moderation, but present in Stitch's User Dashboard profile form.
   - _Decision:_ Do not misuse `bio` or `username`. If desired for RW-05, approve the proposed forward-only migration below.
2. **`hazard_reports.landmark` (Mobile Reporting Step 2):**
   - _Assessment:_ Helpful for Ogbomoso street/junction context alongside GPS coordinates.
   - _Decision:_ Do not silently discard it. Either append to `description` explicitly in the frontend or approve the proposed forward-only migration below.

### Proposed Forward-Only Migration (Unapplied — Requires Project-Owner Approval)

```sql
-- Proposed 0007_profile_area_and_report_landmark.sql (DO NOT APPLY WITHOUT APPROVAL)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS primary_area text;

ALTER TABLE public.hazard_reports
  ADD COLUMN IF NOT EXISTS landmark text;
```

---

## 3. Repository Organization Note

Application code and tooling are already separated by boundary:

- **Backend:** `services/api/` (`@roadwatch/api`)
- **Frontend:** `apps/web/` (`@roadwatch/web`)
- **Shared:** `packages/shared/` (`@roadwatch/shared`)
- **Database:** `supabase/`
- **Docs:** `docs/` (organized by `architecture/`, `brand/`, `database-api/`, `design/`, `development/`, `security/`, `testing-deployment/`)
  Root files (`package.json`, `tsconfig.base.json`, `.env.example`, `.gitignore`, `.prettierrc.json`) are required at the monorepo root for npm workspaces.
