'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
  Camera,
  Film,
  Box,
  Smartphone,
  Glasses,
  Compass,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';

export type PrimaryDivision = 'studio' | 'xr-world';

interface ServicePreviewImage {
  src: string;
  alt: string;
  caption: string;
  tag: string;
}

interface VerticalServiceOption {
  id: UnifiedServiceMode;
  division: PrimaryDivision;
  code: string;
  label: string;
  subtitle: string;
  spec: string;
  turnaround: string;
  highlights: string[];
  serviceHref: string;
  quoteHref: string;
  icon: React.ComponentType<{ className?: string }>;
  images: ServicePreviewImage[];
}

const STUDIO_ITEMS: VerticalServiceOption[] = [
  {
    id: 'still-renders',
    division: 'studio',
    code: 'ST 01',
    label: 'Still',
    subtitle: '8K Exterior & Interior Architectural Stills',
    spec: 'Corona Spectral 8K UHD · Interactive Clay vs. Final Lighting Pass',
    turnaround: '4–7 Business Days',
    highlights: [
      'Physically calibrated blue-hour, golden-hour & daylight sun studies',
      'Board-formed concrete, fluted stone & bespoke FF&E material shaders',
      'Print-ready 8K TIFF/JPG plates with interactive client clay review',
    ],
    serviceHref: '/studio/still-renders',
    quoteHref: '/request-quote?service=still-renders',
    icon: Camera,
    images: [
      {
        src: '/images/viztr/studio-exterior.jpg',
        alt: '8K twilight architectural exterior still render of luxury modern villa',
        caption: 'Twilight Exterior Hero Plate',
        tag: '8K UHD',
      },
      {
        src: '/images/viztr/studio-interior.jpg',
        alt: '8K photorealistic architectural interior still render with daylight illumination',
        caption: 'Solarium Penthouse Interior',
        tag: 'Daylight',
      },
      {
        src: '/images/viztr/hero-pavilion.jpg',
        alt: '8K cantilevered architectural pavilion architectural visualization',
        caption: 'Cantilever Pavilion Study',
        tag: 'Spectral',
      },
    ],
  },
  {
    id: 'walkthrough-animation',
    division: 'studio',
    code: 'ST 02',
    label: 'Animation',
    subtitle: '4K 60fps Cinema Walkthroughs & Film',
    spec: '4K 60fps ACES Graded Cinema Reel · Steadicam & Aerial Choreography',
    turnaround: '2–3 Weeks',
    highlights: [
      'Continuous eye-level walkthrough sequences from arrival to terrace',
      'Animated water caustics, foliage sway & twilight illumination sweeps',
      'Master 4K reel plus 30-second investor & social cutdowns',
    ],
    serviceHref: '/studio/walkthrough-animation',
    quoteHref: '/request-quote?service=walkthrough-animation',
    icon: Film,
    images: [
      {
        src: '/images/viztr/studio-animation.jpg',
        alt: '4K 60fps architectural cinema animation frame showing evening illumination',
        caption: '4K Arrival Cinema Sequence',
        tag: '60 FPS',
      },
      {
        src: '/images/viztr/studio-walkthrough.jpg',
        alt: 'Steadicam architectural walkthrough frame gliding across luxury terrace',
        caption: 'Steadicam Terrace Walkthrough',
        tag: 'ACES Film',
      },
      {
        src: '/images/viztr/hero-pavilion.jpg',
        alt: 'Aerial twilight sweep of architectural pavilion for pre-sales film',
        caption: 'Twilight Aerial Sweep',
        tag: '4K Master',
      },
    ],
  },
];

const XR_WORLD_ITEMS: VerticalServiceOption[] = [
  {
    id: 'webxr',
    division: 'xr-world',
    code: 'XR 01',
    label: 'webXR',
    subtitle: 'Zero-Install Interactive 3D Architecture',
    spec: 'Three.js & IWSDK (WebGL2/WebXR) · 60 FPS Real-Time Orbit & Lighting Presets',
    turnaround: '2–3 Weeks',
    highlights: [
      'Instant browser launch with Draco-compressed architectural PBR geometry',
      'Live twilight, golden hour & clay wireframe inspection directly in-viewport',
      'Branded /experience/[slug] link embeddable on any developer portal',
    ],
    serviceHref: '/xr-world/webxr',
    quoteHref: '/request-quote?service=webxr',
    icon: Box,
    images: [
      {
        src: '/images/viztr/xr-webxr.jpg',
        alt: 'Interactive browser-native Three.js and IWSDK WebGL2 architectural 3D pavilion',
        caption: 'Real-Time WebGL2 Orbit View',
        tag: 'WebGL2',
      },
      {
        src: '/images/viztr/hero-pavilion.jpg',
        alt: 'Architectural lighting preset switch inside WebXR spatial scene',
        caption: 'Live Lighting Preset Switch',
        tag: '60 FPS',
      },
      {
        src: '/images/viztr/studio-exterior.jpg',
        alt: 'Physically based architectural exterior shaders running in browser',
        caption: 'Draco PBR Exterior Mesh',
        tag: 'Zero-Install',
      },
    ],
  },
  {
    id: 'webar',
    division: 'xr-world',
    code: 'XR 02',
    label: 'webAR',
    subtitle: 'Surface-Tracking & Instant Mobile QR Simulation',
    spec: 'Apple Quick Look (USDZ) + Android GLB · 1:50 Tabletop & 1:1 Scale',
    turnaround: '1–2 Weeks',
    highlights: [
      'Project true-to-scale buildings onto conference tables or physical sites',
      'Zero app downloads — scan brochure QR with native iOS or Android camera',
      'Live desktop tabletop AR reticle simulation built into the review hub',
    ],
    serviceHref: '/xr-world/webar',
    quoteHref: '/request-quote?service=webar',
    icon: Smartphone,
    images: [
      {
        src: '/images/viztr/xr-webar.jpg',
        alt: 'WebAR architectural scale model projected onto a real-world surface',
        caption: '1:50 Tabletop Surface AR',
        tag: 'USDZ / GLB',
      },
      {
        src: '/images/viztr/xr-webxr.jpg',
        alt: 'Interactive AR placement reticle and mobile scale preview',
        caption: 'Mobile QR Instant Placement',
        tag: 'Quick Look',
      },
      {
        src: '/images/viztr/studio-exterior.jpg',
        alt: 'On-site 1:1 architectural massing preview in augmented reality',
        caption: 'On-Site 1:1 Massing Check',
        tag: 'No App',
      },
    ],
  },
  {
    id: 'virtual-reality',
    division: 'xr-world',
    code: 'XR 03',
    label: 'Virtual Reality',
    subtitle: 'Headset-Ready 1:1 Scale Immersion',
    spec: 'WebXR Device API · Meta Quest 3 & Apple Vision Pro · 90 FPS',
    turnaround: '3–4 Weeks',
    highlights: [
      'True human-scale 1:1 spatial validation before structural excavation',
      'Curated architectural teleport waypoints with baked global illumination',
      'Automatic desktop & tablet orbit fallback for remote stakeholders',
    ],
    serviceHref: '/xr-world/virtual-reality',
    quoteHref: '/request-quote?service=virtual-reality',
    icon: Glasses,
    images: [
      {
        src: '/images/viztr/xr-vr.jpg',
        alt: 'Headset-ready 1:1 scale virtual reality architectural walkthrough',
        caption: '1:1 Headset Spatial Immersion',
        tag: '90 FPS VR',
      },
      {
        src: '/images/viztr/studio-interior.jpg',
        alt: 'Baked global illumination interior room prepared for VR inspection',
        caption: 'Baked GI Interior Volume',
        tag: 'Quest 3',
      },
      {
        src: '/images/viztr/xr-virtual-tour.jpg',
        alt: 'Curated architectural teleport nodes inside WebXR VR environment',
        caption: 'Teleport Waypoint Suite',
        tag: 'Vision Pro',
      },
    ],
  },
  {
    id: 'virtual-tour',
    division: 'xr-world',
    code: 'XR 04',
    label: 'Virtual Tour',
    subtitle: '16K Three.js SPHR 360° Panorama Navigation',
    spec: '16K Three.js SPHR + 60fps Radar · Synchronized Floorplan Minimap',
    turnaround: '1–2 Weeks',
    highlights: [
      'Razor-sharp 16K equirectangular clarity streamed smoothly over mobile data',
      'Interactive clickable floorplan radar and room-to-room spatial hotspots',
      'Embedded material spec cards and client markup comments per room',
    ],
    serviceHref: '/xr-world/virtual-tour',
    quoteHref: '/request-quote?service=virtual-tour',
    icon: Compass,
    images: [
      {
        src: '/images/viztr/xr-virtual-tour.jpg',
        alt: '16K Three.js SPHR 360-degree panoramic architectural room navigation',
        caption: '16K Multi-Res 360° Panorama',
        tag: 'Three.js SPHR',
      },
      {
        src: '/images/viztr/studio-interior.jpg',
        alt: 'Interior living room node with interactive floorplan radar minimap',
        caption: 'Floorplan Radar Room Node',
        tag: '360° Tour',
      },
      {
        src: '/images/viztr/studio-walkthrough.jpg',
        alt: 'Linked exterior terrace panoramic hotspot in architectural virtual tour',
        caption: 'Linked Terrace Hotspots',
        tag: 'Tile Stream',
      },
    ],
  },
  {
    id: 'vizsplat',
    division: 'xr-world',
    code: 'XR 05',
    label: 'VizSplat',
    subtitle: 'Photorealistic 3D Gaussian Splatting',
    spec: 'SuperSplat Pipeline · Compressed .sog/.splat WebGL2 Streaming',
    turnaround: '1–2 Weeks',
    highlights: [
      'Preserves fine glass refraction, heritage masonry & organic site context',
      'Sub-18MB compressed splat streams with guided architectural bookmarks',
      'Editable directly inside VizTR SuperSplat Studio for clean bounds',
    ],
    serviceHref: '/xr-world/vizsplat',
    quoteHref: '/request-quote?service=vizsplat',
    icon: Sparkles,
    images: [
      {
        src: '/images/viztr/xr-vizsplat.jpg',
        alt: 'Photorealistic 3D Gaussian Splatting architectural capture in browser',
        caption: '3D Gaussian Splatting Field',
        tag: '.SOG Splat',
      },
      {
        src: '/images/viztr/hero-pavilion.jpg',
        alt: 'High-fidelity radiance field capture preserving glass reflection and foliage',
        caption: 'Radiance Field Site Context',
        tag: 'Sub-18MB',
      },
      {
        src: '/images/viztr/xr-webxr.jpg',
        alt: 'SuperSplat camera bookmark inspection inside WebGL2 viewer',
        caption: 'Guided Splat Bookmarks',
        tag: 'SuperSplat',
      },
    ],
  },
];

const ALL_OPTIONS = [...STUDIO_ITEMS, ...XR_WORLD_ITEMS];

interface CoordinatedServiceNavigatorProps {
  activeService: UnifiedServiceMode;
  onSelectService: (serviceId: UnifiedServiceMode) => void;
}

export default function CoordinatedServiceNavigator({
  activeService,
  onSelectService,
}: CoordinatedServiceNavigatorProps) {
  const [plateByService, setPlateByService] = useState<Partial<Record<UnifiedServiceMode, number>>>({});

  const activeOption = ALL_OPTIONS.find((item) => item.id === activeService) || XR_WORLD_ITEMS[0];
  const activeDivision: PrimaryDivision = activeOption.division;
  const visibleItems = activeDivision === 'studio' ? STUDIO_ITEMS : XR_WORLD_ITEMS;
  const activeImageIndex = plateByService[activeOption.id] ?? 0;
  const activeImage = activeOption.images[activeImageIndex] || activeOption.images[0];

  const handleDivisionChange = (nextDivision: PrimaryDivision) => {
    if (nextDivision === activeDivision) return;
    if (nextDivision === 'studio') {
      onSelectService('still-renders');
    } else {
      onSelectService('webxr');
    }
  };

  const handleSelectPlate = (index: number) => {
    setPlateByService((prev) => ({ ...prev, [activeOption.id]: index }));
  };

  return (
    <div className="rounded-2xl bg-[#090d16]/90 border border-white/10 backdrop-blur-xl text-[#F3F0E9] shadow-2xl overflow-hidden">
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* LEFT / TOP ZONE: Horizontal Primary Category Switcher + Active Discipline Briefing & Visuals */}
        <div className="md:col-span-7 lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-6 border-b md:border-b-0 md:border-r border-white/10">
          {/* Top Row: Horizontal Primary Division Switcher (Studio vs XR World) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div
              role="tablist"
              aria-label="Primary VizTR division switcher"
              className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#0f1626] border border-white/10 self-start"
            >
              {[
                { id: 'studio' as const, label: 'Studio', count: '02' },
                { id: 'xr-world' as const, label: 'XR World', count: '05' },
              ].map((div) => {
                const isSelected = activeDivision === div.id;
                return (
                  <button
                    key={div.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleDivisionChange(div.id)}
                    className={`relative px-4 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                      isSelected
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[0_0_20px_-6px_rgba(34,211,238,0.55)]'
                        : 'text-[#929BA4] hover:text-[#F3F0E9] border border-transparent'
                    }`}
                  >
                    <span>{div.label}</span>
                    <span className="font-mono text-[10px] opacity-75 tabular-nums">{div.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-mono text-[#929BA4] flex items-center gap-2">
              <span className="text-cyan-300 font-semibold">{activeOption.code}</span>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <span>Synced with live viewport above</span>
            </div>
          </div>

          {/* Mobile Horizontal Swipeable Service Pill Row (< 768px) */}
          <div className="md:hidden -mx-1 px-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={`mobile-${activeDivision}`}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-center gap-2 overflow-x-auto pb-1"
                role="tablist"
                aria-label={`${activeDivision === 'studio' ? 'Studio' : 'XR World'} services`}
              >
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeOption.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectService(item.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-display font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-[#101829]/80 border-white/10 text-[#D6DADF]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]' : 'bg-white/25'
                        }`}
                        aria-hidden="true"
                      />
                      <Icon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Contextual Active Discipline Briefing + Service-Synced Visual Showcase */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeOption.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 flex-1 items-stretch"
            >
              {/* Briefing Copy & Actions */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-[#929BA4]">
                    <span className="text-cyan-300 font-semibold">
                      {activeDivision === 'studio' ? 'VizTR Studio Division' : 'VizTR XR World Division'}
                    </span>
                    <span className="text-white/25" aria-hidden="true">
                      ·
                    </span>
                    <span>{activeOption.turnaround}</span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F3F0E9] leading-tight">
                      {activeOption.label} — {activeOption.subtitle}
                    </h3>
                    <p className="text-xs font-mono text-cyan-300/85 mt-1.5">{activeOption.spec}</p>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {activeOption.highlights.map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-sm text-[#D6DADF]">
                        <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={activeOption.quoteHref}
                    prefetch={false}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] font-display font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Commission {activeOption.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href={activeOption.serviceHref}
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-semibold text-[#F3F0E9] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Inspect Technical Specs</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300" />
                  </Link>
                </div>
              </div>

              {/* Service-Synced Architectural Image Gallery */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-2.5">
                <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-white/10 bg-[#05080f] shadow-lg">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeOption.id}-${activeImage.src}-${activeImageIndex}`}
                      initial={{ opacity: 0, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0"
                    >
                      <Image
                        src={activeImage.src}
                        alt={activeImage.alt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 420px"
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#090d16]/90 via-[#090d16]/40 to-transparent pointer-events-none" />
                      <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2 pointer-events-none">
                        <span className="text-xs font-display font-semibold text-[#F3F0E9] truncate">
                          {activeImage.caption}
                        </span>
                        <span className="text-[10px] font-mono text-cyan-300 whitespace-nowrap shrink-0">
                          {activeImage.tag}
                        </span>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* 3-Plate Thumbnail Selector */}
                <div className="grid grid-cols-3 gap-2" role="group" aria-label={`${activeOption.label} reference frames`}>
                  {activeOption.images.map((img, idx) => {
                    const isPlateSelected = idx === activeImageIndex;
                    return (
                      <button
                        key={`${activeOption.id}-thumb-${idx}`}
                        type="button"
                        onClick={() => handleSelectPlate(idx)}
                        aria-label={`View ${img.caption}`}
                        aria-pressed={isPlateSelected}
                        className={`group relative aspect-[16/10] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                          isPlateSelected
                            ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                            : 'border-white/10 opacity-70 hover:opacity-100 hover:border-white/30'
                        }`}
                      >
                        <Image
                          src={img.src}
                          alt={img.alt}
                          fill
                          sizes="(max-width: 1024px) 30vw, 130px"
                          referrerPolicy="no-referrer"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090d16]/85 to-transparent px-1.5 py-1 text-left">
                          <span className="block text-[9px] font-mono text-[#F3F0E9] truncate">
                            {img.tag}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* RIGHT-SIDE DOCKED DYNAMIC VERTICAL MENU (Tablet & Desktop >= 768px) */}
        <div className="hidden md:flex md:col-span-5 lg:col-span-4 p-5 sm:p-6 bg-[#0b101c]/90 flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#929BA4] px-1">
              <span className="text-cyan-300 font-semibold">
                {activeDivision === 'studio' ? 'Studio Deliverables' : 'XR World Runtimes'}
              </span>
              <span className="tabular-nums">{visibleItems.length} Formats</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`desktop-list-${activeDivision}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                role="tablist"
                aria-orientation="vertical"
                aria-label={`${activeDivision === 'studio' ? 'Studio' : 'XR World'} vertical service menu`}
                className="flex flex-col gap-2"
              >
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeOption.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectService(item.id)}
                      className={`group w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                        isActive
                          ? 'bg-cyan-500/15 border-cyan-400/50 text-[#F3F0E9] shadow-[0_8px_24px_-12px_rgba(34,211,238,0.45)]'
                          : 'bg-[#101829]/65 border-white/8 text-[#D6DADF] hover:border-white/20 hover:bg-[#141e33]'
                      }`}
                    >
                      {/* Glowing cyan indicator dot (static, high-craft) */}
                      <span className="mt-1.5 flex items-center justify-center shrink-0">
                        <span
                          className={`w-2 h-2 rounded-full transition-colors ${
                            isActive
                              ? 'bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                              : 'bg-white/20 group-hover:bg-cyan-400/60'
                          }`}
                        />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-display text-sm font-bold truncate ${
                              isActive ? 'text-cyan-200' : 'text-[#F3F0E9]'
                            }`}
                          >
                            {item.label}
                          </span>
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? 'text-cyan-300' : 'text-[#929BA4] group-hover:text-cyan-300'
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-[#929BA4] leading-snug mt-0.5 line-clamp-1">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="pt-3 border-t border-white/10 text-[11px] font-mono text-[#6C7680] flex items-center justify-between px-1">
            <span>Select any item to switch viewport</span>
            <span className="text-cyan-400/80">Live Sync</span>
          </div>
        </div>
      </div>
    </div>
  );
}
