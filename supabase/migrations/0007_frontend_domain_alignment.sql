-- ============================================================================
-- Migration 0007: Canonical Frontend Domain Alignment & Storage Segregation
-- Aligns Postgres schema with VizTR hierarchy:
--   Project -> ProjectService -> Experience -> ExperienceConfig -> Publish
-- ============================================================================

-- 1. Project Services (strictly bound to the 7 canonical Studio & XR services)
CREATE TABLE IF NOT EXISTS public.project_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  service_key TEXT NOT NULL REFERENCES public.service_catalog(id) ON DELETE RESTRICT,
  pillar TEXT NOT NULL CHECK (pillar IN ('studio', 'xr-world')),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (
    status IN ('planned', 'in_progress', 'review', 'approved', 'delivered')
  ),
  progress_percent INT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  lead_artist TEXT NOT NULL DEFAULT 'Studio Team',
  target_delivery_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, service_key)
);

CREATE INDEX IF NOT EXISTS idx_project_services_project ON public.project_services (project_id);

DROP TRIGGER IF EXISTS trg_project_services_updated_at ON public.project_services;
CREATE TRIGGER trg_project_services_updated_at
  BEFORE UPDATE ON public.project_services
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Deliverables (Still render packs, animation masters, XR bundles)
CREATE TABLE IF NOT EXISTS public.deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  project_service_id UUID REFERENCES public.project_services(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  deliverable_type TEXT NOT NULL CHECK (
    deliverable_type IN (
      'still_render_pack',
      'animation_master',
      'webxr_bundle',
      'webar_asset',
      'vr_headset_build',
      'virtual_tour_package',
      'vizsplat_scene'
    )
  ),
  version TEXT NOT NULL DEFAULT 'v1.0',
  format TEXT NOT NULL DEFAULT 'png',
  file_size_mb NUMERIC(10, 2) NOT NULL DEFAULT 0,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    approval_status IN ('pending', 'changes_requested', 'approved')
  ),
  preview_url TEXT,
  download_label TEXT NOT NULL DEFAULT 'Download Package',
  resolution TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliverables_project ON public.deliverables (project_id);

DROP TRIGGER IF EXISTS trg_deliverables_updated_at ON public.deliverables;
CREATE TRIGGER trg_deliverables_updated_at
  BEFORE UPDATE ON public.deliverables
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Client Revision Approvals & Structured Feedback
CREATE TABLE IF NOT EXISTS public.revision_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  project_service_id UUID REFERENCES public.project_services(id) ON DELETE SET NULL,
  target_title TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('deliverable', 'experience')),
  requested_by TEXT NOT NULL,
  reviewer_name TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (
    state IN ('pending', 'changes_requested', 'approved')
  ),
  comment TEXT NOT NULL DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revision_approvals_project ON public.revision_approvals (project_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_revision_approvals_updated_at ON public.revision_approvals;
CREATE TRIGGER trg_revision_approvals_updated_at
  BEFORE UPDATE ON public.revision_approvals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Production Studio Time Logs
CREATE TABLE IF NOT EXISTS public.time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  project_service_id UUID REFERENCES public.project_services(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  member_name TEXT NOT NULL,
  member_role TEXT NOT NULL DEFAULT 'Production Team',
  hours NUMERIC(6, 2) NOT NULL CHECK (hours > 0 AND hours <= 24),
  logged_date DATE NOT NULL DEFAULT CURRENT_DATE,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_time_logs_project ON public.time_logs (project_id, logged_date DESC);

-- 5. Pano2VR Multi-Resolution HTML5 Tour Packages
CREATE TABLE IF NOT EXISTS public.pano2vr_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  entry_file TEXT NOT NULL DEFAULT 'index.html',
  file_count INT NOT NULL DEFAULT 1 CHECK (file_count > 0),
  total_bytes BIGINT NOT NULL DEFAULT 0 CHECK (total_bytes >= 0),
  viewer_url TEXT NOT NULL,
  registered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pano2vr_packages_project ON public.pano2vr_packages (project_id);

-- 6. Segregated Storage Buckets (Original Masters vs Service Derivatives vs Tours)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('viztr-masters', 'viztr-masters', FALSE),
  ('viztr-derivatives', 'viztr-derivatives', FALSE),
  ('viztr-tours', 'viztr-tours', FALSE)
ON CONFLICT (id) DO NOTHING;

-- 7. Strict Row Level Security (RLS) on all newly added tables
ALTER TABLE public.project_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pano2vr_packages ENABLE ROW LEVEL SECURITY;

-- project_services policies
DROP POLICY IF EXISTS project_services_read ON public.project_services;
CREATE POLICY project_services_read ON public.project_services
  FOR SELECT USING (
    public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS project_services_staff_write ON public.project_services;
CREATE POLICY project_services_staff_write ON public.project_services
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- deliverables policies
DROP POLICY IF EXISTS deliverables_read ON public.deliverables;
CREATE POLICY deliverables_read ON public.deliverables
  FOR SELECT USING (
    public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS deliverables_staff_write ON public.deliverables;
CREATE POLICY deliverables_staff_write ON public.deliverables
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- revision_approvals policies (clients can read and submit feedback on their own projects)
DROP POLICY IF EXISTS revision_approvals_read ON public.revision_approvals;
CREATE POLICY revision_approvals_read ON public.revision_approvals
  FOR SELECT USING (
    public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS revision_approvals_member_insert ON public.revision_approvals;
CREATE POLICY revision_approvals_member_insert ON public.revision_approvals
  FOR INSERT WITH CHECK (
    public.is_staff()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS revision_approvals_member_update ON public.revision_approvals;
CREATE POLICY revision_approvals_member_update ON public.revision_approvals
  FOR UPDATE USING (
    public.is_staff()
    OR public.is_project_member(project_id)
  )
  WITH CHECK (
    public.is_staff()
    OR public.is_project_member(project_id)
  );

-- time_logs policies (staff only)
DROP POLICY IF EXISTS time_logs_staff_all ON public.time_logs;
CREATE POLICY time_logs_staff_all ON public.time_logs
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- pano2vr_packages policies
DROP POLICY IF EXISTS pano2vr_packages_read ON public.pano2vr_packages;
CREATE POLICY pano2vr_packages_read ON public.pano2vr_packages
  FOR SELECT USING (
    public.is_admin_or_above()
    OR public.is_project_member(project_id)
  );

DROP POLICY IF EXISTS pano2vr_packages_staff_write ON public.pano2vr_packages;
CREATE POLICY pano2vr_packages_staff_write ON public.pano2vr_packages
  FOR ALL USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Storage policies for segregated buckets
DROP POLICY IF EXISTS storage_masters_staff ON storage.objects;
CREATE POLICY storage_masters_staff ON storage.objects
  FOR ALL USING (bucket_id = 'viztr-masters' AND public.is_staff())
  WITH CHECK (bucket_id = 'viztr-masters' AND public.is_staff());

DROP POLICY IF EXISTS storage_derivatives_staff ON storage.objects;
CREATE POLICY storage_derivatives_staff ON storage.objects
  FOR ALL USING (bucket_id IN ('viztr-derivatives', 'viztr-tours') AND public.is_staff())
  WITH CHECK (bucket_id IN ('viztr-derivatives', 'viztr-tours') AND public.is_staff());
