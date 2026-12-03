'use client';

import React from 'react';
import SplatViewport from '@/components/spatial/SplatViewport';

interface SparkJSSplatEngineViewportProps {
  splatUrl: string;
  colliderMeshUrl?: string;
  lodScale: number;
  title?: string;
}

/**
 * SPLAT Engine Viewport: Connects `SplatViewport` (SparkJS 2.0 + 1.2s dyno fly-in + LoD + WebXR locomotion).
 */
export default function SparkJSSplatEngineViewport({
  splatUrl,
  colliderMeshUrl,
  lodScale,
  title = 'SparkJS 2.0 Gaussian Splat',
}: SparkJSSplatEngineViewportProps) {
  return (
    <div className="relative w-full h-full">
      <SplatViewport
        title={`${title} (${lodScale.toFixed(1)}x LoD)`}
        splatUrl={splatUrl}
        collisionMeshUrl={colliderMeshUrl}
      />
    </div>
  );
}
