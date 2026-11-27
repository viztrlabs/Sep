'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  ChevronRight,
  FolderOpen,
  Layers,
  LayoutDashboard,
  Send,
  Settings,
  Sliders,
  Sparkles,
} from 'lucide-react';
import SpatialViewportCanvas from '@/components/experience/SpatialViewportCanvas';
import { useDashboardAnalytics } from '@/hooks/use-dashboard-analytics';

type WorkspaceTab = 'overview' | 'assets' | 'lighting' | 'xr-settings';

const SIDEBAR_TABS: Array<{ id: WorkspaceTab; name: string; icon: React.ElementType }> = [
  { id: 'overview', name: 'Overview', icon: LayoutDashboard },
  { id: 'assets', name: 'Project Assets', icon: FolderOpen },
  { id: 'lighting', name: 'Lighting & PBR', icon: Sliders },
  { id: 'xr-settings', name: 'XR World Targets', icon: Settings },
];

export default function ProjectWorkspace() {
  const params = useParams();
  const projectId = String(params?.projectId || 'VIZTR-882');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [lightingPreset, setLightingPreset] = useState<'golden-hour' | 'studio' | 'dusk'>('golden-hour');
  const [renderStyle, setRenderStyle] = useState<'pbr' | 'clay' | 'wireframe'>('pbr');
  const [autoRotate, setAutoRotate] = useState(true);

  useDashboardAnalytics({ role: 'user', activeSection: `creator-project-${activeTab}` });

  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8] flex flex-col lg:flex-row">
      {/* Left Sidebar */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10 bg-white dark:bg-[#161A1E] shrink-0 flex flex-col justify-between">
        <div>
          <div className="p-4 border-b border-black/10 dark:border-white/10 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-mono text-neutral-500">
              <Link href="/creator" className="hover:text-[#0B7A8C] dark:hover:text-[#63D7E8] inline-flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" />
                Creator
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="truncate">{projectId}</span>
            </div>
            <h2 className="font-display font-semibold text-base truncate">Project Studio</h2>
          </div>

          <nav className="p-3 space-y-1">
            {SIDEBAR_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/15 text-[#0B7A8C] dark:text-[#63D7E8] font-semibold'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </nav>

          <div className="px-3 pt-4 border-t border-black/10 dark:border-white/10 space-y-1">
            <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-2">
              Authoring Editors
            </p>
            <Link
              href="/creator/3d-editor"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-mono hover:bg-black/5 dark:hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-2">
                <Box className="w-3.5 h-3.5 text-[#0B7A8C] dark:text-[#63D7E8]" />
                3D Scene Editor
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400" />
            </Link>
            <Link
              href="/creator/supersplat"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-mono hover:bg-black/5 dark:hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#0B7A8C] dark:text-[#63D7E8]" />
                SuperSplat Editor
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400" />
            </Link>
            <Link
              href="/creator/assets"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-mono hover:bg-black/5 dark:hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[#0B7A8C] dark:text-[#63D7E8]" />
                Asset Vault
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400" />
            </Link>
          </div>
        </div>

        <div className="p-4 border-t border-black/10 dark:border-white/10 space-y-2">
          <Link
            href="/creator/publish"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11]"
          >
            <Send className="w-3.5 h-3.5" />
            Publish XR Experience
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
              Project Workspace · {projectId}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">
              {activeTab === 'overview'
                ? 'Spatial Production Overview'
                : activeTab === 'assets'
                  ? 'Project Source Assets'
                  : activeTab === 'lighting'
                    ? 'Lighting & Material Calibration'
                    : 'XR World Deployment Targets'}
            </h1>
          </div>
          <Link
            href={`/app/client/projects/${encodeURIComponent(projectId)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 bg-white dark:bg-[#161A1E] hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] w-fit"
          >
            Open Client Review View <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Live 3D Preview Stage */}
        <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#101316]">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-neutral-300">
            <span>Interactive Viewport · {lightingPreset} · {renderStyle.toUpperCase()}</span>
            <div className="flex items-center gap-2">
              {(['golden-hour', 'studio', 'dusk'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLightingPreset(preset)}
                  className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                    lightingPreset === preset ? 'bg-[#63D7E8] text-[#0B0E11] font-semibold' : 'bg-white/5 text-neutral-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
              {(['pbr', 'clay', 'wireframe'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setRenderStyle(style)}
                  className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                    renderStyle === style ? 'bg-white/20 text-white font-semibold' : 'bg-white/5 text-neutral-400'
                  }`}
                >
                  {style.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="px-2.5 py-1 rounded text-[11px] bg-white/5 text-neutral-300 cursor-pointer"
              >
                {autoRotate ? 'Orbit On' : 'Orbit Off'}
              </button>
            </div>
          </div>
          <div className="h-[380px] w-full">
            <SpatialViewportCanvas
              serviceSlug="webxr"
              heroImage="/images/viztr/service-webxr.jpg"
              lightingPreset={lightingPreset}
              renderStyle={renderStyle}
              autoRotate={autoRotate}
              className="w-full h-full"
            />
          </div>
        </div>

        {/* Context Panel by Active Tab */}
        {activeTab === 'assets' && (
          <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 divide-y divide-black/5 dark:divide-white/5">
            {[
              { name: `${projectId.toLowerCase()}-pavilion-v3.glb`, bucket: 'viztr-private', size: '24.8 MB', format: 'Draco GLB' },
              { name: `${projectId.toLowerCase()}-atrium-8k.jpg`, bucket: 'viztr-public', size: '18.4 MB', format: '360° Equirectangular' },
              { name: `${projectId.toLowerCase()}-courtyard.spz`, bucket: 'viztr-private', size: '41.2 MB', format: 'Gaussian Splat' },
            ].map((asset) => (
              <div key={asset.name} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-mono font-semibold">{asset.name}</div>
                  <div className="text-neutral-500 font-mono mt-0.5">{asset.format} · {asset.bucket}</div>
                </div>
                <span className="font-mono tabular-nums text-neutral-500">{asset.size}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'xr-settings' && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { name: 'WebXR Walkthrough', href: '/creator/publish?service=webxr', slug: 'nordic-pavilion-webxr' },
              { name: 'WebAR Scale Placement', href: '/creator/publish?service=webar', slug: 'monolith-facade-webar' },
              { name: 'Virtual Reality 6-DoF', href: '/creator/publish?service=virtual-reality', slug: 'zenith-penthouse-vr' },
              { name: '360° Virtual Tour', href: '/creator/publish?service=virtual-tour', slug: 'atrium-360-virtual-tour' },
              { name: 'VizSplat Radiance Capture', href: '/creator/publish?service=vizsplat', slug: 'heritage-courtyard-vizsplat' },
            ].map((target) => (
              <div
                key={target.name}
                className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-4 space-y-3"
              >
                <div className="text-sm font-semibold">{target.name}</div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <Link href={target.href} className="text-[#0B7A8C] dark:text-[#63D7E8] hover:underline">
                    Configure
                  </Link>
                  <Link href={`/experience/${target.slug}`} className="text-neutral-500 hover:text-[#14171A] dark:hover:text-white">
                    Public Hub
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {(activeTab === 'overview' || activeTab === 'lighting') && (
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { label: 'Active Pipeline', value: 'Studio + XR World', note: '7 canonical services' },
              { label: 'Color Management', value: 'ACES Filmic', note: 'Calibrated PBR output' },
              { label: 'Storage Scope', value: 'viztr-private', note: 'Signed URL delivery' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-4"
              >
                <div className="text-[11px] font-mono text-neutral-500">{card.label}</div>
                <div className="text-base font-display font-semibold mt-1">{card.value}</div>
                <div className="text-xs font-mono text-neutral-500 mt-1">{card.note}</div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
