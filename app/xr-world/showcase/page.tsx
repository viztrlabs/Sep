'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import PlayCanvasXRViewer from '@/components/xr/PlayCanvasXRViewer';
import PlayCanvasConfigurator from '@/components/xr/PlayCanvasConfigurator';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Cpu,
  Eye,
  Globe,
  Loader2,
  QrCode,
  Settings,
} from 'lucide-react';

const CAPABILITIES = [
  { label: 'Geometry & Compression', detail: 'GLTF / GLB with Draco, Meshopt, and KTX2 textures' },
  { label: 'WebXR Sessions', detail: 'Inline 3D orbit, immersive VR headset, and mobile AR modes' },
  { label: 'Progressive Streaming', detail: 'Asset-by-asset loading with live camera controls' },
  { label: 'Zero App Install', detail: 'Runs natively across modern desktop, mobile, and headset browsers' },
];

export default function PlayCanvasShowcasePage() {
  const [activeView, setActiveView] = useState<'viewer' | 'configurator'>('viewer');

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
            <span>PlayCanvas Interactive WebXR Runtime</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance">
                Real-Time PlayCanvas WebXR Showcase
              </h1>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed">
                Inspect live GPU-accelerated architectural scenes directly in your browser. Switch between the interactive WebXR Viewer and the GLTF Material Configurator to test lighting, finishes, and camera presets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]"
                role="tablist"
                aria-label="PlayCanvas runtime mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'viewer'}
                  onClick={() => setActiveView('viewer')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeView === 'viewer'
                      ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                      : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>XR Viewer</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeView === 'configurator'}
                  onClick={() => setActiveView('configurator')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeView === 'configurator'
                      ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                      : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Material Configurator</span>
                </button>
              </div>

              <Link
                href="/xr-world/link-generator"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Share Link &amp; QR</span>
              </Link>
            </div>
          </div>
        </header>

        {/* RUNTIME STAGE */}
        {activeView === 'viewer' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT SPECS */}
            <div className="lg:col-span-4 space-y-6">
              <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 space-y-5">
                <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)]">
                  <Box className="w-4 h-4" />
                  <span>Runtime Specifications</span>
                </div>

                <dl className="divide-y divide-[var(--vz-border)]">
                  {CAPABILITIES.map((item) => (
                    <div key={item.label} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                      <dt className="text-sm font-semibold text-[var(--vz-text-primary)]">
                        {item.label}
                      </dt>
                      <dd className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                        {item.detail}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 space-y-4">
                <p className="text-xs font-mono text-[var(--vz-accent)]">
                  Authoring &amp; Delivery
                </p>
                <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                  Publish to Desktop, Mobile &amp; Headsets
                </h2>
                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                  Every PlayCanvas scene built in VizTR publishes cleanly to a branded client URL compatible with Apple Vision Pro, Meta Quest, iOS, and desktop browsers.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Link
                    href="/xr-world/webxr"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity whitespace-nowrap"
                  >
                    <span>Explore WebXR Service</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/creator/3d-editor"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                    <span>Open 3D Studio</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* RIGHT LIVE VIEWPORT */}
            <div className="lg:col-span-8 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[var(--vz-accent)]" />
                  <span className="text-sm font-semibold text-[var(--vz-text-primary)]">
                    PlayCanvas XR Viewport
                  </span>
                </div>
                <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                  WebGL2 · PlayCanvas Runtime
                </span>
              </div>

              <div className="relative h-[600px] w-full bg-[#0A0D10]">
                <Suspense
                  fallback={
                    <div className="absolute inset-0 flex items-center justify-center bg-[#0A0D10] text-[#F3F0E9]">
                      <div className="text-center space-y-3">
                        <Loader2 className="w-7 h-7 text-[#63D7E8] animate-spin mx-auto" />
                        <p className="text-xs font-mono text-[#D5DDE3]">
                          Initializing PlayCanvas WebXR runtime...
                        </p>
                      </div>
                    </div>
                  }
                >
                  <PlayCanvasXRViewer />
                </Suspense>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                  PlayCanvas Material Configurator
                </h2>
                <p className="text-xs text-[var(--vz-text-secondary)]">
                  Live PBR finish and lighting adjustment for architectural GLTF assemblies.
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--vz-accent)]">
                Interactive Material Workbench
              </span>
            </div>

            <Suspense
              fallback={
                <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-12 text-center">
                  <Loader2 className="w-7 h-7 text-[var(--vz-accent)] animate-spin mx-auto mb-3" />
                  <p className="text-xs font-mono text-[var(--vz-text-secondary)]">
                    Loading PlayCanvas Configurator...
                  </p>
                </div>
              }
            >
              <PlayCanvasConfigurator />
            </Suspense>
          </div>
        )}
      </div>
    </main>
  );
}