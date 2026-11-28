-- ============================================================================
-- Rollback Procedure for Migration 0006: Security & Permission-Aware RLS Hardening
-- ============================================================================
-- PURPOSE: Cleanly reverts Migration 0006 back to the exact Migration 0005 +
--          20261126_vr_sessions_realtime.sql policy baseline on staging if a
--          regression is discovered during verification.
-- NOTE:    Run ONLY inside a transaction on the target staging environment.
-- ============================================================================

BEGIN;

-- 1. Drop 0006 policies on experiences
DROP POLICY IF EXISTS experiences_insert_authorized ON public.experiences;
DROP POLICY IF EXISTS experiences_update_authorized ON public.experiences;
DROP POLICY IF EXISTS experiences_delete_authorized ON public.experiences;

CREATE POLICY experiences_staff_write ON public.experiences
  FOR ALL USING (
    public.is_admin_or_above()
    OR (public.is_staff() AND public.is_project_member(project_id))
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (public.is_staff() AND public.is_project_member(project_id))
  );

-- 2. Drop 0006 policies on experience_configs
DROP POLICY IF EXISTS experience_configs_insert_authorized ON public.experience_configs;
DROP POLICY IF EXISTS experience_configs_update_authorized ON public.experience_configs;
DROP POLICY IF EXISTS experience_configs_delete_authorized ON public.experience_configs;

CREATE POLICY experience_configs_staff_write ON public.experience_configs
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 3. Drop 0006 policies on experience_versions
DROP POLICY IF EXISTS experience_versions_select_authorized ON public.experience_versions;
DROP POLICY IF EXISTS experience_versions_insert_authorized ON public.experience_versions;
DROP POLICY IF EXISTS experience_versions_update_authorized ON public.experience_versions;
DROP POLICY IF EXISTS experience_versions_delete_authorized ON public.experience_versions;

CREATE POLICY experience_versions_read ON public.experience_versions
  FOR SELECT USING (public.is_staff());

CREATE POLICY experience_versions_write ON public.experience_versions
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 4. Drop 0006 policies on publish_jobs
DROP POLICY IF EXISTS publish_jobs_select_authorized ON public.publish_jobs;
DROP POLICY IF EXISTS publish_jobs_insert_authorized ON public.publish_jobs;
DROP POLICY IF EXISTS publish_jobs_update_authorized ON public.publish_jobs;
DROP POLICY IF EXISTS publish_jobs_delete_authorized ON public.publish_jobs;

CREATE POLICY publish_jobs_staff ON public.publish_jobs
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 5. Drop 0006 policies on assets
DROP POLICY IF EXISTS assets_insert_authorized ON public.assets;
DROP POLICY IF EXISTS assets_update_authorized ON public.assets;
DROP POLICY IF EXISTS assets_delete_authorized ON public.assets;

CREATE POLICY assets_staff_write ON public.assets
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 6. Drop 0006 policies on tours, tour_scenes, tour_hotspots, splat_captures
DROP POLICY IF EXISTS tours_insert_authorized ON public.tours;
DROP POLICY IF EXISTS tours_update_authorized ON public.tours;
DROP POLICY IF EXISTS tours_delete_authorized ON public.tours;

CREATE POLICY tours_staff_write ON public.tours
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS tour_scenes_insert_authorized ON public.tour_scenes;
DROP POLICY IF EXISTS tour_scenes_update_authorized ON public.tour_scenes;
DROP POLICY IF EXISTS tour_scenes_delete_authorized ON public.tour_scenes;

CREATE POLICY tour_scenes_staff_write ON public.tour_scenes
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS tour_hotspots_insert_authorized ON public.tour_hotspots;
DROP POLICY IF EXISTS tour_hotspots_update_authorized ON public.tour_hotspots;
DROP POLICY IF EXISTS tour_hotspots_delete_authorized ON public.tour_hotspots;

CREATE POLICY tour_hotspots_staff_write ON public.tour_hotspots
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS splat_captures_insert_authorized ON public.splat_captures;
DROP POLICY IF EXISTS splat_captures_update_authorized ON public.splat_captures;
DROP POLICY IF EXISTS splat_captures_delete_authorized ON public.splat_captures;

CREATE POLICY splat_captures_staff_write ON public.splat_captures
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 7. Restore 0005 storage.objects policies
DROP POLICY IF EXISTS storage_public_insert_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_public_update_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_public_delete_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_private_select_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_private_insert_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_private_update_authorized ON storage.objects;
DROP POLICY IF EXISTS storage_private_delete_authorized ON storage.objects;

CREATE POLICY storage_public_staff_write ON storage.objects
  FOR ALL USING (bucket_id = 'viztr-public' AND public.is_staff())
  WITH CHECK (bucket_id = 'viztr-public' AND public.is_staff());

CREATE POLICY storage_private_staff_admin ON storage.objects
  FOR ALL USING (bucket_id = 'viztr-private' AND public.is_staff())
  WITH CHECK (bucket_id = 'viztr-private' AND public.is_staff());

-- 8. Restore 20261126 vr_sessions policies
DROP POLICY IF EXISTS vr_sessions_select_own_or_admin ON public.vr_sessions;
DROP POLICY IF EXISTS vr_sessions_update_own_or_admin ON public.vr_sessions;
DROP POLICY IF EXISTS vr_sessions_delete_admin ON public.vr_sessions;

CREATE POLICY vr_sessions_select_own_or_admin
  ON public.vr_sessions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid()::text = user_id
    OR (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'service_role')
  );

CREATE POLICY vr_sessions_update_own_or_admin
  ON public.vr_sessions
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid()::text = user_id
    OR (auth.jwt() ->> 'role') IN ('super_admin', 'admin', 'service_role')
  );

-- 9. Drop 0006 helper functions
DROP FUNCTION IF EXISTS public.extract_storage_project_id(TEXT);
DROP FUNCTION IF EXISTS public.has_project_permission(UUID, TEXT);
DROP FUNCTION IF EXISTS public.project_member_role(UUID);

COMMIT;
