'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, Box, Compass, QrCode } from 'lucide-react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { useAppStore } from '@/lib/store';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import LiveXRWorldDashboard from '@/components/landing/LiveXRWorldDashboard';
import SpatialQRPopover, { type SpatialQRTarget } from '@/components/landing/SpatialQRPopover';
import type { UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';

const COMPARISON_ROWS = [
  {
    metric: 'Launch Friction',
    viztr: 'Instant — 1 click URL or QR scan',
    legacy: '5–10 minute App Store download',
  },
  {
    metric: 'Device Reach',
    viztr: 'Desktop, iOS, Android & WebXR Headsets',
    legacy: 'Restricted OS & hardware installs',
  },
  {
    metric: 'Content Updates',
    viztr: 'Versioned publish directly from VizTR Platform',
    legacy: 'Requires app rebuild & store review',
  },
  {
    metric: 'Client & Buyer Sharing',
    viztr: 'Single branded /experience URL + vector QR',
    legacy: 'High drop-off at download gate',
  },
];

export default function XRWorldHubPage() {
  const { openModelViewer, openPanorama } = useAppStore();
  const [activeService, setActiveService] = useState<UnifiedServiceMode>('vizsplat');
  const [qrTarget, setQrTarget] = useState<SpatialQRTarget | null>(null);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* HERO */}
      <section className="relative w-full min-h-[78vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/xr-webxr.jpg"
            alt="VizTR XR World Interactive Spatial Platform"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/55 to-[#0A0D10]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">VizTR XR World · 5 Services</span>
              <span className="text-white/35">·</span>
              <span>WebXR · WebAR · Virtual Reality · Virtual Tour · VizSplat</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Zero-Install Interactive Architecture in Every Browser
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Publish real-time PlayCanvas WebXR scenes, table-scale WebAR models, headset-ready Virtual Reality, 16K Marzipano Virtual Tours, and VizSplat Gaussian Splatting captures directly to branded project URLs and QR codes.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors"
              >
                <span>Commission an XR Experience</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={() => openModelViewer('', 'Interactive WebXR Architecture Preview')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#63D7E8]" />
                <span>Launch 3D Orbit Demo</span>
              </button>

              <button
                type="button"
                onClick={() => openPanorama('/images/viztr/xr-virtual-tour.jpg', '360° Architectural Tour Preview')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#63D7E8]" />
                <span>Launch 360° Tour</span>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* LIVE SPATIAL & STUDIO RUNTIME (SparkJS 2.0 LoD + IWSDK Spatial UI + Universal Import) */}
      <LiveXRWorldDashboard
        activeService={activeService}
        onSelectService={setActiveService}
        onOpenQR={setQrTarget}
      />

      {/* 5 OFFICIAL XR WORLD SERVICES (2+3 BENTO OF FULL-BLEED ANIMATED CARDS) */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Interactive Spatial Formats
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Five browser-native XR World disciplines
            </h2>
            <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
              Engineered for honest device detection, graceful fallbacks, and instant URL or QR distribution without third-party app installs.
            </p>
          </div>

          <Link
            href="/xr-world/link-generator"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-sm font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4 text-[var(--vz-accent)]" />
            <span>QR &amp; Experience Link Tools</span>
          </Link>
        </div>

        {/* Top 2 Hero XR Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {XR_WORLD_SERVICES.slice(0, 2).map((svc, idx) => (
            <SpatialMediaCard
              key={svc.id}
              index={idx}
              href={svc.href}
              image={svc.image}
              title={svc.title}
              subtitle={svc.subtitle}
              description={svc.description}
              kicker={`XR ${svc.number}`}
              meta={[svc.engineOrTool.split('·')[0].trim(), svc.turnaround]}
              actionLabel={`Explore ${svc.shortTitle}`}
              aspectClass="aspect-[16/10]"
              secondaryAction={
                svc.id === 'webxr'
                  ? {
                      label: 'Test 3D',
                      icon: <Box className="w-3.5 h-3.5" />,
                      onClick: () => openModelViewer('', svc.title),
                    }
                  : undefined
              }
            />
          ))}
        </div>

        {/* Bottom 3 XR Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {XR_WORLD_SERVICES.slice(2).map((svc, idx) => (
            <SpatialMediaCard
              key={svc.id}
              index={idx + 2}
              href={svc.href}
              image={svc.image}
              title={svc.title}
              subtitle={svc.subtitle}
              description={svc.description}
              kicker={`XR ${svc.number}`}
              meta={[svc.turnaround]}
              actionLabel={`Explore ${svc.shortTitle}`}
              aspectClass="aspect-[4/3]"
              secondaryAction={
                svc.id === 'virtual-tour'
                  ? {
                      label: 'Try 360°',
                      icon: <Compass className="w-3.5 h-3.5" />,
                      onClick: () => openPanorama('/images/viztr/xr-virtual-tour.jpg', svc.title),
                    }
                  : undefined
              }
            />
          ))}
        </div>
      </section>

      {/* ZERO-INSTALL VS NATIVE APP COMPARISON */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-t border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Frictionless Delivery
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Zero-install Browser XR vs Legacy Native Apps
            </h2>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
            <div className="grid grid-cols-3 gap-4 px-6 py-4 bg-[var(--vz-bg-elevated)] border-b border-[var(--vz-border)] text-xs font-mono uppercase tracking-wider">
              <div className="text-[var(--vz-text-tertiary)]">Capability</div>
              <div className="text-[var(--vz-accent)] font-bold">VizTR XR World</div>
              <div className="text-[var(--vz-text-tertiary)]">Legacy Native App</div>
            </div>
            <div className="divide-y divide-[var(--vz-border)] text-sm">
              {COMPARISON_ROWS.map((row) => (
                <div key={row.metric} className="grid grid-cols-3 gap-4 px-6 py-4 items-center">
                  <div className="font-semibold text-[var(--vz-text-primary)]">{row.metric}</div>
                  <div className="font-medium text-[var(--vz-accent)]">{row.viztr}</div>
                  <div className="text-[var(--vz-text-secondary)]">{row.legacy}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <SpatialQRPopover target={qrTarget} onClose={() => setQrTarget(null)} />
    </main>
  );
}
