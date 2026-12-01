# RoadWatch

_See the road ahead. Understand the risk._

RoadWatch is a community-powered road-condition intelligence platform designed to help road users identify, report, verify, and monitor road hazards through location-based reports and supporting evidence.

## Initial Pilot Scope

The initial MVP pilot targets **Ogbomoso, Oyo State, Nigeria**, with an extensible geospatial architecture designed for future expansion across other cities and regions.

## Repository Structure

```text
RoadWatch/
├── apps/
│   └── web/                # Next.js (App Router) + React + TypeScript + Tailwind CSS frontend
├── services/
│   └── api/                # Node.js + Express + TypeScript backend API
├── packages/
│   └── shared/             # Shared TypeScript types, constants, and validation helpers
├── supabase/               # Supabase configuration, migrations (RW-03+), and seed files
├── docs/                   # Product, brand, design, architecture, security, and setup docs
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

- **Backend:** `services/api/.env`
- **Frontend:** `apps/web/.env.local`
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
  npm run dev:web
  ```
- **Run backend (`@roadwatch/api`):**
  ```bash
  npm run dev:api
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
- **RW-03:** Database design, Supabase PostGIS integration, authentication & permissions — _Next_
- **RW-04 – RW-10:** Reporting, Mapbox discovery, verification/moderation, rewards, admin tools, notifications, testing & deployment
