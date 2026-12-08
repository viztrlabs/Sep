'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Box,
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Glasses,
  Pause,
  Play,
  Smartphone,
  Sparkles,
} from 'lucide-react';

export type ShowcaseDivision = 'studio' | 'xr-world';

export interface ShowcaseServiceCard {
  id: string;
  division: ShowcaseDivision;
  divisionLabel: 'Studio' | 'XR World';
  badgeNumber: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SHOWCASE_SERVICES: ShowcaseServiceCard[] = [
  {
    id: 'exterior-renders',
    division: 'studio',
    divisionLabel: 'Studio',
    badgeNumber: '01',
    title: 'Exterior Renders',
    subtitle: 'Sunlit facades, landscaped contexts, and twilight hero perspectives.',
    image: '/images/viztr/studio-exterior.jpg',
    href: '/studio/still-renders',
    icon: Building2,
  },
  {
    id: 'interior-renders',
    division: 'studio',
    divisionLabel: 'Studio',
    badgeNumber: '02',
    title: 'Interior Renders',
    subtitle: 'Warm natural stone, curated furnishings, and balanced interior daylight.',
    image: '/images/viztr/studio-interior.jpg',
    href: '/studio/still-renders',
    icon: Camera,
  },
  {
    id: 'architectural-walkthrough',
    division: 'studio',
    divisionLabel: 'Studio',
    badgeNumber: '03',
    title: 'Architectural Walkthrough',
    subtitle: 'Smooth 4K camera journeys guiding buyers room by room.',
    image: '/images/viztr/studio-walkthrough.jpg',
    href: '/studio/walkthrough-animation',
    icon: Film,
  },
  {
    id: 'webxr',
    division: 'xr-world',
    divisionLabel: 'XR World',
    badgeNumber: '04',
    title: 'WebXR',
    subtitle: 'Interactive 3D architectural models ready inside any browser.',
    image: '/images/viztr/xr-webxr.jpg',
    href: '/xr-world/webxr',
    icon: Box,
  },
  {
    id: 'tabletop-ar',
    division: 'xr-world',
    divisionLabel: 'XR World',
    badgeNumber: '05',
    title: 'Tabletop AR',
    subtitle: 'Project scale buildings onto desks and meeting tables via QR.',
    image: '/images/viztr/xr-webar.jpg',
    href: '/xr-world/webar',
    icon: Smartphone,
  },
  {
    id: 'virtual-reality',
    division: 'xr-world',
    divisionLabel: 'XR World',
    badgeNumber: '06',
    title: 'Virtual Reality',
    subtitle: 'True 1:1 human-scale exploration for presentations and headsets.',
    image: '/images/viztr/xr-vr.jpg',
    href: '/xr-world/virtual-reality',
    icon: Glasses,
  },
  {
    id: 'virtual-tour',
    division: 'xr-world',
    divisionLabel: 'XR World',
    badgeNumber: '07',
    title: 'Virtual Tour',
    subtitle: 'Connected 360° room panoramas with clear floorplan orientation.',
    image: '/images/viztr/xr-virtual-tour.jpg',
    href: '/xr-world/virtual-tour',
    icon: Compass,
  },
  {
    id: 'vizsplat',
    division: 'xr-world',
    divisionLabel: 'XR World',
    badgeNumber: '08',
    title: 'VizSplat',
    subtitle: 'Photorealistic real-world site captures streaming smoothly online.',
    image: '/images/viztr/xr-vizsplat.jpg',
    href: '/xr-world/vizsplat',
    icon: Sparkles,
  },
];

const SERVICE_COUNT = SHOWCASE_SERVICES.length;
// Three consecutive copies so indices [SERVICE_COUNT .. 2*SERVICE_COUNT - 1]
// always have full left & right neighbors peeking cleanly with seamless wrap.
const LOOPED_CARDS = [...SHOWCASE_SERVICES, ...SHOWCASE_SERVICES, ...SHOWCASE_SERVICES];

function normalizeIndex(value: number): number {
  return ((Math.round(value) % SERVICE_COUNT) + SERVICE_COUNT) % SERVICE_COUNT;
}

function normalizePos(value: number): number {
  return ((value % SERVICE_COUNT) + SERVICE_COUNT) % SERVICE_COUNT;
}

export default function SynchronizedServiceShowcase() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef<number>(0); // Continuous float in [0, SERVICE_COUNT)
  const activeIndexRef = useRef<number>(0);

  const tweenRef = useRef<{
    startPos: number;
    targetPos: number;
    startTime: number;
    durationMs: number;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startPos: number;
    stride: number;
    didDrag: boolean;
    lastX: number;
    lastTime: number;
    velocityPosPerSec: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startPos: 0,
    stride: 500,
    didDrag: false,
    lastX: 0,
    lastTime: 0,
    velocityPosPerSec: 0,
  });

  const hoverPausedRef = useRef<boolean>(false);
  const focusPausedRef = useRef<boolean>(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);

  const activeService = SHOWCASE_SERVICES[activeIndex] || SHOWCASE_SERVICES[0];
  const ActiveIcon = activeService.icon;

  const applyTrackPos = useCallback((nextPos: number) => {
    posRef.current = nextPos;
    const track = trackRef.current;
    if (track) {
      track.style.setProperty('--pos', nextPos.toFixed(5));
    }
    const nextIdx = normalizeIndex(nextPos);
    if (nextIdx !== activeIndexRef.current) {
      activeIndexRef.current = nextIdx;
      setActiveIndex(nextIdx);
    }
  }, []);

  const measureStride = useCallback((): number => {
    const track = trackRef.current;
    if (!track || track.children.length < 2) return 520;
    const first = track.children[0] as HTMLElement;
    const second = track.children[1] as HTMLElement;
    const diff = second.offsetLeft - first.offsetLeft;
    return diff > 0 ? diff : 520;
  }, []);

  const animateToLoopIndex = useCallback(
    (loopIdx: number) => {
      const targetRelative = loopIdx - SERVICE_COUNT;
      const current = posRef.current;

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reducedMotion || Math.abs(targetRelative - current) < 0.01) {
        tweenRef.current = null;
        applyTrackPos(normalizePos(targetRelative));
        return;
      }

      tweenRef.current = {
        startPos: current,
        targetPos: targetRelative,
        startTime: performance.now(),
        durationMs: 520,
      };
    },
    [applyTrackPos]
  );

  const stepByDelta = useCallback(
    (delta: number) => {
      const currentNearest = Math.round(posRef.current);
      const targetLoopIdx = SERVICE_COUNT + currentNearest + delta;
      animateToLoopIndex(targetLoopIdx);
    },
    [animateToLoopIndex]
  );

  // Unified RAF loop for smooth card-snap tweens and periodic right-to-left snap auto-advance
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();
    let dwellElapsedMs = 0;
    const DWELL_INTERVAL_MS = 3400;

    const step = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTs));
      lastTs = now;

      const tween = tweenRef.current;
      if (tween) {
        dwellElapsedMs = 0;
        const elapsed = now - tween.startTime;
        const t = Math.min(1, elapsed / tween.durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const interpolated = tween.startPos + (tween.targetPos - tween.startPos) * eased;

        if (t >= 1) {
          tweenRef.current = null;
          applyTrackPos(normalizePos(tween.targetPos));
        } else {
          applyTrackPos(interpolated);
        }
      } else if (!reducedMotion && !dragRef.current.active) {
        const paused = userPaused || hoverPausedRef.current || focusPausedRef.current;
        if (!paused) {
          dwellElapsedMs += dtMs;
          if (dwellElapsedMs >= DWELL_INTERVAL_MS) {
            dwellElapsedMs = 0;
            const nextNearest = Math.round(posRef.current) + 1;
            tweenRef.current = {
              startPos: posRef.current,
              targetPos: nextNearest,
              startTime: now,
              durationMs: 560,
            };
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [applyTrackPos, userPaused]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    tweenRef.current = null;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startPos: posRef.current,
      stride: measureStride(),
      didDrag: false,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityPosPerSec: 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - d.startX;
    if (Math.abs(deltaX) > 6 && !d.didDrag) {
      d.didDrag = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    const now = performance.now();
    const dt = Math.max(0.008, (now - d.lastTime) / 1000);
    const stepDeltaX = e.clientX - d.lastX;
    d.velocityPosPerSec = (-stepDeltaX / d.stride) / dt;
    d.lastX = e.clientX;
    d.lastTime = now;

    const nextPos = d.startPos - deltaX / d.stride;
    // Clamp within middle copy +/- 1.5 cards so track always has visible cards on both ends
    const clamped = Math.max(-1.5, Math.min(SERVICE_COUNT + 0.5, nextPos));
    applyTrackPos(clamped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const wasDragged = d.didDrag;
    d.active = false;
    d.pointerId = -1;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (wasDragged) {
      // Snap cleanly to nearest or momentum-projected deliverable
      const projected = posRef.current + Math.max(-0.45, Math.min(0.45, d.velocityPosPerSec * 0.14));
      const snapRelative = Math.round(projected);
      animateToLoopIndex(SERVICE_COUNT + snapRelative);
    }
  };

  return (
    <section
      id="service-showcase-section"
      aria-label="Synchronized Studio and XR World service showcase"
      className="relative w-full overflow-hidden py-16 sm:py-24 bg-[var(--vz-bg-canvas)] border-t border-[var(--vz-border)]"
    >
      <div className="vz-container space-y-6">
        {/* Section Heading + Single Dynamic Synchronized Division -> Service Indicator Strip */}
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="space-y-2">
            <h2 className="font-display vz-section-title font-bold text-[var(--vz-text-primary)]">
              Explore Every Studio &amp; XR World Service
            </h2>
          </div>

          {/* Dynamic Synchronized Indicator Strip Driven by Centered Card */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <div
              role="status"
              aria-live="polite"
              data-testid="synchronized-service-indicator"
              className="inline-flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 px-4 sm:px-5 py-2.5 rounded-full bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-sm"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeService.division}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  data-testid="active-division-badge"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs sm:text-sm font-display font-bold whitespace-nowrap"
                >
                  <span>{activeService.divisionLabel}</span>
                </motion.span>
              </AnimatePresence>

              <ArrowRight className="w-4 h-4 text-[var(--vz-text-tertiary)] shrink-0" aria-hidden="true" />

              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeService.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  data-testid="active-service-label"
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--vz-bg-elevated)] border border-[var(--vz-border)] text-xs sm:text-sm font-display font-semibold text-[var(--vz-text-primary)] whitespace-nowrap"
                >
                  <ActiveIcon className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                  <span>{activeService.title}</span>
                  <span className="font-mono text-[11px] text-[var(--vz-text-tertiary)] tabular-nums">
                    {activeService.badgeNumber}/08
                  </span>
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Compact Transport Controls (Prev / Pause-Play / Next) */}
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepByDelta(-1)}
                aria-label="Previous service card"
                className="w-9 h-9 rounded-full border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-label={userPaused ? 'Resume automatic service slide' : 'Pause automatic service slide'}
                className="w-9 h-9 rounded-full border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {userPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => stepByDelta(1)}
                aria-label="Next service card"
                className="w-9 h-9 rounded-full border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded 2x-Scale Centered Showcase Track with 50% Left & Right Peeks */}
      <div
        className="relative mt-10 w-full overflow-hidden select-none touch-pan-y [--card-w:78vw] [--card-gap:16px] md:[--card-w:clamp(350px,46vw,840px)] md:[--card-gap:24px] lg:[--card-w:clamp(460px,47vw,1200px)] lg:[--card-gap:28px]"
        onMouseEnter={() => {
          hoverPausedRef.current = true;
        }}
        onMouseLeave={() => {
          hoverPausedRef.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onFocusCapture={() => {
          focusPausedRef.current = true;
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            focusPausedRef.current = false;
          }
        }}
      >
        {/* Subtle Edge Vignette Fades */}
        <div
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute inset-y-0 left-0 w-16 lg:w-24 z-10 bg-gradient-to-r from-[var(--vz-bg-canvas)] via-[var(--vz-bg-canvas)]/40 to-transparent"
        />
        <div
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute inset-y-0 right-0 w-16 lg:w-24 z-10 bg-gradient-to-l from-[var(--vz-bg-canvas)] via-[var(--vz-bg-canvas)]/40 to-transparent"
        />

        <div
          ref={trackRef}
          aria-label="Sliding service cards"
          style={{
            left: '50%',
            gap: 'var(--card-gap)',
            transform: `translate3d(calc(-1 * ((${SERVICE_COUNT} + var(--pos, 0)) * (var(--card-w) + var(--card-gap)) + var(--card-w) / 2)), 0, 0)`,
          }}
          className="relative flex items-stretch w-max py-2 will-change-transform"
        >
          {LOOPED_CARDS.map((card, loopIdx) => {
            const logicalIdx = loopIdx % SERVICE_COUNT;
            const isActiveCard = activeIndex === logicalIdx;
            const isMiddleSet = loopIdx >= SERVICE_COUNT && loopIdx < SERVICE_COUNT * 2;
            const Icon = card.icon;

            return (
              <Link
                key={`${card.id}-${loopIdx}`}
                href={card.href}
                prefetch={false}
                draggable={false}
                data-service-id={card.id}
                data-loop-index={loopIdx}
                data-active={isActiveCard && isMiddleSet ? 'true' : isActiveCard ? 'clone-active' : 'false'}
                onClick={(e) => {
                  if (dragRef.current.didDrag) {
                    e.preventDefault();
                  }
                }}
                style={{ width: 'var(--card-w)' }}
                className={`vz-media-card group relative shrink-0 aspect-[16/10] sm:aspect-[16/10] rounded-3xl overflow-hidden flex flex-col justify-between transition-all duration-300 cursor-pointer ${
                  isActiveCard
                    ? 'border-[var(--vz-accent)] ring-1 ring-[var(--vz-accent)]/50 shadow-2xl opacity-100 scale-100'
                    : 'border-[var(--vz-border)] opacity-70 scale-[0.94] hover:opacity-90'
                }`}
              >
                <Image
                  src={card.image}
                  alt={`${card.title} architectural showcase`}
                  fill
                  sizes="(max-width: 768px) 80vw, 48vw"
                  referrerPolicy="no-referrer"
                  className="object-cover object-center vz-media-card-img pointer-events-none"
                />

                {/* Edge-to-Edge Readability Gradient */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#090d16]/95 via-[#090d16]/35 to-[#090d16]/25"
                />

                {/* Top Service Division Badge */}
                <div className="relative z-10 p-5 sm:p-7 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-xs font-mono text-white">
                    <Icon className="w-3.5 h-3.5 text-[#63D7E8]" />
                    <span>
                      {card.divisionLabel} · {card.badgeNumber}
                    </span>
                  </span>
                </div>

                {/* Bottom Card Title & Descriptor */}
                <div className="relative z-10 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <h3 className="font-display text-2xl sm:text-3xl lg:text-[2rem] font-bold text-[#F3F0E9] group-hover:text-[#63D7E8] transition-colors leading-tight">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm lg:text-base text-[#D6DADF] line-clamp-2 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
