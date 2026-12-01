# RoadWatch — RW-05 Frontend Implementation

## Architecture (`apps/web`)

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4.
- **Fonts & Icons:** `Plus Jakarta Sans` + `JetBrains Mono` (`next/font/google`) and `Lucide` (`lucide-react`).
- **Themes:** `ThemeProvider` (`light` | `dark` | `system`) persisted in `localStorage` with an inline head script preventing FOUC.
- **Auth:** `AuthProvider` backed by Supabase Auth PKCE (`@supabase/supabase-js`) + `GET /api/v1/me` for DB-backed roles and permissions.
- **API Integration:** Centralized `apiRequest()` in `src/lib/apiClient.ts` with Bearer token injection, timeout/abort support, and typed `ApiClientError`.
- **Mapbox:** `HazardMap` (`mapbox-gl`) with light/dark style switching, Ogbomoso centering (`8.1333, 4.2436`), discovery pins, and draggable manual pin picker.
- **Supplied Category Images:** Stored under `apps/web/public/images/hazard-categories/` and mapped via `src/lib/categoryAssets.ts`.
