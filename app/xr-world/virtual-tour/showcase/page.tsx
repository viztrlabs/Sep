'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import PanoramaViewer from '@/components/viewers/PanoramaViewer';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';

interface TourRoom {
  id: string;
  title: string;
  location: string;
  hotspots: number;
  image: string;
  caption: string;
}

const TOUR_ROOMS: TourRoom[] = [
  {
    id: 'room-grand-salon',
    title: 'Grand Salon & Courtyard',
    location: 'The Obsidian Pavilion · Kyoto',
    hotspots: 12,
    image: '/images/viztr/xr-virtual-tour.jpg',
    caption: 'Double-height limestone living gallery with daylight & dusk transitions.',
  },
  {
    id: 'room-terrace',
    title: 'Cantilevered Exterior Terrace',
    location: 'Solarium Residence · Tribeca',
    hotspots: 8,
    image: '/images/viztr/hero-pavilion.jpg',
    caption: 'Reflecting pool deck with skyline horizon alignment and material tags.',
  },
  {
    id: 'room-master-suite',
    title: 'Master Suite & Timber Lounge',
    location: 'Nordic Monolith · Oslo',
    hotspots: 6,
    image: '/images/viztr/studio-interior.jpg',
    caption: 'Warm oak joinery and 2700K recessed lighting with interactive finish specs.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Select an Architectural Node',
    detail: 'Launch any 16K spherical panorama directly in the browser with adaptive tiled loading.',
  },
  {
    step: '02',
    title: 'Inspect Surfaces & Sightlines',
    detail: 'Pan, zoom, and step between connected rooms using spatial navigation hotspots.',
  },
  {
    step: '03',
    title: 'Share via URL or QR Code',
    detail: 'Distribute branded tours across sales galleries, listing portals, and VR headsets.',
  },
];

export default function MarzipanoShowcasePage() {
  const [activeRoom, setActiveRoom] = useState<TourRoom | null>(null);

  useEffect(() => {
    if (!activeRoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveRoom(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRoom]);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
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
              href="/xr-world/virtual-tour"
              className="hover:text-[var(--vz-text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Virtual Tour
            </Link>
            <span aria-hidden="true">/</span>
            <span>360° Showcase</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance">
                Interactive 360° Architectural Virtual Tour Showcase
              </h1>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed">
                Step inside multi-resolution Marzipano spherical panoramas. Click any room below to inspect architectural proportions, lighting mood, and material finish detail in interactive 360°.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveRoom(TOUR_ROOMS[0])}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-4 h-4" />
                <span>Launch 360° Tour</span>
              </button>
              <Link
                href="/xr-world/virtual-tour/tour-builder"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <span>Open Tour Studio</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              </Link>
            </div>
          </div>
        </header>

        {/* TOUR ROOM CARDS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TOUR_ROOMS.map((room, idx) => (
            <button
              key={room.id}
              type="button"
              onClick={() => setActiveRoom(room)}
              className="group text-left rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden hover:border-[var(--vz-accent)] transition-colors cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0A0D10]">
                <Image
                  src={room.image}
                  alt={room.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  referrerPolicy="no-referrer"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#0A0D10]/70 via-transparent to-transparent"
                  aria-hidden="true"
                />
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
                    Node 0{idx + 1} · {room.hotspots} Hotspots
                  </p>
                  <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors">
                    {room.title}
                  </h2>
                  <p className="text-xs font-mono text-[var(--vz-text-secondary)]">
                    {room.location}
                  </p>
                  <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed pt-1">
                    {room.caption}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)]">
                  <span>Enter 360° View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          ))}
        </section>

        {/* HOW IT WORKS */}
        <section className="pt-12 border-t border-[var(--vz-border)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="space-y-2">
                <p className="text-xs font-mono text-[var(--vz-accent)] tabular-nums">
                  {item.step}
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  {item.title}
                </h3>
                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 360° MODAL VIEWER */}
      <AnimatePresence>
        {activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#0A0D10]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
            onClick={() => setActiveRoom(null)}
            role="dialog"
            aria-modal="true"
            aria-label={activeRoom.title}
          >
            <div
              className="relative w-full max-w-6xl rounded-xl overflow-hidden border border-white/15 bg-[#101316]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4 text-[#F3F0E9]">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#63D7E8] truncate">
                    {activeRoom.location} · 360° Interactive Panorama
                  </p>
                  <h3 className="font-display text-base sm:text-lg font-bold truncate">
                    {activeRoom.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoom(null)}
                  aria-label="Close 360° viewer"
                  className="w-10 h-10 rounded-lg border border-white/15 bg-[#1B2025] hover:border-[#63D7E8] text-[#F3F0E9] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full h-[72vh] bg-[#0A0D10]">
                <PanoramaViewer
                  activePanoramaUrl={activeRoom.image}
                  activePanoramaTitle={activeRoom.title}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
