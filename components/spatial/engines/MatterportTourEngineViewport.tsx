'use client';

import React from 'react';

interface MatterportTourEngineViewportProps {
  tourSlug: string;
  measureTape: boolean;
}

/**
 * TOUR Engine Viewport: Mounts the 16K Matterport-style Three.js panorama walkthrough
 * with frosted ground discs and 650ms forward dolly transitions.
 */
export default function MatterportTourEngineViewport({
  tourSlug,
  measureTape,
}: MatterportTourEngineViewportProps) {
  return (
    <div className="relative w-full h-full bg-black">
      <iframe
        src={`/virtual-tour/${encodeURIComponent(tourSlug)}`}
        title={`Virtual Tour — ${tourSlug}`}
        className="w-full h-full border-0"
        allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen"
      />
      {measureTape && (
        <div className="absolute top-16 left-6 z-20 px-3 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 text-[11px] font-mono pointer-events-none">
          Euclidean 3D Measure Tape Armed — Click two surface points inside tour
        </div>
      )}
    </div>
  );
}
