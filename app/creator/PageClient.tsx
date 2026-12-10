'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Camera,
  Compass,
  Headset,
  Layers,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  CANONICAL_EXPERIENCES,
  XR_WORLD_PIPELINES,
  type XRServiceSlug,
} from '@/lib/xr/service-viewers';

const SERVICE_ICONS: Record<XRServiceSlug, React.ElementType> = {
  webxr: Box,
  webar: Camera,
  'virtual-reality': Headset,
  'virtual-tour': Compass,
  vizsplat: Sparkles,
};

export default function CreatorHub() {
  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8]">
      <header className="border-b border-black/10 dark:border-white/10 bg-white/85 dark:bg-[#161A1E]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/app/dashboard" className="text-base font-display font-bold tracking-tight">
              VizTR Creator Studio
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/app/user"
              className="text-xs font-mono text-neutral-600 dark:text-neutral-300 hover:text-[#14171A] dark:hover:text-white whitespace-nowrap"
            >
              Team Workspace
            </Link>
            <Link
              href="/creator/publish"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Publish XR Experience
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-10 space-y-12">
        {/* Hero Header */}
        <section className="max-w-3xl space-y-3">
          <p className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
            XR World Authoring · 5 Dedicated Pipelines
          </p>
          <h1 className="text-3xl sm:text-4xl font-display font-semibold">
            Build, Configure, and Publish Spatial Experiences
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Author 3D scenes, Gaussian Splats, and multi-node 360° tours, then publish directly to the canonical VizTR public experience hub with device-adaptive fallbacks and local QR handoff.
          </p>
        </section>

        {/* Core Authoring Tools */}
        <section className="grid md:grid-cols-3 gap-5">
          {[
            {
              title: '3D Scene Editor',
              desc: 'Assemble GLB / GLTF geometry, tune PBR lighting, and preview WebXR scenes.',
              href: '/creator/3d-editor',
              icon: Box,
              action: 'Open 3D Editor',
            },
            {
              title: 'VizSplat SuperSplat',
              desc: 'Inspect, crop, and configure 3D Gaussian Splat (.splat / .ply / .spz) captures.',
              href: '/creator/supersplat',
              icon: Sparkles,
              action: 'Open SuperSplat',
            },
            {
              title: 'Supabase Asset Vault',
              desc: 'Manage signed private project files and published CDN assets across Studio & XR.',
              href: '/creator/assets',
              icon: Layers,
              action: 'Manage Assets',
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/60 dark:hover:border-[#63D7E8]/60 p-6 flex flex-col justify-between gap-6 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-display font-semibold">{tool.title}</h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {tool.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
                  {tool.action} <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </section>

        {/* 5 Independent XR World Publishing Pipelines */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div>
              <h2 className="text-xl font-display font-semibold">5 XR World Publishing Workflows</h2>
              <p className="text-xs font-mono text-neutral-500 mt-0.5">
                Launch a tailored Create → Configure → Preview → Publish workflow for each service.
              </p>
            </div>
            <Link
              href="/creator/publish"
              className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline"
            >
              Open Full Workbench
            </Link>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
            {XR_WORLD_PIPELINES.map((pipe) => {
              const Icon = SERVICE_ICONS[pipe.slug];
              return (
                <Link
                  key={pipe.slug}
                  href={`/creator/publish?service=${pipe.slug}`}
                  className="group rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/60 dark:hover:border-[#63D7E8]/60 p-5 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Icon className="w-5 h-5 text-[#0B7A8C] dark:text-[#63D7E8]" />
                      <span className="text-[11px] font-mono text-neutral-500">
                        {pipe.supportedFormats[0]}
                      </span>
                    </div>
                    <h3 className="text-base font-display font-semibold">{pipe.name}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {pipe.headline}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
                    Configure &amp; Publish <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Canonical Public Hubs */}
        <section className="space-y-4">
          <h2 className="text-xl font-display font-semibold">Live Canonical Experience Hubs</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CANONICAL_EXPERIENCES.map((exp) => {
              const Icon = SERVICE_ICONS[exp.serviceSlug];
              return (
                <Link
                  key={exp.slug}
                  href={`/experience/${exp.slug}`}
                  className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/60 dark:hover:border-[#63D7E8]/60 p-5 flex items-start justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{exp.location}</span>
                    </div>
                    <h3 className="text-sm font-semibold truncate">{exp.title}</h3>
                    <p className="text-xs font-mono text-neutral-500 truncate">
                      /experience/{exp.slug}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-neutral-400 shrink-0 mt-1" />
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
