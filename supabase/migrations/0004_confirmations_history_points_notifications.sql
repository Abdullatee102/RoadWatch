-- ============================================================================
-- Migration: 0004_confirmations_history_points_notifications.sql
-- Purpose: Community confirmations, hazard/report lifecycle audit tables,
--          state-transition guards, contributor points ledger, notifications,
--          and device tokens.
-- ============================================================================

-- 1. Community Confirmations & Disputes
CREATE TABLE public.hazard_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hazard_id uuid NOT NULL REFERENCES public.hazards(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  confirmation_type public.confirmation_type NOT NULL,
  comment text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_hazard_confirmations_updated_at
  BEFORE UPDATE ON public.hazard_confirmations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent duplicate active confirmations from the same user for the same hazard
CREATE UNIQUE INDEX uq_hazard_confirmations_active_user
  ON public.hazard_confirmations (hazard_id, user_id)
  WHERE is_active = true;

CREATE INDEX idx_hazard_confirmations_hazard
  ON public.hazard_confirmations (hazard_id, created_at DESC);

-- 2. Hazard Lifecycle Status History
CREATE TABLE public.hazard_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hazard_id uuid NOT NULL REFERENCES public.hazards(id) ON DELETE CASCADE,
  previous_status public.hazard_lifecycle_status,
  new_status public.hazard_lifecycle_status NOT NULL,
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_hazard_status_history_hazard
  ON public.hazard_status_history (hazard_id, created_at DESC);

-- 3. Moderation Actions Audit Trail
CREATE TABLE public.moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.hazard_reports(id) ON DELETE SET NULL,
  hazard_id uuid REFERENCES public.hazards(id) ON DELETE SET NULL,
  moderator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action_type public.moderation_action_type NOT NULL,
  previous_value jsonb,
  new_value jsonb,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_moderation_target_present CHECK (
    report_id IS NOT NULL OR hazard_id IS NOT NULL
  )
);

CREATE INDEX idx_moderation_actions_report
  ON public.moderation_actions (report_id, created_at DESC)
  WHERE report_id IS NOT NULL;

CREATE INDEX idx_moderation_actions_hazard
  ON public.moderation_actions (hazard_id, created_at DESC)
  WHERE hazard_id IS NOT NULL;

CREATE INDEX idx_moderation_actions_moderator
  ON public.moderation_actions (moderator_id, created_at DESC);

-- 4. Contributor Points Ledger (append-only transaction log)
CREATE TABLE public.contributor_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points_delta integer NOT NULL CHECK (points_delta <> 0),
  reason text NOT NULL,
  action_key text NOT NULL,
  related_report_id uuid REFERENCES public.hazard_reports(id) ON DELETE SET NULL,
  related_hazard_id uuid REFERENCES public.hazards(id) ON DELETE SET NULL,
  awarded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotency: prevent duplicate point awards for the same qualifying action
CREATE UNIQUE INDEX uq_contributor_points_idempotency
  ON public.contributor_points (user_id, action_key);

CREATE INDEX idx_contributor_points_user
  ON public.contributor_points (user_id, created_at DESC);

-- 5. In-App Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  related_entity_type text,
  related_entity_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

-- 6. Device Tokens (for future FCM push notifications)
CREATE TABLE public.device_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token text NOT NULL,
  platform public.device_platform NOT NULL DEFAULT 'web',
  is_active boolean NOT NULL DEFAULT true,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_device_tokens_user_token UNIQUE (user_id, token)
);

CREATE TRIGGER trg_device_tokens_updated_at
  BEFORE UPDATE ON public.device_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_device_tokens_user_active
  ON public.device_tokens (user_id)
  WHERE is_active = true;

-- 7. Lifecycle State-Transition Guards
CREATE OR REPLACE FUNCTION public.validate_report_moderation_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.moderation_status = OLD.moderation_status THEN
    RETURN NEW;
  END IF;

  -- Allowed report moderation transitions:
  -- pending_review -> approved | rejected | disputed
  -- approved -> disputed
  -- disputed -> approved | rejected
  -- rejected -> pending_review (re-opened by moderator/admin only)
  IF (OLD.moderation_status = 'pending_review' AND NEW.moderation_status IN ('approved', 'rejected', 'disputed'))
     OR (OLD.moderation_status = 'approved' AND NEW.moderation_status = 'disputed')
     OR (OLD.moderation_status = 'disputed' AND NEW.moderation_status IN ('approved', 'rejected'))
     OR (OLD.moderation_status = 'rejected' AND NEW.moderation_status = 'pending_review')
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid report moderation transition from % to %',
    OLD.moderation_status, NEW.moderation_status;
END;
$$;

CREATE TRIGGER trg_hazard_reports_validate_transition
  BEFORE UPDATE OF moderation_status ON public.hazard_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_report_moderation_transition();

CREATE OR REPLACE FUNCTION public.validate_hazard_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.lifecycle_status = OLD.lifecycle_status THEN
    RETURN NEW;
  END IF;

  -- Allowed physical hazard lifecycle transitions:
  -- unconfirmed  -> corroborated | verified | disputed | expired
  -- corroborated -> verified | disputed | resolved | expired
  -- verified     -> disputed | resolved | expired
  -- disputed     -> unconfirmed | corroborated | verified | resolved | expired
  -- resolved     -> disputed | unconfirmed (reopened if hazard recurs)
  -- expired      -> unconfirmed | corroborated (reopened by new confirmed report)
  IF (OLD.lifecycle_status = 'unconfirmed' AND NEW.lifecycle_status IN ('corroborated', 'verified', 'disputed', 'expired'))
     OR (OLD.lifecycle_status = 'corroborated' AND NEW.lifecycle_status IN ('verified', 'disputed', 'resolved', 'expired'))
     OR (OLD.lifecycle_status = 'verified' AND NEW.lifecycle_status IN ('disputed', 'resolved', 'expired'))
     OR (OLD.lifecycle_status = 'disputed' AND NEW.lifecycle_status IN ('unconfirmed', 'corroborated', 'verified', 'resolved', 'expired'))
     OR (OLD.lifecycle_status = 'resolved' AND NEW.lifecycle_status IN ('disputed', 'unconfirmed'))
     OR (OLD.lifecycle_status = 'expired' AND NEW.lifecycle_status IN ('unconfirmed', 'corroborated'))
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid hazard lifecycle transition from % to %',
    OLD.lifecycle_status, NEW.lifecycle_status;
END;
$$;

CREATE TRIGGER trg_hazards_validate_transition
  BEFORE UPDATE OF lifecycle_status ON public.hazards
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_hazard_status_transition();
