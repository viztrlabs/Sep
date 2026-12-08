-- VizTR Unified Multi-Service Spatial Projects & Per-Service Versioning Schema
-- Supports Pano2VR Virtual Tours, Virtual Reality, WebXR/3D, VizSplat (3DGS), and Tabletop AR
-- Dual Storage Providers: Supabase Storage, S3/Cloudflare R2, Dual Sync, and Local Hosting

create table if not exists public.spatial_projects (
  id text primary key,
  slug text not null unique,
  title text not null,
  client_name text not null default '',
  client_company text not null default '',
  default_storage_provider text not null default 'dual'
    check (default_storage_provider in ('supabase', 's3_r2', 'dual', 'local')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.spatial_service_tracks (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.spatial_projects(id) on delete cascade,
  service_type text not null
    check (service_type in ('virtual_tour', 'virtual_reality', 'webxr_3d', 'vizsplat', 'tabletop_ar')),
  enabled boolean not null default true,
  canonical_slug text not null,
  visibility text not null default 'public'
    check (visibility in ('public', 'client_only', 'private')),
  access_code text,
  published_release_id text,
  updated_at timestamptz not null default now(),
  unique (project_id, service_type)
);

create index if not exists idx_spatial_tracks_service_slug
  on public.spatial_service_tracks (service_type, lower(canonical_slug));

create table if not exists public.spatial_releases (
  id text primary key,
  project_id text not null references public.spatial_projects(id) on delete cascade,
  service_type text not null
    check (service_type in ('virtual_tour', 'virtual_reality', 'webxr_3d', 'vizsplat', 'tabletop_ar')),
  version integer not null check (version > 0),
  status text not null default 'ready'
    check (status in ('uploading', 'ready', 'live', 'archived')),
  storage_provider text not null
    check (storage_provider in ('supabase', 's3_r2', 'dual', 'local')),
  storage_prefix text not null,
  entry_file text not null,
  public_entry_url text not null,
  mirror_entry_url text,
  file_count integer not null default 0,
  total_bytes bigint not null default 0,
  checksum_sha256 text not null default '',
  release_notes text not null default '',
  uploaded_by text not null default 'Studio Admin',
  parsed_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  promoted_at timestamptz,
  unique (project_id, service_type, version)
);

create index if not exists idx_spatial_releases_lookup
  on public.spatial_releases (project_id, service_type, version desc);

create table if not exists public.spatial_release_files (
  id bigserial primary key,
  release_id text not null references public.spatial_releases(id) on delete cascade,
  relative_path text not null,
  size_bytes bigint not null default 0,
  content_type text not null default 'application/octet-stream'
);

create index if not exists idx_spatial_release_files_release
  on public.spatial_release_files (release_id);

create table if not exists public.spatial_project_milestones (
  id text primary key,
  project_id text not null references public.spatial_projects(id) on delete cascade,
  label text not null,
  versions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.spatial_audit_events (
  id text primary key,
  project_id text not null references public.spatial_projects(id) on delete cascade,
  actor text not null,
  action text not null
    check (action in ('project_created', 'uploaded', 'promoted', 'rolled_back', 'archived', 'updated')),
  service_type text,
  version integer,
  detail text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.spatial_projects enable row level security;
alter table public.spatial_service_tracks enable row level security;
alter table public.spatial_releases enable row level security;
alter table public.spatial_release_files enable row level security;
alter table public.spatial_project_milestones enable row level security;
alter table public.spatial_audit_events enable row level security;

-- Public read of published public tracks/releases for canonical direct delivery
create policy "public_read_published_tracks"
  on public.spatial_service_tracks for select
  using (visibility = 'public' and enabled = true and published_release_id is not null);

create policy "public_read_live_releases"
  on public.spatial_releases for select
  using (status = 'live');
