# RoadWatch — Geolocation & Privacy Architecture

## 1. Exact vs. Approximate Coordinates

- **`hazards.exact_location` (`extensions.geography(Point, 4326)`):** Stores the precise physical coordinates. Protected by **column-level `REVOKE ALL` / selective `GRANT SELECT`** so `anon` and ordinary `authenticated` roles cannot query `exact_location` directly.
- **`hazards.public_location` (`extensions.geography(Point, 4326)`):** Automatically computed server-side by `public.compute_approximate_location()` via trigger `trg_hazards_sync_public_location`:
  - **Coarse grid (~200 m)** when `lifecycle_status <> 'verified'`.
  - **Refined grid (~50 m)** when `lifecycle_status = 'verified'`.
- **`hazard_reports.observed_location`:** Visible only to the submitting reporter (`reporter_id = auth.uid()`) and authorized moderators/administrators.

## 2. Public Discovery Boundary

- Public map queries use `public.public_hazards_view` (`WITH (security_invoker = true)`), which:
  1. Exposes `public_location` only (never `exact_location`).
  2. Filters to `is_public = true AND lifecycle_status NOT IN ('resolved', 'expired')`.
  3. Excludes reporter identities (`reporter_id`, `display_name`, etc.).

## 3. Spatial Queries & Ogbomoso Pilot

- `GIST` indexes exist on `hazards.exact_location`, `hazards.public_location`, and `hazard_reports.observed_location` to support fast bounding-box and `ST_DWithin` proximity queries (duplicate detection and map viewport filtering).
- `platform_config` stores `pilot_boundary` (initially `enforced: false`, `boundary_geojson: null`) until the approved Ogbomoso boundary polygon is supplied.
