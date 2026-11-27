'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import { StatusBadge } from '@/components/workspace/WorkspaceDataTable';
import {
  ArrowRight,
  Box,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';

interface CreatorProject {
  id: string;
  name: string;
  service: string;
  status: string;
  progress: number;
  updated: string;
}

const FALLBACK_QUEUE: CreatorProject[] = [
  { id: 'VIZTR-882', name: 'Nordic Cliffside Pavilion', service: 'Still Renders', status: 'In Progress', progress: 75, updated: '2h ago' },
  { id: 'VIZTR-883', name: 'Azure Horizon Residences', service: 'Walkthrough & Animation', status: 'In Review', progress: 85, updated: '5h ago' },
  { id: 'VIZTR-884', name: 'Glass Pavilion WebXR Deck', service: 'WebXR', status: 'Published', progress: 100, updated: '1d ago' },
  { id: 'VIZTR-885', name: 'Atrium Heritage VizSplat', service: 'VizSplat', status: 'Published', progress: 100, updated: '2d ago' },
];

export default function UserDashboard() {
  const [projects, setProjects] = useState<CreatorProject[]>(FALLBACK_QUEUE);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace?scope=user', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.success) return;
        if (Array.isArray(payload.projects) && payload.projects.length > 0) {
          setProjects(
            payload.projects.slice(0, 6).map((p: any) => ({
              id: p.id,
              name: p.name,
              service: p.service_slug || 'Studio',
              status: p.status || 'In Progress',
              progress: typeof p.progress === 'number' ? p.progress : 60,
              updated: p.updated_at ? new Date(p.updated_at).toLocaleDateString() : 'Recently',
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <RoleLayout role="user">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0B7A8C] dark:text-[#63D7E8]">
              Creator &amp; Production Workspace
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">Production Studio</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Build, edit, and publish across Still Renders, Walkthrough &amp; Animation, WebXR, WebAR, VR, Virtual Tour, and VizSplat.
            </p>
          </div>
          <Link
            href="/app/user/projects/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] hover:opacity-90 transition-opacity w-fit"
          >
            <Plus className="w-3.5 h-3.5" />
            New Project
          </Link>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Assigned Projects', value: String(projects.length), icon: FolderOpen, sub: 'Active queue' },
            { label: 'Master Renders', value: '48', icon: ImageIcon, sub: '8K EXR / PNG' },
            { label: 'XR Experiences', value: '5', icon: Globe, sub: 'WebXR · WebAR · VR' },
            { label: 'VizSplat Captures', value: '3', icon: Sparkles, sub: 'Gaussian Splats' },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                    {stat.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8]" />
                </div>
                <p className="text-2xl font-mono tabular-nums font-semibold mt-3">{stat.value}</p>
                <p className="text-[11px] font-mono text-neutral-500 mt-1">{stat.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Tools & Queue */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3 h-fit">
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500">Authoring Tools</h3>
            {[
              { label: '3D Scene Editor', desc: 'GLB / GLTF / Lighting', href: '/creator/3d-editor', icon: Box },
              { label: 'VizSplat Studio', desc: 'Gaussian Splat editing', href: '/creator/supersplat', icon: Sparkles },
              { label: 'Asset Vault', desc: 'Textures, HDRIs & models', href: '/app/user/assets', icon: Layers },
              { label: 'XR Publishing', desc: 'WebXR, WebAR & Tours', href: '/app/user/xr-experiences', icon: Globe },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/50 dark:hover:border-[#63D7E8]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{tool.label}</p>
                      <p className="text-[11px] font-mono text-neutral-500 truncate">{tool.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </Link>
              );
            })}
          </div>

          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-white/10">
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold">Recent Production Queue</h2>
              <Link
                href="/app/user/projects"
                className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline inline-flex items-center gap-1"
              >
                All Projects <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-black/5 dark:divide-white/5">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{project.name}</p>
                    <p className="text-xs font-mono text-neutral-500 mt-0.5">
                      {project.service} · Updated {project.updated}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="w-28">
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-neutral-500 mb-1">
                        <span>Progress</span>
                        <span>{project.progress}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#0B7A8C] dark:bg-[#63D7E8] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                        />
                      </div>
                    </div>
                    <StatusBadge status={project.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </RoleLayout>
  );
}
