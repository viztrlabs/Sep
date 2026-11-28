-- ============================================================================
-- Migration 0006: Phase 02 Security & Permission-Aware RLS Hardening
-- ============================================================================
-- STATUS: AUTHORED FOR STAGING REVIEW ONLY — DO NOT APPLY WITHOUT:
--   1. Dedicated staging Supabase environment isolation confirmation
--   2. Live read-only Stage 2 staging database baseline inspection
--   3. Explicit stakeholder approval for staging execution
--   (Production application is strictly NOT authorized in Phase 02.)
--
-- Baseline schema compatibility:
--   Migrations 0001–0005 + 20261126_vr_sessions_realtime.sql ONLY.
--   Zero Phase 03 domain schema changes are introduced.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Permission-Aware Project RBAC & Storage Path Helper Functions
--    (Recursion-safe SECURITY DEFINER with locked search_path = public)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.project_member_role(target_project_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT pm.member_role
      FROM public.project_memberships pm
      WHERE pm.project_id = target_project_id
        AND pm.user_id = auth.uid()
      LIMIT 1
    ),
    (
      SELECT CASE
        WHEN p.created_by = auth.uid() THEN 'owner'
        WHEN p.client_id = auth.uid() THEN 'client'
        ELSE NULL
      END
      FROM public.projects p
      WHERE p.id = target_project_id
      LIMIT 1
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.has_project_permission(
  target_project_id UUID,
  required_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_global_role TEXT;
  v_member_role TEXT;
  v_action TEXT;
BEGIN
  IF target_project_id IS NULL OR required_permission IS NULL THEN
    RETURN FALSE;
  END IF;

  v_global_role := public.current_user_role();

  -- Platform admins retain full project governance permissions
  IF v_global_role IN ('super_admin', 'admin') THEN
    RETURN TRUE;
  END IF;

  -- Normalize action suffix (e.g. 'assets.write' -> 'write', 'experiences.publish' -> 'publish')
  v_action := LOWER(SPLIT_PART(required_permission, '.', 2));
  IF v_action = '' THEN
    v_action := LOWER(required_permission);
  END IF;

  -- Read-only global roles (client, viewer, public) may NEVER write, delete, or publish
  IF v_global_role IN ('client', 'viewer', 'public') THEN
    IF v_action = 'read' THEN
      RETURN public.is_project_member(target_project_id);
    END IF;
    RETURN FALSE;
  END IF;

  -- Non-admin staff ('editor', 'team') MUST hold explicit membership on this project
  IF v_global_role NOT IN ('editor', 'team') THEN
    RETURN FALSE;
  END IF;

  v_member_role := public.project_member_role(target_project_id);
  IF v_member_role IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Project-level read-only membership overrides global staff role (least privilege)
  IF v_member_role IN ('client', 'viewer') THEN
    RETURN v_action = 'read';
  END IF;

  IF v_action = 'read' THEN
    RETURN TRUE;
  ELSIF v_action = 'write' THEN
    RETURN v_member_role IN ('owner', 'lead', 'editor', 'team');
  ELSIF v_action = 'publish' THEN
    RETURN v_member_role IN ('owner', 'lead', 'editor');
  ELSIF v_action = 'delete' THEN
    RETURN v_member_role IN ('owner', 'lead');
  END IF;

  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.extract_storage_project_id(object_name TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_matches TEXT[];
BEGIN
  IF object_name IS NULL THEN
    RETURN NULL;
  END IF;

  v_matches := regexp_match(
    object_name,
    '^projects/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/'
  );

  IF v_matches IS NULL OR array_length(v_matches, 1) < 1 THEN
    RETURN NULL;
  END IF;

  RETURN v_matches[1]::UUID;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

-- Tighten function execution grants across 0001, 0002, and 0006 helpers
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin_or_above() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_project_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.project_member_role(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_project_permission(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.extract_storage_project_id(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_or_above() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_project_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.project_member_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_project_permission(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.extract_storage_project_id(TEXT) TO anon, authenticated;

-- ============================================================================
-- 2. Experiences (split SELECT / INSERT / UPDATE / DELETE; deny client/viewer writes)
-- ============================================================================

DROP POLICY IF EXISTS experiences_staff_write ON public.experiences;

DROP POLICY IF EXISTS experiences_insert_authorized ON public.experiences;
CREATE POLICY experiences_insert_authorized ON public.experiences
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_or_above()
    OR (
      CASE
        WHEN status = 'published' THEN public.has_project_permission(project_id, 'experiences.publish')
        ELSE public.has_project_permission(project_id, 'experiences.write')
      END
    )
  );

DROP POLICY IF EXISTS experiences_update_authorized ON public.experiences;
CREATE POLICY experiences_update_authorized ON public.experiences
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'experiences.write')
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (
      CASE
        WHEN status = 'published' THEN public.has_project_permission(project_id, 'experiences.publish')
        ELSE public.has_project_permission(project_id, 'experiences.write')
      END
    )
  );

DROP POLICY IF EXISTS experiences_delete_authorized ON public.experiences;
CREATE POLICY experiences_delete_authorized ON public.experiences
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'experiences.delete')
  );

-- ============================================================================
-- 3. Experience Configs (project-scoped via parent experiences.project_id)
-- ============================================================================

DROP POLICY IF EXISTS experience_configs_staff_write ON public.experience_configs;

DROP POLICY IF EXISTS experience_configs_insert_authorized ON public.experience_configs;
CREATE POLICY experience_configs_insert_authorized ON public.experience_configs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_configs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  );

DROP POLICY IF EXISTS experience_configs_update_authorized ON public.experience_configs;
CREATE POLICY experience_configs_update_authorized ON public.experience_configs
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_configs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_configs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  );

DROP POLICY IF EXISTS experience_configs_delete_authorized ON public.experience_configs;
CREATE POLICY experience_configs_delete_authorized ON public.experience_configs
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_configs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.delete')
        )
    )
  );

-- ============================================================================
-- 4. Experience Versions (project-scoped SELECT/INSERT/UPDATE/DELETE)
-- ============================================================================

DROP POLICY IF EXISTS experience_versions_read ON public.experience_versions;
DROP POLICY IF EXISTS experience_versions_write ON public.experience_versions;

DROP POLICY IF EXISTS experience_versions_select_authorized ON public.experience_versions;
CREATE POLICY experience_versions_select_authorized ON public.experience_versions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_versions.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.read')
        )
    )
  );

DROP POLICY IF EXISTS experience_versions_insert_authorized ON public.experience_versions;
CREATE POLICY experience_versions_insert_authorized ON public.experience_versions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_versions.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  );

DROP POLICY IF EXISTS experience_versions_update_authorized ON public.experience_versions;
CREATE POLICY experience_versions_update_authorized ON public.experience_versions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_versions.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_versions.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.write')
        )
    )
  );

DROP POLICY IF EXISTS experience_versions_delete_authorized ON public.experience_versions;
CREATE POLICY experience_versions_delete_authorized ON public.experience_versions
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_versions.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.delete')
        )
    )
  );

-- ============================================================================
-- 5. Publish Jobs (project-scoped via experiences.project_id)
-- ============================================================================

DROP POLICY IF EXISTS publish_jobs_staff ON public.publish_jobs;

DROP POLICY IF EXISTS publish_jobs_select_authorized ON public.publish_jobs;
CREATE POLICY publish_jobs_select_authorized ON public.publish_jobs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = publish_jobs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.read')
        )
    )
  );

DROP POLICY IF EXISTS publish_jobs_insert_authorized ON public.publish_jobs;
CREATE POLICY publish_jobs_insert_authorized ON public.publish_jobs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = publish_jobs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.publish')
        )
    )
  );

DROP POLICY IF EXISTS publish_jobs_update_authorized ON public.publish_jobs;
CREATE POLICY publish_jobs_update_authorized ON public.publish_jobs
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = publish_jobs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.publish')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = publish_jobs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.publish')
        )
    )
  );

DROP POLICY IF EXISTS publish_jobs_delete_authorized ON public.publish_jobs;
CREATE POLICY publish_jobs_delete_authorized ON public.publish_jobs
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = publish_jobs.experience_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(e.project_id, 'experiences.delete')
        )
    )
  );

-- ============================================================================
-- 6. Assets (project-scoped permission-aware INSERT / UPDATE / DELETE)
-- ============================================================================

DROP POLICY IF EXISTS assets_staff_write ON public.assets;

DROP POLICY IF EXISTS assets_insert_authorized ON public.assets;
CREATE POLICY assets_insert_authorized ON public.assets
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_or_above()
    OR (
      project_id IS NOT NULL
      AND public.has_project_permission(project_id, 'assets.write')
    )
    OR (
      project_id IS NULL
      AND public.is_staff()
      AND uploaded_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS assets_update_authorized ON public.assets;
CREATE POLICY assets_update_authorized ON public.assets
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR (
      project_id IS NOT NULL
      AND public.has_project_permission(project_id, 'assets.write')
    )
    OR (
      project_id IS NULL
      AND public.is_staff()
      AND uploaded_by = auth.uid()
    )
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (
      project_id IS NOT NULL
      AND public.has_project_permission(project_id, 'assets.write')
    )
    OR (
      project_id IS NULL
      AND public.is_staff()
      AND uploaded_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS assets_delete_authorized ON public.assets;
CREATE POLICY assets_delete_authorized ON public.assets
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR (
      project_id IS NOT NULL
      AND public.has_project_permission(project_id, 'assets.delete')
    )
    OR (
      project_id IS NULL
      AND public.is_staff()
      AND uploaded_by = auth.uid()
    )
  );

-- ============================================================================
-- 7. Tours, Tour Scenes, Tour Hotspots & VizSplat Captures (project-scoped)
-- ============================================================================

DROP POLICY IF EXISTS tours_staff_write ON public.tours;

DROP POLICY IF EXISTS tours_insert_authorized ON public.tours;
CREATE POLICY tours_insert_authorized ON public.tours
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'tours.write')
  );

DROP POLICY IF EXISTS tours_update_authorized ON public.tours;
CREATE POLICY tours_update_authorized ON public.tours
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'tours.write')
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'tours.write')
  );

DROP POLICY IF EXISTS tours_delete_authorized ON public.tours;
CREATE POLICY tours_delete_authorized ON public.tours
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'tours.delete')
  );

DROP POLICY IF EXISTS tour_scenes_staff_write ON public.tour_scenes;

DROP POLICY IF EXISTS tour_scenes_insert_authorized ON public.tour_scenes;
CREATE POLICY tour_scenes_insert_authorized ON public.tour_scenes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_scenes.tour_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  );

DROP POLICY IF EXISTS tour_scenes_update_authorized ON public.tour_scenes;
CREATE POLICY tour_scenes_update_authorized ON public.tour_scenes
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_scenes.tour_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_scenes.tour_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  );

DROP POLICY IF EXISTS tour_scenes_delete_authorized ON public.tour_scenes;
CREATE POLICY tour_scenes_delete_authorized ON public.tour_scenes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_scenes.tour_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.delete')
        )
    )
  );

DROP POLICY IF EXISTS tour_hotspots_staff_write ON public.tour_hotspots;

DROP POLICY IF EXISTS tour_hotspots_insert_authorized ON public.tour_hotspots;
CREATE POLICY tour_hotspots_insert_authorized ON public.tour_hotspots
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tour_scenes s
      JOIN public.tours t ON t.id = s.tour_id
      WHERE s.id = tour_hotspots.scene_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  );

DROP POLICY IF EXISTS tour_hotspots_update_authorized ON public.tour_hotspots;
CREATE POLICY tour_hotspots_update_authorized ON public.tour_hotspots
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tour_scenes s
      JOIN public.tours t ON t.id = s.tour_id
      WHERE s.id = tour_hotspots.scene_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tour_scenes s
      JOIN public.tours t ON t.id = s.tour_id
      WHERE s.id = tour_hotspots.scene_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.write')
        )
    )
  );

DROP POLICY IF EXISTS tour_hotspots_delete_authorized ON public.tour_hotspots;
CREATE POLICY tour_hotspots_delete_authorized ON public.tour_hotspots
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tour_scenes s
      JOIN public.tours t ON t.id = s.tour_id
      WHERE s.id = tour_hotspots.scene_id
        AND (
          public.is_admin_or_above()
          OR public.has_project_permission(t.project_id, 'tours.delete')
        )
    )
  );

DROP POLICY IF EXISTS splat_captures_staff_write ON public.splat_captures;

DROP POLICY IF EXISTS splat_captures_insert_authorized ON public.splat_captures;
CREATE POLICY splat_captures_insert_authorized ON public.splat_captures
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'splats.write')
  );

DROP POLICY IF EXISTS splat_captures_update_authorized ON public.splat_captures;
CREATE POLICY splat_captures_update_authorized ON public.splat_captures
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'splats.write')
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'splats.write')
  );

DROP POLICY IF EXISTS splat_captures_delete_authorized ON public.splat_captures;
CREATE POLICY splat_captures_delete_authorized ON public.splat_captures
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR public.has_project_permission(project_id, 'splats.delete')
  );

-- ============================================================================
-- 8. Storage Object Policies (project-path & user-folder scoped; no cross-project access)
-- ============================================================================

DROP POLICY IF EXISTS storage_public_staff_write ON storage.objects;
DROP POLICY IF EXISTS storage_private_staff_admin ON storage.objects;

-- viztr-public write/delete scoped to project permissions (or admin for global marketing paths)
DROP POLICY IF EXISTS storage_public_insert_authorized ON storage.objects;
CREATE POLICY storage_public_insert_authorized ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'viztr-public'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
    )
  );

DROP POLICY IF EXISTS storage_public_update_authorized ON storage.objects;
CREATE POLICY storage_public_update_authorized ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'viztr-public'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
    )
  )
  WITH CHECK (
    bucket_id = 'viztr-public'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
    )
  );

DROP POLICY IF EXISTS storage_public_delete_authorized ON storage.objects;
CREATE POLICY storage_public_delete_authorized ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'viztr-public'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.delete')
      )
    )
  );

-- viztr-private read/insert/update/delete strictly scoped by project membership/permissions or own user folder
DROP POLICY IF EXISTS storage_private_select_authorized ON storage.objects;
CREATE POLICY storage_private_select_authorized ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'viztr-private'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.read')
      )
      OR (
        SPLIT_PART(name, '/', 1) = 'users'
        AND SPLIT_PART(name, '/', 2) = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS storage_private_insert_authorized ON storage.objects;
CREATE POLICY storage_private_insert_authorized ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'viztr-private'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
      OR (
        SPLIT_PART(name, '/', 1) = 'users'
        AND SPLIT_PART(name, '/', 2) = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS storage_private_update_authorized ON storage.objects;
CREATE POLICY storage_private_update_authorized ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'viztr-private'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
      OR (
        SPLIT_PART(name, '/', 1) = 'users'
        AND SPLIT_PART(name, '/', 2) = auth.uid()::text
      )
    )
  )
  WITH CHECK (
    bucket_id = 'viztr-private'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.write')
      )
      OR (
        SPLIT_PART(name, '/', 1) = 'users'
        AND SPLIT_PART(name, '/', 2) = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS storage_private_delete_authorized ON storage.objects;
CREATE POLICY storage_private_delete_authorized ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'viztr-private'
    AND (
      public.is_admin_or_above()
      OR (
        public.extract_storage_project_id(name) IS NOT NULL
        AND public.has_project_permission(public.extract_storage_project_id(name), 'assets.delete')
      )
      OR (
        SPLIT_PART(name, '/', 1) = 'users'
        AND SPLIT_PART(name, '/', 2) = auth.uid()::text
      )
    )
  );

-- ============================================================================
-- 9. VR Sessions RLS Repair (replace broken JWT role claim check with is_admin_or_above())
-- ============================================================================

DROP POLICY IF EXISTS vr_sessions_select_own_or_admin ON public.vr_sessions;
CREATE POLICY vr_sessions_select_own_or_admin
  ON public.vr_sessions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid()::text = user_id
    OR public.is_admin_or_above()
  );

DROP POLICY IF EXISTS vr_sessions_update_own_or_admin ON public.vr_sessions;
CREATE POLICY vr_sessions_update_own_or_admin
  ON public.vr_sessions
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid()::text = user_id
    OR public.is_admin_or_above()
  )
  WITH CHECK (
    auth.uid()::text = user_id
    OR public.is_admin_or_above()
  );

DROP POLICY IF EXISTS vr_sessions_delete_admin ON public.vr_sessions;
CREATE POLICY vr_sessions_delete_admin
  ON public.vr_sessions
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_above());

COMMIT;
