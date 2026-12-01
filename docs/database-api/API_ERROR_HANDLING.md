# RoadWatch — API Error Handling & Rate Limiting

## Error Handling (`services/api/src/middleware/errorHandler.ts`)

- `AppError` subclasses map to explicit HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`).
- `ZodError` maps to `400 VALIDATION_ERROR` with sanitized field paths and messages.
- PostgreSQL error codes: `23505` → `409 CONFLICT`, `23503` → `400 INVALID_REFERENCE`, `P0001` → `400 INVALID_STATE_TRANSITION`.
- Unhandled errors return `500 INTERNAL_ERROR` without exposing SQL queries, stack traces, or secrets.
- Every response includes `X-Request-Id` for log correlation.

## Rate Limits (`services/api/src/middleware/rateLimit.ts`)

- **Global:** 300 requests / 15 min per IP
- **Report Submission (`POST /api/v1/reports`):** 15 requests / 15 min
- **Upload URLs (`POST /api/v1/reports/evidence/upload-url`):** 30 requests / 15 min
- **Confirmations (`POST /api/v1/hazards/:id/confirmations`):** 40 requests / 15 min
