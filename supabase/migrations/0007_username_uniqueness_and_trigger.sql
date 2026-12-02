-- ============================================================================
-- Migration: 0007_username_uniqueness_and_trigger.sql
-- Purpose: Normalize and propagate optional username from auth.users metadata
--          in handle_new_user() while preserving existing NULL usernames and
--          non-unique display_name compatibility.
-- Note:    public.profiles already enforces lowercase-only format via
--          chk_profiles_username_format (^[a-z0-9_]{3,30}$) and uniqueness via
--          profiles_username_key (UNIQUE (username)), so an additional
--          lower(username) index would be redundant.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  default_role_id uuid;
  initial_display_name text;
  raw_username text;
  normalized_username text;
BEGIN
  initial_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'RoadWatch User'
  );

  raw_username := NULLIF(lower(trim(COALESCE(NEW.raw_user_meta_data ->> 'username', ''))), '');
  IF raw_username IS NOT NULL
     AND raw_username ~ '^[a-z0-9_]{3,30}$'
     AND raw_username NOT IN (
       'admin', 'administrator', 'super_administrator', 'superadmin',
       'moderator', 'mod', 'staff', 'support', 'help', 'root',
       'system', 'api', 'roadwatch', 'official', 'security', 'null', 'undefined'
     ) THEN
    normalized_username := raw_username;
  ELSE
    normalized_username := NULL;
  END IF;

  INSERT INTO public.profiles (id, display_name, username)
  VALUES (NEW.id, initial_display_name, normalized_username)
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO default_role_id
  FROM public.roles
  WHERE slug = 'registered_user'
  LIMIT 1;

  IF default_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (NEW.id, default_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
