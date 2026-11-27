-- ============================================================================
-- Migration 0005: Strict Row Level Security (RLS) & Supabase Storage Buckets
-- ============================================================================

-- 1. Enable RLS across all application tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publish_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ga4_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_hotspots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.splat_captures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 2. Profiles (no self-role escalation!)
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin_or_above());

DROP POLICY IF EXISTS profiles_update_self_safe ON public.profiles;
CREATE POLICY profiles_update_self_safe ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS profiles_super_admin_all ON public.profiles;
CREATE POLICY profiles_super_admin_all ON public.profiles
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 3. Audit logs (Super Admin read only; writes via service role / staff insert)
DROP POLICY IF EXISTS audit_logs_super_admin_select ON public.audit_logs;
CREATE POLICY audit_logs_super_admin_select ON public.audit_logs
  FOR SELECT USING (public.is_super_admin());

DROP POLICY IF EXISTS audit_logs_staff_insert ON public.audit_logs;
CREATE POLICY audit_logs_staff_insert ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_staff());

-- 4. Service Catalog (public read active; Super Admin manage)
DROP POLICY IF EXISTS service_catalog_public_read ON public.service_catalog;
CREATE POLICY service_catalog_public_read ON public.service_catalog
  FOR SELECT USING (is_active = TRUE OR public.is_admin_or_above());

DROP POLICY IF EXISTS service_catalog_admin_manage ON public.service_catalog;
CREATE POLICY service_catalog_admin_manage ON public.service_catalog
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 5. Projects & Project Memberships (strict tenant isolation: Client A cannot read Client B)
DROP POLICY IF EXISTS projects_tenant_select ON public.projects;
CREATE POLICY projects_tenant_select ON public.projects
  FOR SELECT USING (
    public.is_admin_or_above()
    OR public.is_project_member(id)
  );

DROP POLICY IF EXISTS projects_admin_write ON public.projects;
CREATE POLICY projects_admin_write ON public.projects
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS memberships_select ON public.project_memberships;
CREATE POLICY memberships_select ON public.project_memberships
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin_or_above());

DROP POLICY IF EXISTS memberships_admin_manage ON public.project_memberships;
CREATE POLICY memberships_admin_manage ON public.project_memberships
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 6. Experiences, Versions, Configs, Publish Jobs
DROP POLICY IF EXISTS experiences_read ON public.experiences;
CREATE POLICY experiences_read ON public.experiences
  FOR SELECT USING (
    (status = 'published' AND visibility IN ('public', 'unlisted'))
    OR public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS experiences_staff_write ON public.experiences;
CREATE POLICY experiences_staff_write ON public.experiences
  FOR ALL USING (
    public.is_admin_or_above()
    OR (public.is_staff() AND public.is_project_member(project_id))
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (public.is_staff() AND public.is_project_member(project_id))
  );

DROP POLICY IF EXISTS experience_configs_read ON public.experience_configs;
CREATE POLICY experience_configs_read ON public.experience_configs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.experiences e
      WHERE e.id = experience_configs.experience_id
        AND (
          (e.status = 'published' AND e.visibility IN ('public', 'unlisted'))
          OR public.is_admin_or_above()
          OR public.is_project_member(e.project_id)
        )
    )
  );

DROP POLICY IF EXISTS experience_configs_staff_write ON public.experience_configs;
CREATE POLICY experience_configs_staff_write ON public.experience_configs
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS experience_versions_read ON public.experience_versions;
CREATE POLICY experience_versions_read ON public.experience_versions
  FOR SELECT USING (public.is_staff());

DROP POLICY IF EXISTS experience_versions_write ON public.experience_versions;
CREATE POLICY experience_versions_write ON public.experience_versions
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS publish_jobs_staff ON public.publish_jobs;
CREATE POLICY publish_jobs_staff ON public.publish_jobs
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 7. Assets (private assets isolated to project members / staff; public assets readable)
DROP POLICY IF EXISTS assets_select ON public.assets;
CREATE POLICY assets_select ON public.assets
  FOR SELECT USING (
    visibility = 'public'
    OR public.is_admin_or_above()
    OR (project_id IS NOT NULL AND public.is_project_member(project_id))
  );

DROP POLICY IF EXISTS assets_staff_write ON public.assets;
CREATE POLICY assets_staff_write ON public.assets
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 8. Leads, Bookings & Newsletter (public insert; admin-only read/manage)
DROP POLICY IF EXISTS enquiries_public_insert ON public.enquiries;
CREATE POLICY enquiries_public_insert ON public.enquiries
  FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS enquiries_admin_manage ON public.enquiries;
CREATE POLICY enquiries_admin_manage ON public.enquiries
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS bookings_public_insert ON public.bookings;
CREATE POLICY bookings_public_insert ON public.bookings
  FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS bookings_admin_manage ON public.bookings;
CREATE POLICY bookings_admin_manage ON public.bookings
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS newsletter_public_insert ON public.newsletter_subscribers;
CREATE POLICY newsletter_public_insert ON public.newsletter_subscribers
  FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS newsletter_admin_manage ON public.newsletter_subscribers;
CREATE POLICY newsletter_admin_manage ON public.newsletter_subscribers
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 9. Super Admin Governance Tables (GA4 Credentials, Feature Flags, Project Tokens)
DROP POLICY IF EXISTS ga4_credentials_super_admin ON public.ga4_credentials;
CREATE POLICY ga4_credentials_super_admin ON public.ga4_credentials
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS feature_flags_read ON public.feature_flags;
CREATE POLICY feature_flags_read ON public.feature_flags
  FOR SELECT USING (public.is_staff());

DROP POLICY IF EXISTS feature_flags_super_admin ON public.feature_flags;
CREATE POLICY feature_flags_super_admin ON public.feature_flags
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS project_tokens_admin ON public.project_access_tokens;
CREATE POLICY project_tokens_admin ON public.project_access_tokens
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 10. Portfolio & CMS (public read published; staff/admin manage)
DROP POLICY IF EXISTS portfolio_public_read ON public.portfolio_items;
CREATE POLICY portfolio_public_read ON public.portfolio_items
  FOR SELECT USING (status = 'published' OR public.is_staff());

DROP POLICY IF EXISTS portfolio_staff_write ON public.portfolio_items;
CREATE POLICY portfolio_staff_write ON public.portfolio_items
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS cms_pages_read ON public.cms_pages;
CREATE POLICY cms_pages_read ON public.cms_pages
  FOR SELECT USING (status = 'published' OR public.is_staff());

DROP POLICY IF EXISTS cms_pages_write ON public.cms_pages;
CREATE POLICY cms_pages_write ON public.cms_pages
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS cms_sections_read ON public.cms_sections;
CREATE POLICY cms_sections_read ON public.cms_sections
  FOR SELECT USING (
    visible = TRUE
    OR public.is_staff()
  );

DROP POLICY IF EXISTS cms_sections_write ON public.cms_sections;
CREATE POLICY cms_sections_write ON public.cms_sections
  FOR ALL USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 11. Tours, Scenes, Hotspots & VizSplat Captures
DROP POLICY IF EXISTS tours_read ON public.tours;
CREATE POLICY tours_read ON public.tours
  FOR SELECT USING (
    status = 'published'
    OR public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS tours_staff_write ON public.tours;
CREATE POLICY tours_staff_write ON public.tours
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS tour_scenes_read ON public.tour_scenes;
CREATE POLICY tour_scenes_read ON public.tour_scenes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_scenes.tour_id
        AND (t.status = 'published' OR public.is_admin_or_above() OR public.is_project_member(t.project_id))
    )
  );

DROP POLICY IF EXISTS tour_scenes_staff_write ON public.tour_scenes;
CREATE POLICY tour_scenes_staff_write ON public.tour_scenes
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS tour_hotspots_read ON public.tour_hotspots;
CREATE POLICY tour_hotspots_read ON public.tour_hotspots
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.tour_scenes s
      JOIN public.tours t ON t.id = s.tour_id
      WHERE s.id = tour_hotspots.scene_id
        AND (t.status = 'published' OR public.is_admin_or_above() OR public.is_project_member(t.project_id))
    )
  );

DROP POLICY IF EXISTS tour_hotspots_staff_write ON public.tour_hotspots;
CREATE POLICY tour_hotspots_staff_write ON public.tour_hotspots
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS splat_captures_read ON public.splat_captures;
CREATE POLICY splat_captures_read ON public.splat_captures
  FOR SELECT USING (
    status = 'published'
    OR public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS splat_captures_staff_write ON public.splat_captures;
CREATE POLICY splat_captures_staff_write ON public.splat_captures
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- 12. Notifications (strictly owner or admin)
DROP POLICY IF EXISTS notifications_owner_select ON public.notifications;
CREATE POLICY notifications_owner_select ON public.notifications
  FOR SELECT USING (recipient_id = auth.uid() OR public.is_admin_or_above());

DROP POLICY IF EXISTS notifications_owner_update ON public.notifications;
CREATE POLICY notifications_owner_update ON public.notifications
  FOR UPDATE USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- 13. Supabase Storage Buckets (Private Signed-URL vs Public Published Media)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('viztr-public', 'viztr-public', TRUE),
  ('viztr-private', 'viztr-private', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_public_read ON storage.objects;
CREATE POLICY storage_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'viztr-public');

DROP POLICY IF EXISTS storage_public_staff_write ON storage.objects;
CREATE POLICY storage_public_staff_write ON storage.objects
  FOR ALL USING (bucket_id = 'viztr-public' AND public.is_staff())
  WITH CHECK (bucket_id = 'viztr-public' AND public.is_staff());

DROP POLICY IF EXISTS storage_private_staff_admin ON storage.objects;
CREATE POLICY storage_private_staff_admin ON storage.objects
  FOR ALL USING (bucket_id = 'viztr-private' AND public.is_staff())
  WITH CHECK (bucket_id = 'viztr-private' AND public.is_staff());
