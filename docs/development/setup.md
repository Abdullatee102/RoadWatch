# Development Setup & Workspace Conventions

## Workspace Layout

RoadWatch uses **npm workspaces** coordinated from the root `package.json`:

- `@roadwatch/web` (`apps/web`) — Public web application and future protected admin routes.
- `@roadwatch/api` (`services/api`) — Backend REST API service.
- `@roadwatch/shared` (`packages/shared`) — Shared constants, types, and validation utilities.

## Environment File Placement

| Workspace                   | File Path             | Visibility                                  |
| :-------------------------- | :-------------------- | :------------------------------------------ |
| Backend (`@roadwatch/api`)  | `services/api/.env`   | Server-only (never exposed to browser)      |
| Frontend (`@roadwatch/web`) | `apps/web/.env.local` | Browser-safe `NEXT_PUBLIC_*` variables only |
| Template (tracked in Git)   | `.env.example`        | Safe placeholders only                      |

Both `services/api/src/config/env.ts` and `apps/web/src/lib/env.ts` validate required variables at startup/build time using Zod without printing secret values in error output.

## Dependency Placement Rules

- Install browser/UI packages in `apps/web`.
- Install server/admin SDKs (`express`, `firebase-admin`, etc.) in `services/api`.
- Install shared validation/types dependencies in `packages/shared`.
- Keep root `devDependencies` limited to repo-wide tooling (`typescript`, `prettier`).

## Asset Directories

- `apps/web/public/images/hazard-categories/` — Reserved for the five illustrative Nigerian-context hazard category images (to be added during the UI/UX design phase).
- `apps/web/public/icons/` and `apps/web/public/branding/` — Reserved for app icons and brand assets.
