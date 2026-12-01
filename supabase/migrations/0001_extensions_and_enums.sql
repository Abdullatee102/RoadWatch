-- ============================================================================
-- Migration: 0001_extensions_and_enums.sql
-- Purpose: Enable PostGIS & cryptographic extensions, define core domain enums,
--          and create configurable lookup/platform tables.
-- ============================================================================

-- 1. Extensions
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 2. Core Enums
CREATE TYPE public.account_status AS ENUM (
  'active',
  'suspended',
  'deactivated'
);

CREATE TYPE public.hazard_severity AS ENUM (
  'low',
  'moderate',
  'high'
);

CREATE TYPE public.hazard_lifecycle_status AS ENUM (
  'unconfirmed',
  'corroborated',
  'verified',
  'disputed',
  'resolved',
  'expired'
);

CREATE TYPE public.report_moderation_status AS ENUM (
  'pending_review',
  'approved',
  'rejected',
  'disputed'
);

CREATE TYPE public.confirmation_type AS ENUM (
  'confirm_exists',
  'dispute_inaccurate',
  'report_resolved'
);

CREATE TYPE public.moderation_action_type AS ENUM (
  'approve_report',
  'reject_report',
  'mark_report_disputed',
  'link_report_to_hazard',
  'adjust_severity',
  'verify_hazard',
  'dispute_hazard',
  'resolve_hazard',
  'expire_hazard',
  'reopen_hazard'
);

CREATE TYPE public.device_platform AS ENUM (
  'web',
  'android',
  'ios'
);

CREATE TYPE public.notification_channel AS ENUM (
  'in_app',
  'push',
  'email'
);

-- 3. Generic updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 4. Configurable Hazard Categories
CREATE TABLE public.hazard_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  description text NOT NULL,
  icon_name text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_hazard_categories_updated_at
  BEFORE UPDATE ON public.hazard_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Configurable Platform Settings (thresholds, limits, pilot boundaries)
CREATE TABLE public.platform_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text NOT NULL,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_platform_config_updated_at
  BEFORE UPDATE ON public.platform_config
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
