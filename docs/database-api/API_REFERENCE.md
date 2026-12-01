# RoadWatch — API Reference (`/api/v1`)

Base URL: `http://localhost:5000` (configured via `PORT` and `API_PREFIX=/api/v1`).

## Response Envelope

- **Success:** `{ "success": true, "data": ..., "meta"?: { "page": 1, "limit": 20, "total": 0, "totalPages": 1 } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ..., "requestId": "..." } }`

## Endpoints

| Method           | Path                                     | Auth                                         | Description                                                                                       |
| ---------------- | ---------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GET`            | `/health`, `/api/v1/health`              | Public                                       | Service health check                                                                              |
| `GET`            | `/api/v1/categories`                     | Public (optional admin `includeInactive`)    | Active hazard categories from `hazard_categories`                                                 |
| `GET`            | `/api/v1/hazards`                        | Public                                       | Paginated active approved hazards (`public_hazards_view`, PostGIS `bbox`/`ST_DWithin`)            |
| `GET`            | `/api/v1/hazards/:id`                    | Public                                       | Public hazard detail, `hazard_status_history`, signed approved evidence URLs                      |
| `GET`            | `/api/v1/hazards/:id/confirmations`      | Public / Optional JWT                        | Confirmation summary + caller's active confirmation                                               |
| `POST`           | `/api/v1/hazards/:id/confirmations`      | Authenticated                                | Submit/update active confirmation (`confirm_exists` \| `dispute_inaccurate` \| `report_resolved`) |
| `GET`            | `/api/v1/me`                             | Authenticated                                | Own profile, active roles, permissions, unread notification count                                 |
| `GET`            | `/api/v1/me/profile`                     | Authenticated                                | Own `profiles` row                                                                                |
| `PATCH`          | `/api/v1/me/profile`                     | Authenticated                                | Update `displayName`, `username`, `bio`, `avatarPath`                                             |
| `GET`            | `/api/v1/me/reports`                     | Authenticated                                | Paginated own `hazard_reports`                                                                    |
| `GET`            | `/api/v1/me/points`                      | Authenticated                                | Points balance + `contributor_points` ledger                                                      |
| `POST`           | `/api/v1/reports/evidence/upload-url`    | Authenticated                                | Short-lived signed upload URL for `hazard-evidence`                                               |
| `POST`           | `/api/v1/reports`                        | Authenticated                                | Submit `pending_review` report + verified evidence metadata                                       |
| `GET`            | `/api/v1/notifications`                  | Authenticated                                | Paginated own notifications + `unreadCount`                                                       |
| `PATCH`          | `/api/v1/notifications/:id/read`         | Authenticated                                | Mark own notification read                                                                        |
| `POST`           | `/api/v1/notifications/read-all`         | Authenticated                                | Mark all own unread notifications read                                                            |
| `GET`            | `/api/v1/moderation/reports`             | `moderator`+                                 | Moderation queue (`pending_review`, `disputed`, etc.) with exact coords                           |
| `GET`            | `/api/v1/moderation/reports/:id`         | `moderator`+                                 | Report detail, full-res signed evidence, PostGIS 150m duplicate candidates                        |
| `POST`           | `/api/v1/moderation/reports/:id/approve` | `moderator`+                                 | Approve as `new_hazard` or `link_existing`, audit, idempotent points, notify                      |
| `POST`           | `/api/v1/moderation/reports/:id/reject`  | `moderator`+                                 | Reject report with reason, audit, notify                                                          |
| `POST`           | `/api/v1/moderation/reports/:id/dispute` | `moderator`+                                 | Mark report disputed, audit                                                                       |
| `PATCH`          | `/api/v1/moderation/hazards/:id/status`  | `moderator`+                                 | Update hazard `lifecycle_status`/`severity`, append history & audit                               |
| `GET`            | `/api/v1/admin/users`                    | `administrator`+ (`admin:manage_users`)      | Paginated user list + active roles                                                                |
| `PATCH`          | `/api/v1/admin/users/:id/roles`          | `administrator`+ (`admin:manage_users`)      | Assign role (blocks self-change; `super_administrator` requires `super_administrator`)            |
| `POST` / `PATCH` | `/api/v1/admin/categories` / `/:id`      | `administrator`+ (`admin:manage_categories`) | Create/update hazard categories                                                                   |
| `GET`            | `/api/v1/admin/config`                   | `administrator`+                             | Read `platform_config`                                                                            |
