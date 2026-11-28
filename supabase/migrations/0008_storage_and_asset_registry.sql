-- ============================================================================
-- Migration 0008: Segregated Asset Registry & Profile Preferences Alignment
-- Extends public.assets for segregated storage buckets and adds user profile
-- preferences needed for full workspace sync.
-- ============================================================================

-- 1. Allow segregated buckets on public.assets
ALTER TABLE public.assets
  DROP CONSTRAINT IF EXISTS assets_bucket_id_check;

ALTER TABLE public.assets
  ADD CONSTRAINT assets_bucket_id_check
  CHECK (
    bucket_id IN (
      'viztr-private',
      'viztr-public',
      'viztr-masters',
      'viztr-derivatives',
      'viztr-tours'
    )
  );

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS project_service_id UUID REFERENCES public.project_services(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_assets_project_service ON public.assets (project_service_id);

-- 2. Extend public.profiles with non-privileged user preference columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS job_title TEXT,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"approvals":true,"deliverables":true,"meetings":true,"weeklyDigest":false}'::jsonb;

-- 3. Allow project members (clients) to read derivatives & tours for their own projects via signed URLs
DROP POLICY IF EXISTS storage_derivatives_member_read ON storage.objects;
CREATE POLICY storage_derivatives_member_read ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('viztr-derivatives', 'viztr-tours')
    AND (
      public.is_staff()
      OR (
        array_length(storage.foldername(name), 1) >= 1
        AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND public.is_project_member(((storage.foldername(name))[1])::uuid)
      )
    )
  );
