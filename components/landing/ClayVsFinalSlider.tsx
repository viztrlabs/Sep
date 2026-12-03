'use client';

import React, { useCallback, useRef, useState } from 'react';
import Image from 'next/image';

interface ComparisonStudy {
  id: string;
  label: string;
  location: string;
  spec: string;
  image: string;
  alt: string;
}

const COMPARISON_STUDIES: ComparisonStudy[] = [
  {
    id: 'nordic-pavilion',
    label: 'Nordic Cliffside Pavilion',
    location: 'Oslo Fjord, Norway',
    spec: '8K Spectral Exterior Pass · Board-Formed Concrete',
    image: '/images/viztr/hero-pavilion.jpg',
    alt: 'Nordic Cliffside Pavilion 3D clay pass compared with final 8K ray-traced lighting',
  },
  {
    id: 'solarium-penthouse',
    label: 'Solarium Travertine Penthouse',
    location: 'Tribeca, New York',
    spec: '8K Interior Daylight Study · Fluted Travertine',
    image: '/images/viztr/studio-interior.jpg',
    alt: 'Solarium Travertine Penthouse 3D white-box geometry compared with final 8K interior render',
  },
];

export default function ClayVsFinalSlider() {
  const [activeStudyIdx, setActiveStudyIdx] = useState(0);
  const [splitPercent, setSplitPercent] = useState(48);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const study = COMPARISON_STUDIES[activeStudyIdx];

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(4, Math.min(96, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSplitPercent((p) => Math.max(4, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSplitPercent((p) => Math.min(96, p + 4));
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] overflow-hidden">
      {/* Header strip */}
      <div className="px-6 py-5 border-b border-[var(--vz-border)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[var(--vz-text-secondary)]">
            <span className="text-[var(--vz-accent)] font-semibold">Interactive Craft Review</span>
            <span aria-hidden="true">·</span>
            <span>{study.spec}</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--vz-text-primary)]">
            3D Clay &amp; Wireframe Geometry vs. Final 8K Ray-Traced Lighting
          </h3>
        </div>

        <div
          role="tablist"
          aria-label="Select architectural comparison study"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] self-start md:self-auto"
        >
          {COMPARISON_STUDIES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeStudyIdx === idx}
              onClick={() => setActiveStudyIdx(idx)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeStudyIdx === idx
                  ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                  : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Split Viewport */}
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Drag to compare 3D clay wireframe and final 8K ray-traced lighting"
        aria-valuemin={4}
        aria-valuemax={96}
        aria-valuenow={Math.round(splitPercent)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'pan-y' }}
        className="relative w-full aspect-[16/9] sm:aspect-[21/10] bg-[#101316] select-none touch-pan-y cursor-ew-resize overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vz-accent)]"
      >
        {/* RIGHT BASE LAYER: Final 8K Ray-Traced Photorealistic Master */}
        <div className="absolute inset-0">
          <Image
            src={study.image}
            alt={study.alt}
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            referrerPolicy="no-referrer"
            className="object-cover object-center pointer-events-none"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#101316]/85 via-[#101316]/30 to-transparent pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {/* LEFT CLIPPED LAYER: 3D Clay / White-Box Wireframe Pass */}
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
        >
          <Image
            src={study.image}
            alt=""
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            referrerPolicy="no-referrer"
            className="object-cover object-center grayscale contrast-[1.12] brightness-[1.28]"
          />
          {/* Subtle architectural clay matte wash */}
          <div className="absolute inset-0 bg-[#D8D6D0]/28 mix-blend-screen" aria-hidden="true" />
          {/* Precision CAD wireframe grid overlay */}
          <div
            className="absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(99,215,232,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,215,232,0.28) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#101316]/85 via-[#101316]/30 to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Quiet Edge Labels */}
        <div className="pointer-events-none absolute top-4 left-4 z-10 px-3 py-1.5 rounded-lg bg-[#101316]/85 border border-white/15 text-xs font-mono text-[#F3F0E9]">
          Clay &amp; Wireframe Study
        </div>
        <div className="pointer-events-none absolute top-4 right-4 z-10 px-3 py-1.5 rounded-lg bg-[#101316]/85 border border-[#63D7E8]/45 text-xs font-mono text-[#63D7E8]">
          Final Lighting Master
        </div>

        {/* Draggable Divider Line & Handle */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-[#63D7E8]"
          style={{ left: `${splitPercent}%`, transform: 'translateX(-50%)' }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[#101316] border-2 border-[#63D7E8] text-[#63D7E8] shadow-[0_0_24px_rgba(99,215,232,0.55)] ring-4 ring-[#63D7E8]/20 flex items-center justify-center">
            <span className="text-base font-bold leading-none select-none" aria-hidden="true">
              ↔
            </span>
          </div>
        </div>

        {/* Bottom Caption Bar */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-10 flex items-center justify-between text-xs text-[#D6DADF]">
          <span className="font-medium">
            {study.label} · {study.location}
          </span>
          <span className="font-mono tabular-nums text-[#929BA4]">
            Clay {Math.round(splitPercent)}% / Final {100 - Math.round(splitPercent)}%
          </span>
        </div>
      </div>
    </div>
  );
}
