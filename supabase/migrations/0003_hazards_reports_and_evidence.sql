-- ============================================================================
-- Migration: 0003_hazards_reports_and_evidence.sql
-- Purpose: Separate canonical physical hazards, individual user reports, and
--          photographic evidence metadata, with PostGIS spatial indexing and
--          server-side approximate public coordinate derivation.
-- ============================================================================

-- 1. Approximate public location helper (grid-snapping in meters)
-- Unverified/unapproved hazards use a coarse ~200m grid; verified hazards ~50m grid.
CREATE OR REPLACE FUNCTION public.compute_approximate_location(
  exact_loc extensions.geography,
  precision_meters integer DEFAULT 200
)
RETURNS extensions.geography
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
DECLARE
  geom extensions.geometry;
  lng double precision;
  lat double precision;
  step_deg double precision;
  approx_lng double precision;
  approx_lat double precision;
BEGIN
  IF exact_loc IS NULL THEN
    RETURN NULL;
  END IF;

  geom := exact_loc::extensions.geometry;
  lng := extensions.ST_X(geom);
  lat := extensions.ST_Y(geom);

  -- ~111,111 meters per degree of latitude
  step_deg := GREATEST(precision_meters, 25)::double precision / 111111.0;

  approx_lng := round(lng / step_deg) * step_deg;
  approx_lat := round(lat / step_deg) * step_deg;

  RETURN extensions.ST_SetSRID(extensions.ST_MakePoint(approx_lng, approx_lat), 4326)::extensions.geography;
END;
$$;

-- 2. Canonical Physical Hazards
CREATE TABLE public.hazards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.hazard_categories(id) ON DELETE RESTRICT,
  title text,
  description text NOT NULL,
  severity public.hazard_severity NOT NULL,
  lifecycle_status public.hazard_lifecycle_status NOT NULL DEFAULT 'unconfirmed',
  is_public boolean NOT NULL DEFAULT false,
  exact_location extensions.geography(Point, 4326) NOT NULL,
  public_location extensions.geography(Point, 4326),
  road_segment_id uuid, -- Reserved for future road-segment linkage
  confirmation_count integer NOT NULL DEFAULT 0 CHECK (confirmation_count >= 0),
  dispute_count integer NOT NULL DEFAULT 0 CHECK (dispute_count >= 0),
  first_reported_at timestamptz NOT NULL DEFAULT now(),
  last_confirmed_at timestamptz,
  verified_at timestamptz,
  resolved_at timestamptz,
  expired_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_hazards_updated_at
  BEFORE UPDATE ON public.hazards
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically derive/refresh public_location from exact_location
CREATE OR REPLACE FUNCTION public.sync_hazard_public_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  grid_meters integer;
BEGIN
  grid_meters := CASE
    WHEN NEW.lifecycle_status = 'verified' THEN 50
    ELSE 200
  END;

  NEW.public_location := public.compute_approximate_location(NEW.exact_location, grid_meters);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_hazards_sync_public_location
  BEFORE INSERT OR UPDATE OF exact_location, lifecycle_status ON public.hazards
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_hazard_public_location();

-- Spatial & Discovery Indexes on hazards
CREATE INDEX idx_hazards_exact_location_gist
  ON public.hazards USING GIST (exact_location);

CREATE INDEX idx_hazards_public_location_gist
  ON public.hazards USING GIST (public_location);

CREATE INDEX idx_hazards_public_discovery
  ON public.hazards (is_public, lifecycle_status, category_id, severity, updated_at DESC);

-- 3. Individual Hazard Reports (Observations)
CREATE TABLE public.hazard_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hazard_id uuid REFERENCES public.hazards(id) ON DELETE SET NULL,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.hazard_categories(id) ON DELETE RESTRICT,
  description text NOT NULL,
  suggested_severity public.hazard_severity NOT NULL,
  observed_location extensions.geography(Point, 4326) NOT NULL,
  location_accuracy_meters numeric(8, 2) CHECK (location_accuracy_meters IS NULL OR location_accuracy_meters >= 0),
  is_manual_location boolean NOT NULL DEFAULT false,
  moderation_status public.report_moderation_status NOT NULL DEFAULT 'pending_review',
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_hazard_reports_updated_at
  BEFORE UPDATE ON public.hazard_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_hazard_reports_observed_location_gist
  ON public.hazard_reports USING GIST (observed_location);

CREATE INDEX idx_hazard_reports_reporter
  ON public.hazard_reports (reporter_id, submitted_at DESC);

CREATE INDEX idx_hazard_reports_moderation_queue
  ON public.hazard_reports (moderation_status, submitted_at ASC);

CREATE INDEX idx_hazard_reports_hazard_id
  ON public.hazard_reports (hazard_id)
  WHERE hazard_id IS NOT NULL;

-- 4. Photographic Evidence Metadata (binary files live in Supabase Storage)
CREATE TABLE public.hazard_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.hazard_reports(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  storage_bucket text NOT NULL DEFAULT 'hazard-evidence',
  storage_path text NOT NULL UNIQUE,
  media_type text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_hazard_evidence_report_id
  ON public.hazard_evidence (report_id, created_at ASC);

CREATE INDEX idx_hazard_evidence_uploaded_by
  ON public.hazard_evidence (uploaded_by, created_at DESC);
