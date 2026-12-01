# RoadWatch — Entity Relationships

## Core Architectural Separation: Hazard vs. Report

RoadWatch strictly separates a **canonical physical hazard** (`public.hazards`) from **individual user reports** (`public.hazard_reports`):

- **Physical Hazard (`hazards`):** Represents one real-world road condition (e.g., a pothole or flooded section). It holds the canonical severity, lifecycle status (`unconfirmed` → `corroborated` → `verified` / `disputed` / `resolved` / `expired`), `exact_location`, and derived `public_location`.
- **Individual Report (`hazard_reports`):** Represents one user's observation at a point in time, with their own `description`, `suggested_severity`, `observed_location`, and `moderation_status` (`pending_review`, `approved`, `rejected`, `disputed`).
- **Evidence (`hazard_evidence`):** Attached to a specific `hazard_reports` row (1 report → N photos). Multiple reports linked to the same hazard preserve all original observations and photos.
- **Confirmations (`hazard_confirmations`):** Independent community feedback attached to the canonical `hazards` record (1 active confirmation per user per hazard).

## ER Diagram

```mermaid
erDiagram
    profiles ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_in
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : granted_to

    hazard_categories ||--o{ hazards : categorizes
    hazard_categories ||--o{ hazard_reports : categorizes

    hazards ||--o{ hazard_reports : aggregates
    profiles ||--o{ hazard_reports : submits
    hazard_reports ||--o{ hazard_evidence : contains
    profiles ||--o{ hazard_evidence : uploads

    hazards ||--o{ hazard_confirmations : receives
    profiles ||--o{ hazard_confirmations : casts

    hazards ||--o{ hazard_status_history : tracks
    profiles ||--o{ moderation_actions : performs
    hazard_reports ||--o{ moderation_actions : subject_of
    hazards ||--o{ moderation_actions : subject_of

    profiles ||--o{ contributor_points : earns
    profiles ||--o{ notifications : receives
    profiles ||--o{ device_tokens : registers
```
