-- ============================================================================
-- Migration: 0002_identity_and_rbac.sql
-- Purpose: User profiles linked to auth.users, separate roles/permissions/user_roles,
--          auto-provisioning trigger, and non-recursive RBAC helper functions.
-- ============================================================================

-- 1. User Profiles (no credentials stored here)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  username text UNIQUE,
  avatar_path text,
  bio text,
  account_status public.account_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_profiles_username_format CHECK (
    username IS NULL OR username ~ '^[a-z0-9_]{3,30}$'
  )
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Roles
CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  description text NOT NULL,
  hierarchy_level integer NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Permissions
CREATE TABLE public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Role-Permission Mapping
CREATE TABLE public.role_permissions (
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

-- 5. User Role Assignments (separate from profiles to prevent privilege escalation)
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_user_roles_active
  ON public.user_roles (user_id, role_id)
  WHERE revoked_at IS NULL;

CREATE INDEX idx_user_roles_user_active
  ON public.user_roles (user_id)
  WHERE revoked_at IS NULL;

-- 6. Non-recursive SECURITY DEFINER RBAC helpers (safe search_path)
CREATE OR REPLACE FUNCTION public.has_role(target_user_id uuid, role_slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = target_user_id
      AND ur.revoked_at IS NULL
      AND r.slug = role_slug
  );
$$;

CREATE OR REPLACE FUNCTION public.has_any_role(target_user_id uuid, role_slugs text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = target_user_id
      AND ur.revoked_at IS NULL
      AND r.slug = ANY(role_slugs)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_above(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_any_role(
    target_user_id,
    ARRAY['moderator', 'administrator', 'super_administrator']
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_above(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_any_role(
    target_user_id,
    ARRAY['administrator', 'super_administrator']
  );
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_any_role(uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_moderator_or_above(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin_or_above(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_moderator_or_above(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_above(uuid) TO authenticated, service_role;

-- 7. Auto-provision profile + default registered_user role on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  default_role_id uuid;
  initial_display_name text;
BEGIN
  initial_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'RoadWatch User'
  );

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, initial_display_name)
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

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 8. Prevent non-admin users from altering their own account_status
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin_or_above(auth.uid()) THEN
      RAISE EXCEPTION 'Only administrators may modify account_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_guard_sensitive
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_fields();
