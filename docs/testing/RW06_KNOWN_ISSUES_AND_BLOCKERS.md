# RW-06 — Known Issues & Blockers (Updated After RW-06B)

---

## 1. Resolved in RW-06B

- **Docker & Local Supabase:** Recovered and running (`127.0.0.1:54321` / `54322`).
- **Bucket Name Mismatch:** Reconciled `backend/.env` `SUPABASE_STORAGE_BUCKET=hazard-evidence`.
- **Cross-Workspace `ZodError` (`500` → `400`):** Fixed in `backend/src/middleware/errorHandler.ts`.
- **PostgreSQL Enum Cast (`42P08` → `200`/`400`):** Fixed in `backend/src/modules/moderation/moderationRouter.ts`.

---

## 2. Remaining Blockers & Owner Decisions

1. **Google OAuth External Setup:** Configure Google Cloud Console Client ID/Secret & Supabase Auth Dashboard provider (`docs/development/GOOGLE_OAUTH_SETUP.md`) before testing Google sign-in end-to-end.
2. **Ogbomoso Pilot Boundary GeoJSON:** `platform_config.pilot_boundary` remains `enforced: false, boundary_geojson: null` pending owner approval.
3. **Reward & Verification Thresholds:** `platform_config.reward_rules` and `verification_thresholds` await owner configuration.
4. **Optional Forward-Only Migration (`0007`):** `profiles.primary_area` and `hazard_reports.landmark` await approval.
5. **Interactive Browser Viewport Testing:** Live multi-viewport (320px–1440px) browser E2E testing against running frontend + backend remains to be executed interactively.
6. **Local vs. Remote `.env` Switching:** `backend/.env` and `frontend/.env.local` still store remote `izwoilxbwxeexupkjcgr.supabase.co` URLs by default; use local Supabase URLs when running local dev servers (`dev:frontend` / `dev:backend`).
