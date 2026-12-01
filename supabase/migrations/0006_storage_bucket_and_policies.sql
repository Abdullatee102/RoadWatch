-- ============================================================================
-- Migration: 0006_storage_bucket_and_policies.sql
-- Purpose: Configure private Supabase Storage bucket for hazard evidence and
--          enforce path-based upload/access policies.
-- ============================================================================

-- 1. Create private bucket 'hazard-evidence' (10 MiB max, JPEG/PNG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hazard-evidence',
  'hazard-evidence',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage Object Policies
-- Path convention: {user_id}/{report_id}/{filename}

-- Allow authenticated users to upload only into their own {auth.uid()}/... path
CREATE POLICY hazard_evidence_storage_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'hazard-evidence'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow owners, moderators/admins, or viewers of approved public hazards to read objects
CREATE POLICY hazard_evidence_storage_select_scoped
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'hazard-evidence'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_moderator_or_above(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.hazard_evidence he
        JOIN public.hazard_reports hr ON hr.id = he.report_id
        JOIN public.hazards h ON h.id = hr.hazard_id
        WHERE he.storage_path = storage.objects.name
          AND hr.moderation_status = 'approved'
          AND h.is_public = true
          AND h.lifecycle_status NOT IN ('resolved', 'expired')
      )
    )
  );

-- Allow owners to delete only unreviewed/pending evidence they uploaded, or admins
CREATE POLICY hazard_evidence_storage_delete_own_pending
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'hazard-evidence'
    AND (
      public.is_admin_or_above(auth.uid())
      OR (
        (storage.foldername(name))[1] = auth.uid()::text
        AND NOT EXISTS (
          SELECT 1
          FROM public.hazard_evidence he
          JOIN public.hazard_reports hr ON hr.id = he.report_id
          WHERE he.storage_path = storage.objects.name
            AND hr.moderation_status <> 'pending_review'
        )
      )
    )
  );
