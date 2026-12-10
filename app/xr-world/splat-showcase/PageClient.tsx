'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import SplatConfigurator from '@/components/xr/SplatConfigurator';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Layers,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';

const SPLAT_SCENES = [
  {
    id: 'train',
    name: 'Train Station',
    url: 'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat',
    format: 'splat' as const,
  },
  {
    id: 'garden',
    name: 'Garden Courtyard',
    url: 'https://huggingface.co/cakewalk/splat-data/resolve/main/garden.splat',
    format: 'splat' as const,
  },
  {
    id: 'bonsai',
    name: 'Bonsai Study',
    url: 'https://huggingface.co/cakewalk/splat-data/resolve/main/bonsai.splat',
    format: 'splat' as const,
  },
  {
    id: 'kitchen',
    name: 'Kitchen Interior',
    url: 'https://huggingface.co/cakewalk/splat-data/resolve/main/kitchen.splat',
    format: 'splat' as const,
  },
];

const ENGINE_SPECS = [
  { label: 'Supported Formats', detail: 'Binary .splat, .ply, and compressed .ksplat radiance fields' },
  { label: 'Progressive Streaming', detail: 'Real-time GPU sorting with smooth orbit, pan, and zoom' },
  { label: 'Multi-Scene Visibility', detail: 'Switch captures and inspect point-cloud fidelity inside WebGL2' },
  { label: 'Pano2VR Spatial Pipeline', detail: 'Unified Pano2VR & hosted Gaussian Splat delivery with instant versioned publishing' },
];

export default function SplatShowcasePage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* HEADER */}
        <header className="space-y-4 border-b border-[var(--vz-border)] pb-8">
          <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <Link
              href="/xr-world"
              className="inline-flex items-center gap-1.5 text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>VizTR XR World</span>
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href="/xr-world/vizsplat"
              className="hover:text-[var(--vz-text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              VizSplat
            </Link>
            <span aria-hidden="true">/</span>
            <span>Interactive Splat Showcase</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance">
                Real-Time VizSplat Gaussian Splatting Showcase
              </h1>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed">
                Explore photorealistic 3D Gaussian Splatting captures directly inside the browser. Use the viewport controls to switch between sample captures, toggle scene visibility, and orbit volumetric architecture with zero installation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/xr-world/vizsplat"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Launch Hosted Showcase</span>
              </Link>
              <Link
                href="/request-quote?service=vizsplat"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <span>Commission Capture</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              </Link>
            </div>
          </div>
        </header>

        {/* VIEWER WORKBENCH */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT PANEL */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 space-y-5">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)]">
                <Layers className="w-4 h-4" />
                <span>Loaded Capture Presets</span>
              </div>

              <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                Four reference <span className="font-mono text-[var(--vz-text-primary)]">.splat</span> captures are pre-registered in the viewport switcher on the right so you can compare exterior, landscape, and interior radiance fields.
              </p>

              <ul className="divide-y divide-[var(--vz-border)] border-t border-[var(--vz-border)]">
                {SPLAT_SCENES.map((scene, idx) => (
                  <li key={scene.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--vz-text-primary)] truncate">
                        0{idx + 1}. {scene.name}
                      </p>
                      <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                        {scene.format.toUpperCase()} · Streaming Radiance Field
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)]">
                <Box className="w-4 h-4" />
                <span>Engine Capabilities</span>
              </div>

              <dl className="divide-y divide-[var(--vz-border)]">
                {ENGINE_SPECS.map((spec) => (
                  <div key={spec.label} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <dt className="text-sm font-semibold text-[var(--vz-text-primary)]">
                      {spec.label}
                    </dt>
                    <dd className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                      {spec.detail}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* RIGHT LIVE VIEWPORT */}
          <div className="lg:col-span-8 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-[var(--vz-accent)]" />
                <span className="text-sm font-semibold text-[var(--vz-text-primary)]">
                  VizSplat WebGL2 Viewport
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                3D Gaussian Splatting · Interactive Orbit
              </span>
            </div>

            <div className="relative h-[600px] w-full bg-[#0A0D10]">
              <Suspense
                fallback={
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0A0D10] text-[#F3F0E9]">
                    <div className="text-center space-y-3">
                      <Loader2 className="w-7 h-7 text-[#63D7E8] animate-spin mx-auto" />
                      <p className="text-xs font-mono text-[#D5DDE3]">
                        Initializing Gaussian Splatting viewport...
                      </p>
                    </div>
                  </div>
                }
              >
                <SplatConfigurator
                  scenes={SPLAT_SCENES}
                  height="h-full w-full"
                  showControls={true}
                />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}