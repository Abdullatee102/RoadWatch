# RoadWatch — Evidence Upload Workflow (`hazard-evidence`)

Implemented in `services/api/src/services/storageService.ts` and `services/api/src/modules/reports/reportsRouter.ts`.

1. **Request Signed Upload URL:** Authenticated client calls `POST /api/v1/reports/evidence/upload-url` with `{ reportId, mediaType, fileSize, fileName }`.
   - Validated MIME types: `image/jpeg`, `image/png`, `image/webp`.
   - Max file size: `10485760` bytes (10 MiB).
   - Server generates path `{userId}/{reportId}/{uuid}.{ext}` (no arbitrary paths).
2. **Direct Upload to Private Bucket:** Client uploads binary to the returned `signedUrl` in Supabase Storage (`hazard-evidence`, `public = false`).
3. **Submit Report:** Client calls `POST /api/v1/reports` with `evidence[]`.
   - Server verifies each `storagePath` starts with `${userId}/` and exists in `hazard-evidence` before inserting `hazard_reports` and `hazard_evidence`.
4. **Controlled Read Access:** Public hazard details (`GET /api/v1/hazards/:id`) and moderator views generate short-lived signed read URLs (`300s` TTL) rather than permanent public URLs.
