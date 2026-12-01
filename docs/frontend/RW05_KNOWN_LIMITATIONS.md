# RoadWatch — RW-05 Known Limitations & Dependencies

1. **Google OAuth External Setup:** Login/Sign-up Google buttons use Supabase `signInWithOAuth({ provider: "google" })` + `/auth/callback`, which requires Google Cloud Console + Supabase Dashboard configuration (`docs/development/GOOGLE_OAUTH_SETUP.md`) before live testing.
2. **Supplied Category Image Note:** `bridge-structural-damage.jpg` (user-supplied `media_1796088307116_e34e04eb.jpg`) depicts a collapsed roadbed/embankment shoulder rather than a bridge deck specifically; preserved as supplied without substitution.
3. **Unapplied Schema Additions:** `profiles.primary_area` and `hazard_reports.landmark` remain unapplied in RW-03; `/report` prefixes optional landmark text into `description`, and `/dashboard` omits `primary_area` until a forward-only migration is approved.
4. **Ogbomoso Pilot Boundary & Reward Rules:** `platform_config.pilot_boundary` (`enforced: false`) and `reward_rules` await project-owner approval.
5. **Live Browser Visual Audit:** Automated Vitest/jsdom tests verified components and routes; live multi-viewport visual rendering against a running API + Mapbox token requires starting `dev:api` and `dev:web` with local/staging Supabase.
