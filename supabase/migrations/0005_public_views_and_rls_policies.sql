-- ============================================================================
-- Migration: 0005_public_views_and_rls_policies.sql
-- Purpose: Enable Row Level Security across all exposed tables, enforce
--          column-level protection on exact_location, create security_invoker
--          public discovery view, and define granular RLS policies.
-- ============================================================================

-- 1. Enable RLS on all application tables
ALTER TABLE public.hazard_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hazard_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributor_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

-- 2. Column-level protection on public.hazards
-- Ensure anon and ordinary authenticated users can NEVER select exact_location directly.
REVOKE ALL ON public.hazards FROM anon, authenticated;
GRANT SELECT (
  id,
  category_id,
  title,
  description,
  severity,
  lifecycle_status,
  is_public,
  public_location,
  road_segment_id,
  confirmation_count,
  dispute_count,
  first_reported_at,
  last_confirmed_at,
  verified_at,
  resolved_at,
  expired_at,
  created_at,
  updated_at
) ON public.hazards TO anon, authenticated;

-- 3. Public Discovery View (security_invoker = true enforces caller's RLS)
CREATE OR REPLACE VIEW public.public_hazards_view
WITH (security_invoker = true)
AS
SELECT
  h.id,
  h.category_id,
  hc.slug AS category_slug,
  hc.name AS category_name,
  h.title,
  h.description,
  h.severity,
  h.lifecycle_status,
  h.public_location,
  h.confirmation_count,
  h.dispute_count,
  h.first_reported_at,
  h.last_confirmed_at,
  h.verified_at,
  h.updated_at
FROM public.hazards h
JOIN public.hazard_categories hc ON hc.id = h.category_id
WHERE h.is_public = true
  AND h.lifecycle_status NOT IN ('resolved', 'expired');

GRANT SELECT ON public.public_hazards_view TO anon, authenticated;

-- 4. Reference Tables: hazard_categories & platform_config
CREATE POLICY hazard_categories_public_read
  ON public.hazard_categories
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin_or_above(auth.uid()));

CREATE POLICY hazard_categories_admin_write
  ON public.hazard_categories
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_above(auth.uid()))
  WITH CHECK (public.is_admin_or_above(auth.uid()));

CREATE POLICY platform_config_public_read
  ON public.platform_config
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY platform_config_admin_write
  ON public.platform_config
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_above(auth.uid()))
  WITH CHECK (public.is_admin_or_above(auth.uid()));

-- 5. Profiles
CREATE POLICY profiles_select_own_or_staff
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_moderator_or_above(auth.uid())
  );

CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_admin_update
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_above(auth.uid()))
  WITH CHECK (public.is_admin_or_above(auth.uid()));

-- 6. Roles, Permissions & User Roles
CREATE POLICY roles_authenticated_read
  ON public.roles
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY permissions_authenticated_read
  ON public.permissions
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY role_permissions_authenticated_read
  ON public.role_permissions
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY user_roles_select_own_or_admin
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin_or_above(auth.uid())
  );

-- Only administrators/super_administrators may assign/revoke roles
-- (and super_administrator assignment should be restricted to super_administrator or service_role)
CREATE POLICY user_roles_admin_insert
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_or_above(auth.uid())
    AND user_id <> auth.uid()
  );

CREATE POLICY user_roles_admin_update
  ON public.user_roles
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above(auth.uid())
    AND user_id <> auth.uid()
  )
  WITH CHECK (
    public.is_admin_or_above(auth.uid())
    AND user_id <> auth.uid()
  );

-- 7. Canonical Hazards
CREATE POLICY hazards_public_select
  ON public.hazards
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_public = true AND lifecycle_status NOT IN ('resolved', 'expired'))
    OR public.is_moderator_or_above(auth.uid())
  );

CREATE POLICY hazards_moderator_update
  ON public.hazards
  FOR UPDATE
  TO authenticated
  USING (public.is_moderator_or_above(auth.uid()))
  WITH CHECK (public.is_moderator_or_above(auth.uid()));

-- 8. Individual Hazard Reports
CREATE POLICY hazard_reports_select_own_or_moderator
  ON public.hazard_reports
  FOR SELECT
  TO authenticated
  USING (
    reporter_id = auth.uid()
    OR public.is_moderator_or_above(auth.uid())
  );

CREATE POLICY hazard_reports_insert_own
  ON public.hazard_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reporter_id = auth.uid()
    AND moderation_status = 'pending_review'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

CREATE POLICY hazard_reports_moderator_update
  ON public.hazard_reports
  FOR UPDATE
  TO authenticated
  USING (public.is_moderator_or_above(auth.uid()))
  WITH CHECK (public.is_moderator_or_above(auth.uid()));

-- 9. Hazard Evidence
CREATE POLICY hazard_evidence_select_scoped
  ON public.hazard_evidence
  FOR SELECT
  TO anon, authenticated
  USING (
    uploaded_by = auth.uid()
    OR public.is_moderator_or_above(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.hazard_reports hr
      JOIN public.hazards h ON h.id = hr.hazard_id
      WHERE hr.id = hazard_evidence.report_id
        AND hr.moderation_status = 'approved'
        AND h.is_public = true
        AND h.lifecycle_status NOT IN ('resolved', 'expired')
    )
  );

CREATE POLICY hazard_evidence_insert_own
  ON public.hazard_evidence
  FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.hazard_reports hr
      WHERE hr.id = hazard_evidence.report_id
        AND hr.reporter_id = auth.uid()
    )
  );

-- 10. Community Confirmations
CREATE POLICY hazard_confirmations_select_scoped
  ON public.hazard_confirmations
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_moderator_or_above(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.hazards h
      WHERE h.id = hazard_confirmations.hazard_id
        AND h.is_public = true
    )
  );

CREATE POLICY hazard_confirmations_insert_own
  ON public.hazard_confirmations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.hazards h
      WHERE h.id = hazard_confirmations.hazard_id
        AND h.is_public = true
        AND h.lifecycle_status NOT IN ('resolved', 'expired')
    )
  );

CREATE POLICY hazard_confirmations_update_own
  ON public.hazard_confirmations
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 11. Audit Tables: hazard_status_history & moderation_actions
CREATE POLICY hazard_status_history_select_staff_or_public_hazard
  ON public.hazard_status_history
  FOR SELECT
  TO authenticated
  USING (
    public.is_moderator_or_above(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.hazards h
      WHERE h.id = hazard_status_history.hazard_id
        AND h.is_public = true
    )
  );

CREATE POLICY moderation_actions_select_staff
  ON public.moderation_actions
  FOR SELECT
  TO authenticated
  USING (public.is_moderator_or_above(auth.uid()));

CREATE POLICY moderation_actions_insert_staff
  ON public.moderation_actions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_moderator_or_above(auth.uid())
    AND moderator_id = auth.uid()
  );

-- 12. Contributor Points Ledger (read-only for owner/admin; writes via service_role only)
CREATE POLICY contributor_points_select_own_or_admin
  ON public.contributor_points
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin_or_above(auth.uid())
  );

-- 13. Notifications & Device Tokens
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY notifications_update_own_read
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY device_tokens_manage_own
  ON public.device_tokens
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
