'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Film, Box, QrCode } from 'lucide-react';
import type { SpatialQRTarget } from '@/components/landing/SpatialQRPopover';

const ArchitecturalSpatialCanvas = dynamic(
  () => import('@/components/landing/ArchitecturalSpatialCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#0E1318] flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#929BA4]">
        <Box className="w-5 h-5 text-[#63D7E8]" />
        <span>Initializing real-time WebGL architectural scene…</span>
      </div>
    ),
  }
);

const STUDIO_PLATES = [
  {
    id: 'twilight',
    label: 'Exterior · 8K Twilight',
    src: '/images/viztr/hero-pavilion.jpg',
    caption: 'Nordic Cliffside Pavilion · 8K Spectral Pass · Board-Formed Concrete',
  },
  {
    id: 'interior',
    label: 'Interior · 8K Daylight',
    src: '/images/viztr/studio-interior.jpg',
    caption: 'Solarium Travertine Penthouse · 8K Ray-Traced Salon',
  },
];

interface DualDivisionHeroProps {
  onOpenQR: (target: SpatialQRTarget) => void;
}

export default function DualDivisionHero({ onOpenQR }: DualDivisionHeroProps) {
  const [heroTab, setHeroTab] = useState<'studio' | 'spatial'>('studio');
  const [studioPlateIdx, setStudioPlateIdx] = useState(0);

  const activePlate = STUDIO_PLATES[studioPlateIdx];

  return (
    <section className="relative pt-24 sm:pt-28 pb-14 sm:pb-20 overflow-hidden bg-[#101316] text-[#F3F0E9] border-b border-[#252C33]">
      {/* Subtle architectural ambient backdrop */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <Image
          src="/images/viztr/hero-pavilion.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          referrerPolicy="no-referrer"
          className="object-cover object-center opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#101316]/90 via-[#101316]/85 to-[#101316]" />
      </div>

      <div className="vz-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: High-ROI B2B Value Proposition */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 flex flex-col justify-between gap-8 py-2"
          >
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-[#D6DADF]">
                <span className="text-[#63D7E8] font-semibold">VizTR Studio &amp; XR World</span>
                <span className="text-white/35" aria-hidden="true">
                  ·
                </span>
                <span>Visual · Tech · Reality</span>
              </div>

              <h1 className="font-display vz-hero-title font-bold text-[#F3F0E9]">
                Architectural Visualization &amp; Spatial Reality, Engineered for Unbuilt Spaces
              </h1>

              <p className="text-base sm:text-[17px] text-[#D6DADF] leading-relaxed">
                High-fidelity 8K stills, 4K walkthrough cinema, and zero-install WebXR experiences engineered to
                pre-sell luxury architecture before ground breaks.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  href="/request-quote"
                  prefetch={false}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Request a Quote</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="#custom-scope"
                  prefetch={false}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-white/20 bg-[#1B2025]/80 hover:border-[#63D7E8] text-[#F3F0E9] font-display font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Estimate Scope</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Quiet B2B Outcomes Summary Strip */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10">
              <div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#F3F0E9] tabular-nums">42%</div>
                <div className="text-[11px] sm:text-xs text-[#929BA4] mt-0.5 leading-snug">
                  Pre-sales closed before excavation
                </div>
              </div>
              <div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#F3F0E9] tabular-nums">1.7s</div>
                <div className="text-[11px] sm:text-xs text-[#929BA4] mt-0.5 leading-snug">
                  Zero-install mobile WebXR launch
                </div>
              </div>
              <div>
                <div className="font-mono text-lg sm:text-xl font-bold text-[#F3F0E9] tabular-nums">7–14d</div>
                <div className="text-[11px] sm:text-xs text-[#929BA4] mt-0.5 leading-snug">
                  Fixed-milestone studio delivery
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Interactive Dual-Division Preview Stage */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col rounded-2xl border border-[#303941] bg-[#14181D] overflow-hidden shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]"
          >
            {/* Interactive Viewport */}
            <div className="relative w-full aspect-[16/10] lg:flex-1 lg:min-h-[430px] bg-[#0E1318] overflow-hidden">
              {heroTab === 'studio' ? (
                <>
                  <Image
                    src={activePlate.src}
                    alt={activePlate.caption}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    referrerPolicy="no-referrer"
                    className="object-cover object-center transition-opacity duration-300"
                  />
                  {/* Subtle cinema depth gradient & micro film-grain vignette */}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#101316]/90 via-transparent to-[#101316]/30 pointer-events-none"
                    aria-hidden="true"
                  />

                  {/* Quiet Top Spec Readout */}
                  <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-2">
                    <span className="px-3 py-1.5 rounded-lg bg-[#101316]/85 border border-white/15 text-[11px] font-mono text-[#D6DADF]">
                      8K Master · 4K 60fps Cinema Grade
                    </span>

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#101316]/85 border border-white/15">
                      {STUDIO_PLATES.map((plate, idx) => (
                        <button
                          key={plate.id}
                          type="button"
                          onClick={() => setStudioPlateIdx(idx)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                            studioPlateIdx === idx
                              ? 'bg-[#63D7E8] text-[#101316] font-semibold'
                              : 'text-[#D6DADF] hover:text-white'
                          }`}
                        >
                          {plate.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bottom Frame Caption + Quick Switch Hint */}
                  <div className="absolute bottom-4 left-4 right-4 z-10 flex flex-wrap items-end justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono text-[#63D7E8] font-semibold">Studio Media Preview</div>
                      <div className="text-xs sm:text-sm text-[#F3F0E9] font-medium">{activePlate.caption}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeroTab('spatial')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101316]/90 border border-[#63D7E8]/50 hover:bg-[#63D7E8] hover:text-[#101316] text-xs font-semibold text-[#63D7E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>Orbit Live 3D Model</span>
                    </button>
                  </div>
                </>
              ) : (
                <ArchitecturalSpatialCanvas
                  initialMode="twilight"
                  title="Nordic Cliffside Pavilion · Zero-Install WebXR"
                />
              )}
            </div>

            {/* Inline Dual-Division Tab Selector Bar */}
            <div className="p-3 sm:p-4 bg-[#101316] border-t border-[#252C33] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Switch hero preview between Studio Media and Spatial Reality"
                className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#1B2025] border border-[#303941]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroTab === 'studio'}
                  onClick={() => setHeroTab('studio')}
                  className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    heroTab === 'studio'
                      ? 'bg-[#63D7E8] text-[#101316]'
                      : 'text-[#D6DADF] hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span>Studio Media | 8K / 4K Cinema</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroTab === 'spatial'}
                  onClick={() => setHeroTab('spatial')}
                  className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    heroTab === 'spatial'
                      ? 'bg-[#63D7E8] text-[#101316]'
                      : 'text-[#D6DADF] hover:text-white'
                  }`}
                >
                  <Box className="w-3.5 h-3.5 shrink-0" />
                  <span>Spatial Reality | Real-Time WebXR</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenQR({
                    title: 'Nordic Cliffside Pavilion — Live WebXR',
                    subtitle: 'Scan on iOS or Android to inspect the interactive architectural model in your browser.',
                    experiencePath: '/experience/nordic-pavilion-webxr',
                    formatLabel: 'WebXR / WebAR',
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#303941] hover:border-[#63D7E8] text-xs font-mono text-[#D6DADF] hover:text-[#63D7E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Mobile AR QR</span>
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
