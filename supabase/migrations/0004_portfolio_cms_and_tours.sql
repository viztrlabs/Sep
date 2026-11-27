-- ============================================================================
-- Migration 0004: Portfolio, CMS, Marzipano Tours, VizSplat & Notifications
-- ============================================================================

-- 1. Portfolio Commissions (aligned strictly to 2 divisions & 7 services)
CREATE TABLE IF NOT EXISTS public.portfolio_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  division TEXT NOT NULL CHECK (division IN ('studio', 'xr-world')),
  service_id TEXT NOT NULL REFERENCES public.service_catalog(id),
  secondary_service_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  client_name TEXT NOT NULL,
  architect_name TEXT,
  location TEXT,
  year TEXT,
  area TEXT,
  short_description TEXT NOT NULL,
  long_description TEXT,
  featured_image_path TEXT NOT NULL,
  gallery_paths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  experience_slug TEXT,
  impact_metric TEXT,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_items_service ON public.portfolio_items (service_id, status);

-- 2. CMS Pages & Sections
CREATE TABLE IF NOT EXISTS public.cms_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cms_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.cms_pages(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (page_id, section_key)
);

-- 3. Virtual Tours (Marzipano Scenes & Hotspots)
CREATE TABLE IF NOT EXISTS public.tours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  experience_id UUID REFERENCES public.experiences(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  floorplan_asset_id UUID REFERENCES public.assets(id) ON DELETE SET NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tour_scenes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  panorama_asset_id UUID REFERENCES public.assets(id) ON DELETE SET NULL,
  initial_yaw NUMERIC NOT NULL DEFAULT 0,
  initial_pitch NUMERIC NOT NULL DEFAULT 0,
  initial_fov NUMERIC NOT NULL DEFAULT 1.1,
  floorplan_x NUMERIC,
  floorplan_y NUMERIC,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tour_hotspots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES public.tour_scenes(id) ON DELETE CASCADE,
  hotspot_type TEXT NOT NULL CHECK (hotspot_type IN ('navigation', 'info', 'media')),
  target_scene_id UUID REFERENCES public.tour_scenes(id) ON DELETE SET NULL,
  yaw NUMERIC NOT NULL,
  pitch NUMERIC NOT NULL,
  label TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. VizSplat Captures (SuperSplat Authoring -> Public Viewer separation)
CREATE TABLE IF NOT EXISTS public.splat_captures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  experience_id UUID REFERENCES public.experiences(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  source_asset_id UUID REFERENCES public.assets(id) ON DELETE SET NULL,
  published_asset_id UUID REFERENCES public.assets(id) ON DELETE SET NULL,
  camera_bookmarks JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. User & Admin Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_id, created_at DESC);
