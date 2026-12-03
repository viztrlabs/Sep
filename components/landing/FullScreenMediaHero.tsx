'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Box,
  Film,
  Sparkles,
} from 'lucide-react';

interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  projectTitle: string;
  location: string;
  image: string;
  targetService: 'still-renders' | 'walkthrough-animation' | 'webxr' | 'webar' | 'vizsplat';
  isCinemaMotion?: boolean;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-pavilion',
    eyebrow: 'Architecture & Spatial Studio · Cinema Sequence',
    title: 'Architectural Visualization & Spatial Reality, Engineered for Unbuilt Spaces',
    projectTitle: 'Nordic Cliffside Pavilion',
    location: 'Oslo Fjord, Norway',
    image: '/images/viztr/hero-pavilion.jpg',
    targetService: 'webxr',
  },
  {
    id: 'slide-harbor',
    eyebrow: 'Architecture & Spatial Studio · Cinema Sequence',
    title: 'Cinema-Grade Architectural Film Built to Pre-Sell Before Ground Breaks',
    projectTitle: 'Harbor Cultural Tower Film',
    location: 'Vancouver, Canada',
    image: '/images/viztr/studio-animation.jpg',
    targetService: 'walkthrough-animation',
    isCinemaMotion: true,
  },
  {
    id: 'slide-glass',
    eyebrow: 'Architecture & Spatial Studio · Cinema Sequence',
    title: 'Interactive Spatial Architecture in Any Browser or Headset',
    projectTitle: 'Glass Pavilion Interactive 3D',
    location: 'Tokyo, Japan',
    image: '/images/viztr/xr-webxr.jpg',
    targetService: 'webxr',
  },
  {
    id: 'slide-solarium',
    eyebrow: 'Architecture & Spatial Studio · Cinema Sequence',
    title: 'Physically Calibrated Interiors for Global Luxury Pre-Sale Campaigns',
    projectTitle: 'Solarium Travertine Penthouse',
    location: 'Tribeca, New York',
    image: '/images/viztr/studio-interior.jpg',
    targetService: 'still-renders',
  },
  {
    id: 'slide-conservatory',
    eyebrow: 'Architecture & Spatial Studio · Cinema Sequence',
    title: 'Photorealistic Radiance Site Captures Streamed Instantly on Web',
    projectTitle: 'Heritage Conservatory Capture',
    location: 'Edinburgh, Scotland',
    image: '/images/viztr/xr-vizsplat.jpg',
    targetService: 'vizsplat',
  },
];

interface FullScreenMediaHeroProps {
  onLaunchXRDashboard: (serviceId?: HeroSlide['targetService']) => void;
}

export default function FullScreenMediaHero({ onLaunchXRDashboard }: FullScreenMediaHeroProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const slide = HERO_SLIDES[currentIdx];

  const goNext = useCallback(() => {
    setCurrentIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const goPrev = useCallback(() => {
    setCurrentIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      aria-label="VizTR architectural visualization showcase hero"
      className="relative min-h-[82dvh] sm:min-h-[100dvh] w-full flex flex-col justify-end overflow-hidden bg-[#090d16] text-[#F3F0E9]"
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
          className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/50 to-[#090d16]/35"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090d16]/88 via-[#090d16]/35 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Main Hero Overlay Content */}
      <div className="vz-container relative z-10 pt-22 pb-6 sm:pt-28 sm:pb-14 flex flex-col gap-6 sm:gap-10">
        <div className="max-w-3xl space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-mono text-[#63D7E8] font-semibold">
            <span>{slide.eyebrow}</span>
          </div>

          <h1 className="font-display vz-hero-title font-bold text-[#F3F0E9]">
            {slide.title}
          </h1>

          <p className="text-sm sm:text-lg text-[#D6DADF] max-w-2xl leading-relaxed">
            High-fidelity 8K stills, 4K walkthrough cinema, and zero-install interactive spatial
            experiences engineered to pre-sell luxury architecture before ground breaks.
          </p>

          {/* Primary & Secondary Conversion CTAs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3.5 pt-1 sm:pt-2">
            <Link
              href="/request-quote"
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <span>Request Quote</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {/* Inline secondary pill row on mobile to keep the 3D viewport closer to the fold */}
            <div className="flex items-center gap-2 sm:gap-3.5 w-full sm:w-auto">
              <Link
                href="/portfolio"
                prefetch={false}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-6 py-2.5 sm:py-3.5 rounded-full sm:rounded-lg border border-white/25 bg-[#090d16]/70 hover:border-[#63D7E8] text-[#F3F0E9] font-display font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore Works</span>
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>

              <button
                type="button"
                onClick={() => onLaunchXRDashboard(slide.targetService)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3.5 rounded-full sm:rounded-lg border border-cyan-400/40 bg-cyan-950/40 hover:bg-cyan-950/65 text-cyan-200 font-mono text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Box className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300 shrink-0" />
                <span>Explore Interactive 3D</span>
              </button>
            </div>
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
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === currentIdx ? 'w-8 bg-[#63D7E8]' : 'w-3 bg-white/25 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>

            {/* Pause / Play */}
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume slide rotation' : 'Pause slide rotation'}
              className="w-9 h-9 rounded-lg border border-white/15 bg-[#090d16]/75 hover:border-[#63D7E8] text-[#D6DADF] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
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
