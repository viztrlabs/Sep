'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import WorkspaceDataTable, { StatusBadge } from '@/components/workspace/WorkspaceDataTable';
import { ALL_SERVICES } from '@/data/viztr-catalog';
import { ArrowUpRight, CheckCircle2, Plus } from 'lucide-react';

export type TeamSectionKey =
  | 'projects'
  | 'projects-new'
  | 'files'
  | 'assets'
  | 'renders'
  | 'xr-experiences'
  | 'vizsplat'
  | 'editor'
  | 'shared'
  | 'team'
  | 'usage'
  | 'billing'
  | 'settings';

interface TeamRow {
  id: string;
  name: string;
  detail: string;
  category: string;
  metric: string;
  updated: string;
  status: string;
  href?: string;
}

const TEAM_DATA: Record<
  Exclude<TeamSectionKey, 'projects-new'>,
  { title: string; subtitle: string; rows: TeamRow[]; filters: string[]; cta?: { label: string; href: string } }
> = {
  projects: {
    title: 'Assigned Projects',
    subtitle: 'Studio and XR World commissions assigned to your creator queue.',
    filters: ['In Progress', 'In Review', 'Published'],
    cta: { label: 'New Project', href: '/app/user/projects/new' },
    rows: [
      { id: 'VIZTR-882', name: 'Nordic Cliffside Pavilion', detail: '8K Still Renders Pack', category: 'Still Renders', metric: '75%', updated: '2h ago', status: 'In Progress', href: '/creator/VIZTR-882' },
      { id: 'VIZTR-884', name: 'Glass Pavilion WebXR Deck', detail: 'Interactive Three.js / WebXR', category: 'WebXR', metric: '100%', updated: '1d ago', status: 'Published', href: '/creator/3d-editor' },
    ],
  },
  files: {
    title: 'Working Files',
    subtitle: 'Private project source files stored in Supabase Storage (viztr-private).',
    filters: ['Active', 'Published'],
    cta: { label: 'Open Asset Pipeline', href: '/creator/assets' },
    rows: [
      { id: 'FL-01', name: 'nordic-facade-v3.glb', detail: 'Draco Compressed Geometry', category: '3D Model', metric: '24.8 MB', updated: '3h ago', status: 'Active' },
      { id: 'FL-02', name: 'lobby-equirectangular-8k.hdr', detail: '360° Virtual Tour Panorama', category: 'Panorama', metric: '68.1 MB', updated: '1d ago', status: 'Published' },
    ],
  },
  assets: {
    title: '3D & Media Asset Library',
    subtitle: 'Validated GLB, USDZ, SPZ, HDRI, and 8K render assets with magic-byte verification.',
    filters: ['Active', 'Published'],
    cta: { label: 'Launch 3D Editor', href: '/creator/3d-editor' },
    rows: [
      { id: 'AS-01', name: 'travertine-pbr-4k.zip', detail: 'Albedo / Normal / Roughness', category: 'Material', metric: '42 MB', updated: '4h ago', status: 'Active' },
      { id: 'AS-02', name: 'atrium-capture.spz', detail: '3D Gaussian Splat Asset', category: 'VizSplat', metric: '64 MB', updated: '2d ago', status: 'Published' },
    ],
  },
  renders: {
    title: 'Still Renders & Walkthroughs',
    subtitle: 'Exterior & Interior Stills and Architectural Walkthrough / Animation masters.',
    filters: ['In Review', 'Approved'],
    cta: { label: 'Studio Hub', href: '/studio' },
    rows: [
      { id: 'RN-01', name: 'Nordic Pavilion — Dusk Exterior 01', detail: '8192 × 4608 EXR / TIFF', category: 'Still Renders', metric: '184 MB', updated: '2h ago', status: 'In Review' },
      { id: 'RN-02', name: 'Azure Horizon — Arrival Sequence', detail: '4K 60fps ProRes 422', category: 'Walkthrough & Animation', metric: '1.2 GB', updated: '1d ago', status: 'Approved' },
    ],
  },
  'xr-experiences': {
    title: 'XR World Experiences',
    subtitle: 'Manage WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat publications.',
    filters: ['Published', 'In Progress'],
    cta: { label: 'XR World Hub', href: '/xr-world' },
    rows: [
      { id: 'XR-01', name: 'Glass Pavilion Interactive WebXR', detail: 'Desktop + Meta Quest 3', category: 'WebXR', metric: '60 fps', updated: '1d ago', status: 'Published', href: '/xr-world/webxr' },
      { id: 'XR-02', name: 'Luxury Tower AR Tabletop Scale', detail: 'iOS Quick Look + WebAR', category: 'WebAR', metric: 'USDZ/GLB', updated: '3d ago', status: 'Published', href: '/xr-world/webar' },
      { id: 'XR-03', name: 'Penthouse 360° Guided Tour', detail: '14 Hotspots · Floorplan Sync', category: 'Virtual Tour', metric: '8K Panos', updated: '4d ago', status: 'In Progress', href: '/xr-world/virtual-tour' },
    ],
  },
  vizsplat: {
    title: 'VizSplat Gaussian Splatting',
    subtitle: 'Neural radiance captures, PLY/SPZ cleanup, and WebGL/WebGPU publication.',
    filters: ['Published', 'In Progress'],
    cta: { label: 'Open VizSplat Studio', href: '/creator/supersplat' },
    rows: [
      { id: 'SP-01', name: 'Atrium Heritage Scan v2', detail: '1.8M Gaussians · SH3', category: 'VizSplat', metric: '64.2 MB', updated: '2d ago', status: 'Published', href: '/xr-world/vizsplat' },
    ],
  },
  editor: {
    title: 'Spatial 3D Editor Workspace',
    subtitle: 'Launch the browser-native 3D scene editor for lighting, materials, and XR publishing.',
    filters: ['Active'],
    cta: { label: 'Open Full 3D Editor', href: '/creator/3d-editor' },
    rows: [
      { id: 'ED-01', name: 'Glass Pavilion Scene v4', detail: 'Three.js PBR + Draco Mesh', category: 'WebXR', metric: '124k Tris', updated: 'Today', status: 'Active', href: '/creator/3d-editor' },
    ],
  },
  shared: {
    title: 'Shared Experience Links',
    subtitle: 'Published client review links and SHA-256 protected access tokens.',
    filters: ['Published'],
    cta: { label: 'Publish Experience', href: '/creator/publish' },
    rows: [
      { id: 'SH-01', name: 'glass-pavilion-webxr', detail: 'Public Showcase Link', category: 'WebXR', metric: '148 Views', updated: '1d ago', status: 'Published', href: '/xr-world/webxr' },
    ],
  },
  team: {
    title: 'Collaborators & Squad',
    subtitle: 'Co-assigned artists, lighting leads, and XR engineers on your projects.',
    filters: ['Active'],
    rows: [
      { id: 'TM-01', name: 'Elena Rostova', detail: 'Principal ArchViz Director', category: 'Admin', metric: 'Lead', updated: 'Online', status: 'Active' },
      { id: 'TM-02', name: 'Kenji Takahashi', detail: 'Senior Lighting Artist', category: 'Studio', metric: 'Still Renders', updated: 'Online', status: 'Active' },
      { id: 'TM-03', name: 'Chloe Zhang', detail: 'Spatial XR Engineer', category: 'XR World', metric: 'WebXR / AR', updated: '1h ago', status: 'Active' },
    ],
  },
  usage: {
    title: 'Storage & Pipeline Usage',
    subtitle: 'Bucket allocation across private working assets and published XR bundles.',
    filters: ['Active'],
    rows: [
      { id: 'US-01', name: 'Private Project Storage (viztr-private)', detail: 'Signed URL delivery', category: 'Storage', metric: '1.8 GB / 50 GB', updated: 'Live', status: 'Active' },
      { id: 'US-02', name: 'Published Public Bundles (viztr-public)', detail: 'Portfolio & XR Hubs', category: 'CDN', metric: '420 MB / 25 GB', updated: 'Live', status: 'Active' },
    ],
  },
  billing: {
    title: 'Workspace Plan & Quotas',
    subtitle: 'Studio seats, storage quotas, and active XR World capabilities.',
    filters: ['Active'],
    rows: [
      { id: 'BL-01', name: 'VizTR Enterprise Studio Seat', detail: 'Includes all 7 Studio + XR World pipelines', category: 'Active Plan', metric: 'Unlimited Projects', updated: 'Active', status: 'Active' },
    ],
  },
  settings: {
    title: 'Creator Preferences',
    subtitle: 'Viewport defaults, color management, and notification preferences.',
    filters: ['Active'],
    rows: [
      { id: 'ST-01', name: 'Default Color Space', detail: 'ACES Filmic Tone Mapping for WebXR & Stills', category: 'Rendering', metric: 'ACEScg', updated: 'Saved', status: 'Active' },
      { id: 'ST-02', name: 'Theme Mode', detail: 'Obsidian Spatial Dark / Warm Ivory Light', category: 'Interface', metric: 'Synced', updated: 'Saved', status: 'Active' },
    ],
  },
};

export default function TeamSectionView({ section }: { section: TeamSectionKey }) {
  const [name, setName] = useState('');
  const [serviceSlug, setServiceSlug] = useState(ALL_SERVICES[0]?.id || 'still-renders');
  const [submitting, setSubmitting] = useState(false);
  const [createdMsg, setCreatedMsg] = useState('');

  if (section === 'projects-new') {
    const handleCreate = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim()) return;
      setSubmitting(true);
      setCreatedMsg('');
      try {
        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name.trim(), tourId: serviceSlug, status: 'draft' }),
        });
        if (res.ok) {
          setCreatedMsg(`Created project "${name.trim()}" in workspace.`);
          setName('');
        } else {
          setCreatedMsg('Please sign in to persist new projects to Supabase.');
        }
      } catch {
        setCreatedMsg('Unable to reach project API right now.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <RoleLayout role="user">
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold">Create New Project</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Initialize a project workspace aligned to one of VizTR’s 7 official services.
            </p>
          </div>

          <form
            onSubmit={handleCreate}
            className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-6 space-y-5"
          >
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                Project Title
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Horizon Waterfront Pavilion"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                Primary Service (2 Categories · 7 Services)
              </label>
              <select
                value={serviceSlug}
                onChange={(e) => setServiceSlug(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#101316] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
              >
                <optgroup label="Studio">
                  {ALL_SERVICES.filter((s) => s.division === 'studio').map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="XR World">
                  {ALL_SERVICES.filter((s) => s.division === 'xr-world').map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {createdMsg && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/15 text-xs text-[#0B7A8C] dark:text-[#63D7E8]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{createdMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {submitting ? 'Creating...' : 'Create Project'}
              </button>
              <Link
                href="/app/user/projects"
                className="px-4 py-2.5 rounded-lg border border-black/10 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </RoleLayout>
    );
  }

  const config = TEAM_DATA[section];

  return (
    <RoleLayout role="user">
      <WorkspaceDataTable<TeamRow>
        title={config.title}
        subtitle={config.subtitle}
        rows={config.rows}
        searchKeys={['id', 'name', 'detail', 'category', 'status']}
        statusFilters={config.filters}
        primaryAction={config.cta}
        columns={[
          {
            key: 'name',
            label: 'Item',
            render: (row) => (
              <div>
                <div className="font-semibold text-[#14171A] dark:text-white">{row.name}</div>
                <div className="text-[11px] font-mono text-neutral-500">{row.detail}</div>
              </div>
            ),
          },
          {
            key: 'category',
            label: 'Service / Type',
            render: (row) => <span className="font-mono text-[11px]">{row.category}</span>,
          },
          {
            key: 'metric',
            label: 'Metric',
            align: 'right',
            render: (row) => <span className="font-mono font-semibold">{row.metric}</span>,
          },
          {
            key: 'updated',
            label: 'Updated',
            align: 'right',
            render: (row) => <span className="font-mono text-neutral-500">{row.updated}</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            key: 'action',
            label: 'Open',
            align: 'right',
            render: (row) =>
              row.href ? (
                <Link
                  href={row.href}
                  className="inline-flex items-center gap-1 text-[#0B7A8C] dark:text-[#63D7E8] hover:underline font-mono text-[11px]"
                >
                  Launch <ArrowUpRight className="w-3 h-3" />
                </Link>
              ) : (
                <span className="font-mono text-[11px] text-neutral-400">{row.id}</span>
              ),
          },
        ]}
      />
    </RoleLayout>
  );
}
