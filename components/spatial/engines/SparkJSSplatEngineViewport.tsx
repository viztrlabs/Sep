'use client';

import React from 'react';
import SplatViewport from '@/components/spatial/SplatViewport';
import type { SpatialSplatTelemetry, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

interface SparkJSSplatEngineViewportProps {
  splatUrl: string;
  colliderMeshUrl?: string;
  lodScale: number;
  flyInNonce?: number;
  title?: string;
  onTelemetryChange?: (telemetry: SpatialSplatTelemetry) => void;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

/**
 * SPLAT Engine Viewport: Connects `SplatViewport` (SparkJS 2.0 + 1.2s dyno fly-in + live LoD + WebXR locomotion).
 */
export default function SparkJSSplatEngineViewport({
  splatUrl,
  colliderMeshUrl,
  lodScale,
  flyInNonce = 0,
  title = 'SparkJS 2.0 Gaussian Splat',
  onTelemetryChange,
  onPerfSample,
}: SparkJSSplatEngineViewportProps) {
  return (
    <div className="relative w-full h-full">
      <SplatViewport
        title={title}
        splatUrl={splatUrl}
        collisionMeshUrl={colliderMeshUrl}
        lodScale={lodScale}
        flyInNonce={flyInNonce}
        hideInternalDock
        onTelemetryChange={onTelemetryChange}
        onPerfSample={onPerfSample}
      />
    </div>
  );
}
