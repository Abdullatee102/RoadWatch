# RoadWatch — RW-05 Frontend Environment Configuration

Validated at startup/build by `apps/web/src/lib/env.ts` (Zod). All browser variables use the `NEXT_PUBLIC_` prefix; **zero backend secrets** are referenced in `apps/web`.

| Variable Name                          | Purpose                                                           |
| -------------------------------------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_NAME`                 | Application display name (`RoadWatch`)                            |
| `NEXT_PUBLIC_APP_URL`                  | Frontend origin URL                                               |
| `NEXT_PUBLIC_API_URL`                  | RW-04 backend API base URL (`/api/v1`)                            |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase root project URL                                         |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase browser-safe publishable/anon key                        |
| `NEXT_PUBLIC_MAPBOX_TOKEN`             | Mapbox GL JS public access token                                  |
| `NEXT_PUBLIC_FIREBASE_*`               | Preserved Firebase Web SDK / Push config (future FCM integration) |
| `NEXT_PUBLIC_SENTRY_DSN`               | Optional frontend error monitoring DSN                            |
