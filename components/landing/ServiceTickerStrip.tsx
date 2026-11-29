'use client';

import React from 'react';
import {
  Camera,
  Film,
  Box,
  Smartphone,
  Glasses,
  Compass,
  Sparkles,
} from 'lucide-react';

export type UnifiedServiceMode =
  | 'still-renders'
  | 'walkthrough-animation'
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'vizsplat';

export interface TickerServiceItem {
  id: UnifiedServiceMode;
  label: string;
  code: string;
  division: 'Studio' | 'XR World';
  icon: React.ComponentType<{ className?: string }>;
}

export const TICKER_SERVICES: TickerServiceItem[] = [
  { id: 'still-renders', label: 'STILL RENDERS', code: 'ST 01', division: 'Studio', icon: Camera },
  { id: 'walkthrough-animation', label: 'WALKTHROUGH & ANIMATION', code: 'ST 02', division: 'Studio', icon: Film },
  { id: 'webxr', label: 'WebXR', code: 'XR 01', division: 'XR World', icon: Box },
  { id: 'webar', label: 'WebAR', code: 'XR 02', division: 'XR World', icon: Smartphone },
  { id: 'virtual-reality', label: 'VIRTUAL REALITY', code: 'XR 03', division: 'XR World', icon: Glasses },
  { id: 'virtual-tour', label: 'VIRTUAL TOUR', code: 'XR 04', division: 'XR World', icon: Compass },
  { id: 'vizsplat', label: 'GAUSSIAN SPLAT', code: 'XR 05', division: 'XR World', icon: Sparkles },
];

interface ServiceTickerStripProps {
  activeService: UnifiedServiceMode;
  onSelectService: (serviceId: UnifiedServiceMode) => void;
}

export default function ServiceTickerStrip({
  activeService,
  onSelectService,
}: ServiceTickerStripProps) {
  // Duplicate array twice so CSS translate3d(-50%) loops seamlessly
  const loopItems = [...TICKER_SERVICES, ...TICKER_SERVICES];

  return (
    <section
      aria-label="Interactive VizTR service ticker strip"
      className="relative w-full overflow-hidden bg-[#090d16] border-y border-white/10 py-3.5"
    >
      {/* Left/Right edge fade masks */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-24 z-10 bg-gradient-to-r from-[#090d16] to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-24 z-10 bg-gradient-to-l from-[#090d16] to-transparent"
        aria-hidden="true"
      />

      <div className="vz-marquee-track items-center gap-3 px-3">
        {loopItems.map((item, idx) => {
          const Icon = item.icon;
          const isActive = activeService === item.id;
          return (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              onClick={() => onSelectService(item.id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-mono font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-cyan-400 bg-cyan-950/40 text-cyan-300 shadow-[0_0_24px_-6px_rgba(34,211,238,0.55)]'
                  : 'border-white/10 bg-[#101624]/80 text-[#D6DADF] hover:border-cyan-400/50 hover:text-cyan-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-cyan-300' : 'text-[#63D7E8]/70'}`} />
              <span className="text-[10px] text-white/45">{item.code}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
