'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Box,
  Film,
  Sparkles,
} from 'lucide-react';
import type { UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  projectTitle: string;
  location: string;
  image: string;
  targetService: UnifiedServiceMode;
  isCinemaMotion?: boolean;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-pavilion',
    eyebrow: 'Architecture & Spatial Showcase',
    title: 'See Every Space Clearly Before Ground Breaks',
    projectTitle: 'Nordic Cliffside Pavilion',
    location: 'Oslo Fjord, Norway',
    image: '/images/viztr/hero-pavilion.jpg',
    targetService: 'webxr',
  },
  {
    id: 'slide-harbor',
    eyebrow: 'Architectural Walkthroughs & Cinema',
    title: 'Walkthrough Films That Bring Unbuilt Developments to Life',
    projectTitle: 'Harbor Cultural Tower Film',
    location: 'Vancouver, Canada',
    image: '/images/viztr/studio-animation.jpg',
    targetService: 'walkthrough-animation',
    isCinemaMotion: true,
  },
  {
    id: 'slide-webar',
    eyebrow: 'Tabletop AR · Instant QR Launch',
    title: 'Place Your Building on Any Table With One Quick Scan',
    projectTitle: 'Azure Horizon Towers',
    location: 'Dubai, UAE',
    image: '/images/viztr/xr-webar.jpg',
    targetService: 'webar',
  },
  {
    id: 'slide-vr',
    eyebrow: '1:1 Scale Virtual Reality',
    title: 'Step Inside Every Room at True Human Scale',
    projectTitle: 'Alpine Concrete Gallery',
    location: 'Zermatt, Switzerland',
    image: '/images/viztr/xr-vr.jpg',
    targetService: 'virtual-reality',
  },
  {
    id: 'slide-tour',
    eyebrow: '360° Guided Virtual Tours',
    title: 'Move Room to Room With a Live Floorplan Map',
    projectTitle: 'Solarium Penthouse Tour',
    location: 'Tribeca, New York',
    image: '/images/viztr/xr-virtual-tour.jpg',
    targetService: 'virtual-tour',
  },
  {
    id: 'slide-solarium',
    eyebrow: 'Exterior & Interior Still Renders',
    title: 'Print-Ready Daylight and Twilight Architectural Photography',
    projectTitle: 'Solarium Travertine Residence',
    location: 'Tribeca, New York',
    image: '/images/viztr/studio-interior.jpg',
    targetService: 'still-renders',
  },
  {
    id: 'slide-conservatory',
    eyebrow: 'VizSplat Site Capture',
    title: 'Real-World Properties Captured With Natural Light and Glass',
    projectTitle: 'Heritage Conservatory Capture',
    location: 'Edinburgh, Scotland',
    image: '/images/viztr/xr-vizsplat.jpg',
    targetService: 'vizsplat',
  },
];

interface FullScreenMediaHeroProps {
  activeSlideIdx?: number;
  onSelectSlideIdx?: (idx: number) => void;
  paused?: boolean;
  onTogglePause?: () => void;
  onLaunchXRDashboard: (serviceId?: UnifiedServiceMode) => void;
}

export default function FullScreenMediaHero({
  activeSlideIdx,
  onSelectSlideIdx,
  paused: controlledPaused,
  onTogglePause,
  onLaunchXRDashboard,
}: FullScreenMediaHeroProps) {
  const [internalIdx, setInternalIdx] = useState(0);
  const [internalPaused, setInternalPaused] = useState(false);

  const isControlled = typeof activeSlideIdx === 'number' && typeof onSelectSlideIdx === 'function';
  const currentIdx = isControlled ? activeSlideIdx : internalIdx;
  const isPaused = typeof controlledPaused === 'boolean' ? controlledPaused : internalPaused;

  const setSlide = useCallback(
    (next: number) => {
      const normalized = ((next % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length;
      if (isControlled && onSelectSlideIdx) {
        onSelectSlideIdx(normalized);
      } else {
        setInternalIdx(normalized);
      }
    },
    [isControlled, onSelectSlideIdx]
  );

  const slide = HERO_SLIDES[currentIdx] || HERO_SLIDES[0];

  const goNext = useCallback(() => {
    setSlide(currentIdx + 1);
  }, [currentIdx, setSlide]);

  const goPrev = useCallback(() => {
    setSlide(currentIdx - 1);
  }, [currentIdx, setSlide]);

  // Self-managed rotation only when parent does not coordinate slides
  useEffect(() => {
    if (isControlled || isPaused) return;
    const timer = window.setInterval(() => {
      setInternalIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isControlled, isPaused]);

  const handleTogglePause = () => {
    if (onTogglePause) {
      onTogglePause();
    } else {
      setInternalPaused((p) => !p);
    }
  };

  return (
    <section
      aria-label="VizTR architectural visualization showcase hero"
      className="relative min-h-[100dvh] w-full flex flex-col justify-end overflow-hidden bg-[#090d16] text-[#F3F0E9]"
    >
      {/* Full-bleed adaptive edge-to-edge media carousel */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence mode="sync">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, scale: slide.isCinemaMotion ? 1.07 : 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <Image
              src={slide.image}
              alt={`${slide.projectTitle} — ${slide.eyebrow}`}
              fill
              priority={currentIdx === 0}
              sizes="100vw"
              referrerPolicy="no-referrer"
              className="object-cover object-center"
            />
          </motion.div>
        </AnimatePresence>

        {/* Measured obsidian architectural contrast scrims */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/45 to-[#090d16]/30"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090d16]/85 via-[#090d16]/35 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Main Hero Overlay Content */}
      <div className="vz-container relative z-10 pt-24 pb-8 sm:pt-32 sm:pb-14 flex flex-col gap-6 sm:gap-10">
        <div className="max-w-3xl space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-mono text-[#63D7E8] font-semibold">
            <span>{slide.eyebrow}</span>
          </div>

          <h1 className="font-display vz-hero-title font-bold text-[#F3F0E9]">
            {slide.title}
          </h1>

          <p className="text-sm sm:text-lg text-[#D6DADF] max-w-2xl leading-relaxed">
            Photoreal still renders, architectural walkthrough films, and interactive 3D spaces any buyer can explore right in their browser.
          </p>

          {/* Exactly Two Clean Conversion Actions */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1 sm:pt-2">
            <Link
              href="/portfolio"
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <span>Explore Works</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => onLaunchXRDashboard(slide.targetService)}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-lg border border-white/25 bg-[#090d16]/75 hover:border-[#63D7E8] text-[#F3F0E9] font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Box className="w-4 h-4 text-[#63D7E8] shrink-0" />
              <span>Explore Interactive 3D</span>
            </button>
          </div>
        </div>

        {/* Bottom Architectural Carousel Metadata & Navigation */}
        <div className="pt-6 border-t border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#D6DADF]">
            <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
              {slide.isCinemaMotion ? <Film className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{slide.projectTitle}</span>
            </span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span className="text-[#929BA4]">{slide.location}</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Progress Track Indicators */}
            <div className="hidden md:flex items-center gap-1.5" role="tablist" aria-label="Select hero slide">
              {HERO_SLIDES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === currentIdx}
                  aria-label={item.projectTitle}
                  onClick={() => setSlide(idx)}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === currentIdx ? 'w-8 bg-[#63D7E8]' : 'w-3 bg-white/25 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>

            {/* Pause / Resume */}
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={isPaused ? 'Resume slide rotation' : 'Pause slide rotation'}
              title={isPaused ? 'Resume auto-switch' : 'Pause auto-switch'}
              className="w-9 h-9 rounded-lg border border-white/15 bg-[#090d16]/75 hover:border-[#63D7E8] text-[#D6DADF] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>

            {/* Previous / Next Controls */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#090d16]/80 px-1.5 py-1">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous hero frame"
                className="p-1.5 rounded-md text-[#D6DADF] hover:text-[#63D7E8] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next hero frame"
                className="p-1.5 rounded-md text-[#D6DADF] hover:text-[#63D7E8] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
