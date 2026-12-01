# RoadWatch — API Authentication

Implemented in `services/api/src/middleware/auth.ts`.

- **Sole Identity Provider:** Supabase Auth (`SUPABASE_URL`, `SUPABASE_JWKS_URL`).
- **Verification Mechanism:** `jose` `createRemoteJWKSet` + `jwtVerify`:
  - Extracts `Authorization: Bearer <jwt>`.
  - Validates signature against Supabase JWKS (supports `ES256` and `RS256` with automatic key rotation).
  - Enforces `issuer = <SUPABASE_URL>/auth/v1`, `audience = "authenticated"`, and `exp`.
  - Extracts `sub` as `req.auth.userId` (never trusts user IDs or role claims from request bodies/headers).
- **Error Responses:** Missing, malformed, expired (`TOKEN_EXPIRED`), or invalid-claims (`INVALID_TOKEN_CLAIMS`) tokens return `401 Unauthorized`.
