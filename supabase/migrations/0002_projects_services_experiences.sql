-- ============================================================================
-- Migration 0002: Canonical 2-Category / 7-Service Catalog, Projects & XR
-- ============================================================================

-- 1. Canonical Service Catalog (2 Categories, 7 Services — zero Pixel Streaming)
CREATE TABLE IF NOT EXISTS public.service_catalog (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('studio', 'xr-world')),
  display_order INT NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  delivery_format TEXT NOT NULL,
  turnaround TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.service_catalog (id, slug, category, display_order, title, short_title, subtitle, delivery_format, turnaround)
VALUES
  ('still-renders', 'still-renders', 'studio', 1, 'Still Renders', 'Still Renders', 'Exterior & Interior Renders crafted with calibrated physical light and materiality.', '8K Exterior & Interior Stills', '4–8 Business Days'),
  ('walkthrough-animation', 'walkthrough-animation', 'studio', 2, 'Architectural Walkthrough & Animation', 'Walkthrough & Animation', 'Continuous human-scale spatial walkthroughs and cinema-grade 4K architectural films.', '4K 60fps Film & Walkthrough', '2–4 Weeks'),
  ('webxr', 'webxr', 'xr-world', 3, 'WebXR', 'WebXR', 'Zero-install browser spatial architecture powered by PlayCanvas.', 'Branded Web URL + QR Code', '2–3 Weeks'),
  ('webar', 'webar', 'xr-world', 4, 'WebAR', 'WebAR', 'True-to-scale architectural AR models via Android WebXR & iOS QuickLook.', 'Mobile AR Link + Print QR', '1–2 Weeks'),
  ('virtual-reality', 'virtual-reality', 'xr-world', 5, 'Virtual Reality', 'Virtual Reality', 'Headset-ready 1:1 WebXR VR environments calibrated for Quest & Vision Pro.', 'Headset WebXR URL + Fallback', '2–4 Weeks'),
  ('virtual-tour', 'virtual-tour', 'xr-world', 6, 'Virtual Tour', 'Virtual Tour', 'High-resolution 360° navigable architectural tours with interactive floorplans.', 'Branded 360° Tour URL + QR', '5–10 Business Days'),
  ('vizsplat', 'vizsplat', 'xr-world', 7, 'VizSplat', 'VizSplat', 'Photorealistic 3D Gaussian Splatting captures authored in SuperSplat.', 'Lightweight Splat Viewer URL', '5–12 Business Days')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  short_title = EXCLUDED.short_title,
  subtitle = EXCLUDED.subtitle,
  delivery_format = EXCLUDED.delivery_format,
  turnaround = EXCLUDED.turnaround,
  display_order = EXCLUDED.display_order,
  updated_at = NOW();

-- 2. Projects (tenant-isolated by client_id & project_memberships)
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  architect_name TEXT,
  location TEXT,
  division TEXT NOT NULL DEFAULT 'studio' CHECK (division IN ('studio', 'xr-world', 'hybrid')),
  service_ids TEXT[] NOT NULL DEFAULT ARRAY['still-renders']::TEXT[],
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'in_progress', 'client_review', 'approved', 'published', 'archived')
  ),
  access_code_hash TEXT,
  start_date DATE,
  end_date DATE,
  estimated_hours INT NOT NULL DEFAULT 0,
  hours_spent INT NOT NULL DEFAULT 0,
  booking_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('pending', 'partial', 'paid', 'overdue', 'refunded')
  ),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_client_id ON public.projects (client_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects (status);
CREATE INDEX IF NOT EXISTS idx_projects_slug ON public.projects (slug);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Project memberships for team / editor / client multi-user access
CREATE TABLE IF NOT EXISTS public.project_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'viewer' CHECK (
    member_role IN ('owner', 'lead', 'editor', 'team', 'client', 'viewer')
  ),
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_memberships_user ON public.project_memberships (user_id);

CREATE OR REPLACE FUNCTION public.is_project_member(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = target_project_id AND p.client_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.project_memberships pm
    WHERE pm.project_id = target_project_id AND pm.user_id = auth.uid()
  );
$$;

-- 4. XR World Experiences (strictly the 5 canonical XR World services)
CREATE TABLE IF NOT EXISTS public.experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  service_type TEXT NOT NULL CHECK (
    service_type IN ('webxr', 'webar', 'virtual-reality', 'virtual-tour', 'vizsplat')
  ),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'preview', 'published', 'archived')
  ),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (
    visibility IN ('private', 'unlisted', 'public')
  ),
  active_version_id UUID,
  cover_image_path TEXT,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_experiences_project ON public.experiences (project_id);
CREATE INDEX IF NOT EXISTS idx_experiences_slug ON public.experiences (slug);
CREATE INDEX IF NOT EXISTS idx_experiences_status ON public.experiences (status, visibility);

DROP TRIGGER IF EXISTS trg_experiences_updated_at ON public.experiences;
CREATE TRIGGER trg_experiences_updated_at
  BEFORE UPDATE ON public.experiences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Experience Versions, Configurations & Publish Jobs
CREATE TABLE IF NOT EXISTS public.experience_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  label TEXT,
  config_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (experience_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.experience_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID UNIQUE NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  scene_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  camera_presets JSONB NOT NULL DEFAULT '[]'::jsonb,
  hotspots JSONB NOT NULL DEFAULT '[]'::jsonb,
  branding JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.publish_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id UUID NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  version_id UUID REFERENCES public.experience_versions(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'running', 'succeeded', 'failed')
  ),
  log_summary TEXT,
  triggered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
