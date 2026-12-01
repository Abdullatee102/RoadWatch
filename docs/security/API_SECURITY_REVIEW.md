# RoadWatch — API Security Review (RW-04)

- **Authentication:** Supabase JWKS (`jose`) validates signature, `iss`, `aud`, `exp`, and `sub`. No custom password auth or Firebase Auth.
- **Authorization:** Database-backed RBAC (`user_roles` + `roles` + `role_permissions`), inactive-account blocking, and strict self-promotion prevention.
- **Geolocation Privacy:** Public `/hazards` queries `public_hazards_view` (`public_location` only); `exact_location` and `reporter_id` are never returned in public responses.
- **Storage Security:** Private `hazard-evidence` bucket, `{userId}/{reportId}/{uuid}.{ext}` path enforcement, MIME/size limits, and short-lived signed read URLs.
- **Service Role Boundary:** `supabaseAdmin` (`SUPABASE_SERVICE_ROLE_KEY`) is isolated to `services/api` and used strictly after JWT + RBAC + Zod validation.
- **Abuse & Idempotency:** Express rate limiters, `helmet()` security headers, `1mb` JSON body limit, sanitized error responses, and `ON CONFLICT (user_id, action_key) DO NOTHING` on `contributor_points`.
