# RoadWatch — Google OAuth Setup Guide (Supabase Auth)

> **Status:** Configuration guide for project owner / RW-05 frontend integration. Not yet enabled or end-to-end tested against remote Supabase.

## 1. Google Cloud Console Configuration

1. Create or select a Google Cloud project for RoadWatch.
2. Configure the **OAuth consent screen** (External, app name `RoadWatch`, authorized domain).
3. Create an **OAuth 2.0 Client ID** (Web application):
   - **Authorized JavaScript origins:** `http://localhost:3000` (dev) and production web URL.
   - **Authorized redirect URI:** `https://izwoilxbwxeexupkjcgr.supabase.co/auth/v1/callback`

## 2. Supabase Dashboard Configuration

1. Go to **Authentication → Providers → Google** and enable it.
2. Paste the Google **Client ID** and **Client Secret** (keep secrets in Supabase Dashboard only, never in frontend code).
3. Under **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000` (dev) / production URL.
   - **Redirect URLs:** `http://localhost:3000/auth/callback` and production `/auth/callback`.

## 3. Frontend & Database Behavior (RW-05)

- Frontend initiates `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: ".../auth/callback" } })` using **PKCE** flow.
- First-time Google sign-in inserts into `auth.users`, firing `on_auth_user_created` (`0002_identity_and_rbac.sql`) to auto-create `public.profiles` and assign `registered_user`.
- Subsequent API calls pass the Supabase session `access_token` as `Authorization: Bearer <token>` to `services/api`.
