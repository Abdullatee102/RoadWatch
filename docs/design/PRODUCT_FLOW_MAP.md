# RoadWatch — Product Flow Map

Maps all core MVP user journeys against the Stitch screens, Supabase Auth, and RW-03 database architecture.

---

## 1. Guest Discovery

1. Guest lands on **Public Landing Page** → clicks `Explore road conditions` or `Explore map`.
2. Navigates to **Hazard Discovery Map** (`/map`).
3. Frontend fetches active categories (`hazard_categories`) and public hazards (`public_hazards_view` — `is_public = true`, `lifecycle_status NOT IN ('resolved', 'expired')`, approximate `public_location` only).
4. Guest filters by category/severity/recency or searches Ogbomoso corridors → clicks a pin → opens **Hazard Detail Page** (`/hazards/[id]`) showing approximate area, verified/corroborated status, and photos (via controlled signed URLs).
5. Attempting to report or confirm prompts sign-in.

## 2. Registration & Sign-In (Email/Password + Google OAuth)

1. User opens **Authentication** (`/auth/login` or `/auth/register`).
2. **Email/Password:** Submits to Supabase Auth (`signUp` with email verification, or `signInWithPassword`).
3. **Google OAuth:** Clicks `Continue with Google` → `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '/auth/callback' } })` → PKCE code exchange in `/auth/callback`.
4. On first sign-in, Postgres trigger `on_auth_user_created` auto-creates `public.profiles` and assigns `registered_user` in `public.user_roles`.
5. If `display_name` is incomplete or user wants to set profile details, redirect to **User Dashboard** (`/dashboard`) profile setup; otherwise redirect to intended destination.

## 3. Submit a Hazard Report & Upload Evidence (5-Step Flow)

1. Authenticated user clicks `Report hazard` (`/report`).
2. **Step 1 — Category:** Selects one of the 5 active categories from `hazard_categories`.
3. **Step 2 — Location:** Captures browser GPS (`observed_location` + `location_accuracy_meters`) or manually adjusts pin (`is_manual_location = true`). Validated against Ogbomoso pilot boundary (when `pilot_boundary.enforced = true`).
4. **Step 3 — Photos:** Uploads 1–5 images (`image/jpeg`, `image/png`, `image/webp`, `<= 10 MiB` each) to private `hazard-evidence` bucket at `{user_id}/{report_id}/{filename}` with per-file progress and retry on failure.
5. **Step 4 — Details & Severity:** Enters description (`10–2000` chars) and `suggested_severity` (`low` | `moderate` | `high`).
6. **Step 5 — Review & Submit:** Calls backend `POST /api/v1/reports` (inserts `hazard_reports` with `moderation_status = 'pending_review'` and `hazard_evidence` metadata) → creates in-app/email submission confirmation → redirects to **User Dashboard** showing `Pending review` status.

## 4. View Approved Hazard & Confirm / Dispute / Resolution Feedback

1. User opens **Hazard Detail Page** (`/hazards/[id]`).
2. Views canonical `hazards` metadata, `hazard_status_history` timeline, and approved `hazard_evidence` photos.
3. Authenticated user clicks:
   - `Confirm hazard is still present` (`confirm_exists`),
   - `Dispute` (`dispute_inaccurate`), or
   - `Mark as resolved / repaired` (`report_resolved`).
4. Calls `POST /api/v1/hazards/:id/confirmations` → upserts/deactivates prior confirmation so each user has at most 1 active confirmation per hazard (`uq_hazard_confirmations_active_user`).
5. **Resolution claims** do not auto-resolve the hazard; they surface in the **Moderator Dashboard** for human review.

## 5. Contributor Activity & Notifications

1. User opens **User Dashboard** (`/dashboard`) → views `hazard_reports` list (`pending_review`, `approved`, `rejected`, `disputed`), `contributor_points` ledger sum/history, and updates `display_name` / `username` / `bio`.
2. User opens **Notifications Centre** (`/notifications`) → views `notifications` ordered by `created_at DESC`, marks individual or all as read.

## 6. Moderator Review & Governance

1. Authorized `moderator` / `administrator` / `super_administrator` opens **Moderator Dashboard** (`/moderation`).
2. Views `pending_review` and `disputed` `hazard_reports`, inspects `observed_location` (exact coordinates), full-res `hazard_evidence`, and nearby `hazards` via PostGIS `ST_DWithin` duplicate check.
3. Moderator chooses:
   - **Approve as new hazard:** Creates canonical `hazards` (`is_public = true`, `lifecycle_status = 'unconfirmed'`), sets report `approved`, logs `moderation_actions`, awards `contributor_points` via backend ledger, notifies reporter.
   - **Approve & merge into existing hazard:** Links `report.hazard_id = existing_hazard_id`, preserves original report & evidence, updates `hazards` if appropriate, logs `moderation_actions`, awards points.
   - **Adjust severity / Verify / Resolve / Dispute:** Updates `hazards.severity` or `lifecycle_status` (enforced by DB transition triggers), appends `hazard_status_history` and `moderation_actions`.
   - **Reject:** Sets `moderation_status = 'rejected'` with required `rejection_reason`, logs `moderation_actions`, notifies reporter.
