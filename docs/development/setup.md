# Development Setup & Workspace Conventions

## Workspace Layout

RoadWatch uses **npm workspaces** coordinated from the root `package.json`:

- `@roadwatch/web` (`frontend/`) — Next.js public web application and protected moderation/admin routes.
- `@roadwatch/api` (`backend/`) — Node.js + Express REST API service.
- `@roadwatch/shared` (`shared/`) — Shared constants, types, and Zod validation schemas.

## Environment File Placement

| Workspace                   | File Path             | Visibility                                  |
| :-------------------------- | :-------------------- | :------------------------------------------ |
| Backend (`@roadwatch/api`)  | `backend/.env`        | Server-only (never exposed to browser)      |
| Frontend (`@roadwatch/web`) | `frontend/.env.local` | Browser-safe `NEXT_PUBLIC_*` variables only |
| Template (tracked in Git)   | `.env.example`        | Safe placeholders only                      |

Both `backend/src/config/env.ts` and `frontend/src/lib/env.ts` validate required variables at startup/build time using Zod without printing secret values in error output.

## Asset Directories

- `frontend/public/images/hazard-categories/` — Five supplied hazard category photographs.
- `frontend/public/branding/` — Approved _Horizon Sightline_ SVG logo variations.
- `frontend/public/icons/` — App icons.
