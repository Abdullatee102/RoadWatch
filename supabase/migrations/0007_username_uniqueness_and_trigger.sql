-- ============================================================================
-- Migration: 0007_username_uniqueness_and_trigger.sql
-- Purpose: Harden public.handle_new_user() to normalize, validate, and store
--          optional usernames from auth.users metadata while preserving
--          existing NULL usernames, display_name fallbacks, and default
--          registered_user role assignment.
-- Note:    public.profiles already enforces lowercase-only format via
--          chk_profiles_username_format (^[a-z0-9_]{3,30}$) and uniqueness via
--          profiles_username_key (UNIQUE (username)), so an additional
--          lower(username) index would be redundant.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  default_role_id uuid;
  initial_display_name text;
  raw_username text;
  normalized_username text;
BEGIN
  initial_display_name := COALESCE(
    NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(pg_catalog.split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'RoadWatch User'
  );

  raw_username := NULLIF(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'username', '')), '');

  IF raw_username IS NULL THEN
    normalized_username := NULL;
  ELSE
    normalized_username := pg_catalog.lower(raw_username);

    IF normalized_username !~ '^[a-z0-9_]{3,30}$' THEN
      RAISE EXCEPTION 'Invalid username format: use 3-30 lowercase letters, numbers, or underscores'
        USING ERRCODE = '22023';
    END IF;

    IF normalized_username IN (
      'admin',
      'administrator',
      'super_administrator',
      'superadmin',
      'moderator',
      'mod',
      'staff',
      'support',
      'help',
      'root',
      'system',
      'api',
      'roadwatch',
      'official',
      'security',
      'null',
      'undefined'
    ) THEN
      RAISE EXCEPTION 'This username is reserved'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, display_name, username)
  VALUES (NEW.id, initial_display_name, normalized_username)
  ON CONFLICT (id) DO NOTHING;

  SELECT r.id INTO default_role_id
  FROM public.roles r
  WHERE r.slug = 'registered_user'
  LIMIT 1;

  IF default_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (NEW.id, default_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
