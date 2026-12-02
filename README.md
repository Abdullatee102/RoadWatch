# RoadWatch

_See the road ahead. Understand the risk._

RoadWatch is a community-powered road-condition intelligence platform designed to help road users identify, report, verify, and monitor road hazards through location-based reports and supporting evidence.

## Initial Pilot Scope

The initial MVP pilot targets **Ogbomoso, Oyo State, Nigeria**, with an extensible geospatial architecture designed for future expansion across other cities and regions.

## Repository Structure

```text
RoadWatch/
├── frontend/               # Next.js (App Router) + React + TypeScript + Tailwind CSS
├── backend/                # Node.js + Express + TypeScript REST API
├── shared/                 # Shared TypeScript types, constants, and Zod validation
├── supabase/               # Supabase configuration, PostGIS migrations, and seed data
├── docs/                   # Architecture, brand, database/API, design, security, and test docs
├── .env.example            # Safe environment variable template
├── .gitignore
└── package.json            # npm workspaces root
```

## Technology Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, Mapbox, Firebase Web SDK
- **Backend:** Node.js, TypeScript, Express, Firebase Admin SDK, Brevo
- **Database & Storage:** Supabase PostgreSQL with PostGIS, Supabase Auth, Supabase Storage
- **Validation & Tooling:** Zod, ESLint, Prettier, npm workspaces

## Prerequisites

- **Node.js:** `>= 22.0.0` (verified with `v24.19.0`)
- **npm:** `>= 10.0.0` (verified with `11.17.0`)

## Installation

From the repository root:

```bash
npm install
```

## Environment Configuration

Environment files are split by runtime boundary:

- **Backend:** `backend/.env`
- **Frontend:** `frontend/.env.local`
- **Template:** `.env.example` (safe placeholders only)

See [Development Setup](docs/development/setup.md) for detailed placement and validation rules.

### Security Rules for Environment Variables

1. **Never** prefix backend-only secrets (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_PRIVATE_KEY`, `EMAIL_API_KEY`) with `NEXT_PUBLIC_`.
2. **Never** import backend environment files or server credentials into `apps/web`.
3. **Never** commit `.env`, `.env.local`, or Firebase service-account JSON files to Git.
4. Keep `.env.example` free of real credentials.

## Running the Applications

- **Run frontend (`@roadwatch/web`):**
  ```bash
  npm run dev:frontend
  ```
- **Run backend (`@roadwatch/api`):**
  ```bash
  npm run dev:backend
  ```

## Quality Checks & Builds

- **Type-check all workspaces:**
  ```bash
  npm run typecheck
  ```
- **Lint all workspaces:**
  ```bash
  npm run lint
  ```
- **Build all workspaces (`shared` → `api` → `web`):**
  ```bash
  npm run build
  ```
- **Format check:**
  ```bash
  npm run format:check
  ```

## Current Status & Upcoming Workstreams

- **RW-01:** Prototype audit & architecture assessment — _Completed_
- **RW-02:** Repository foundation, workspace initialization & environment configuration — _Completed_
- **RW-03 – RW-06:** Database design, PostGIS migrations, backend API, frontend MVP, Supabase SSR auth, and hosted DB initialization — _Completed_
- **RW-07 – RW-10:** End-to-end browser verification, production deployment hardening, and pilot rollout — _In Progress_

## Deployment

- **Frontend (Vercel):** [https://road-watch-ox42.vercel.app/](https://road-watch-ox42.vercel.app/)
  - **Vercel Root Directory:** `frontend` (build script automatically compiles `@roadwatch/shared` before `next build`).
  - **Vercel Environment Variables:** Set all `NEXT_PUBLIC_*` keys from `.env.example` with `NEXT_PUBLIC_APP_URL=https://road-watch-ox42.vercel.app` and `NEXT_PUBLIC_API_URL=https://roadwatch-1-2prf.onrender.com/api/v1`.
- **Backend (Render):** [https://roadwatch-1-2prf.onrender.com](https://roadwatch-1-2prf.onrender.com)
  - **Health Check:** `/health` (`/api/v1/health`)
  - **CORS (`CORS_ORIGIN`):** Include `https://road-watch-ox42.vercel.app` (and `http://localhost:3000` for local dev).
- **Supabase Auth (`URL Configuration`):** Add `https://road-watch-ox42.vercel.app` and `https://road-watch-ox42.vercel.app/auth/callback` to **Redirect URLs**.
- **Google OAuth:** Add `https://road-watch-ox42.vercel.app` to **Authorized JavaScript origins** in Google Cloud Console.
