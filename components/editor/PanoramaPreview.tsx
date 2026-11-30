'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapPin, DoorOpen, Loader2, AlertTriangle, Move3D, ZoomIn, ZoomOut } from 'lucide-react';
import { xyPercentsToYawPitch, yawPitchToXYPercents } from '@/lib/marzipano/coords';
import { ThreePanoramaEngine } from '@/lib/xr/three-panorama-engine';

// ============================================================================
// Types
// ============================================================================

export type HotspotType =
  | 'metadata'
  | 'room_link'
  | 'image'
  | 'video'
  | 'info'
  | 'audio'
  | 'link';

export interface PreviewHotspot {
  id: string;
  xPercent: number;
  yPercent: number;
  title: string;
  type: HotspotType;
}

export interface PanoramaPreviewProps {
  panoramaUrl: string;
  hotspots: PreviewHotspot[];
  initialYaw?: number;
  initialPitch?: number;
  addMode?: boolean;
  onHotspotClick?: (hotspotId: string) => void;
  onHotspotPositionChange?: (hotspotId: string, xPercent: number, yPercent: number) => void;
  onViewChange?: (yawDeg: number, pitchDeg: number) => void;
  onRequestAddHotspot?: (xPercent: number, yPercent: number) => void;
  className?: string;
}

// ============================================================================
// Component
// ============================================================================

export default function PanoramaPreview({
  panoramaUrl,
  hotspots,
  initialYaw = 0,
  initialPitch = 0,
  addMode = false,
  onHotspotClick,
  onHotspotPositionChange,
  onViewChange,
  onRequestAddHotspot,
  className = '',
}: PanoramaPreviewProps) {
  const hasPanorama = Boolean(panoramaUrl && panoramaUrl.trim());
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ThreePanoramaEngine | null>(null);
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);

  // Sphere-anchored hotspot positions: id -> screen pixels (null when behind camera).
  const [projected, setProjected] = useState<Record<string, { x: number; y: number } | null>>({});
  // Local drag override (id -> screen pixels) for instant visual feedback.
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);

  const hotspotCountRef = useRef(hotspots.length);
  const hotspotsRef = useRef<PreviewHotspot[]>(hotspots);
  hotspotsRef.current = hotspots;

  const draggingRef = useRef<{ id: string; pointerId: number } | null>(null);

  // -------------------------------------------------------------------------
  // Projection: equirect image percents <-> screen pixels
  // -------------------------------------------------------------------------
  const reproject = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next: Record<string, { x: number; y: number } | null> = {};
    for (const h of hotspotsRef.current) {
      const { yaw, pitch } = xyPercentsToYawPitch(h.xPercent, h.yPercent);
      next[h.id] = engine.coordinatesToScreen(yaw, pitch);
    }
    setProjected(next);
  }, []);

  // -------------------------------------------------------------------------
  // Initialize ThreePanoramaEngine (SPHR unified 360° renderer)
  // -------------------------------------------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    if (!hasPanorama) {
      setLoading(false);
      setReady(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    let engine: ThreePanoramaEngine | null = null;
    try {
      engine = new ThreePanoramaEngine(
        container,
        {
          yaw: (initialYaw * Math.PI) / 180,
          pitch: (initialPitch * Math.PI) / 180,
          fov: Math.PI / 2,
        },
        {
          minFovRad: Math.PI / 6,
          maxFovRad: (120 * Math.PI) / 180,
        }
      );
      engineRef.current = engine;

      const unsub = engine.onViewChange((v) => {
        if (cancelled) return;
        onViewChangeRef.current?.((v.yaw * 180) / Math.PI, (v.pitch * 180) / Math.PI);
        reproject();
      });

      engine
        .loadImage(panoramaUrl)
        .then(() => {
          if (cancelled) return;
          setReady(true);
          setLoading(false);
          reproject();
        })
        .catch((e: unknown) => {
          if (cancelled) return;
          setError(e instanceof Error ? e.message : 'Failed to load 360° panorama');
          setLoading(false);
        });

      return () => {
        cancelled = true;
        unsub();
        engine?.destroy();
        engineRef.current = null;
      };
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to initialize 360° viewer');
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
  }, [panoramaUrl, hasPanorama, reproject]); // eslint-disable-line react-hooks/exhaustive-deps

  // -------------------------------------------------------------------------
  // Update view when initialYaw/Pitch props change externally
  // -------------------------------------------------------------------------
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setView(
      {
        yaw: (initialYaw * Math.PI) / 180,
        pitch: (initialPitch * Math.PI) / 180,
      },
      true
    );
  }, [initialYaw, initialPitch]);

  // -------------------------------------------------------------------------
  // Re-anchor markers whenever hotspots change or the viewer becomes ready
  // -------------------------------------------------------------------------
  useEffect(() => {
    reproject();
  }, [hotspots, ready, reproject]);

  useEffect(() => {
    if (!ready) return;
    const prevCount = hotspotCountRef.current;
    const currCount = hotspots.length;
    hotspotCountRef.current = currCount;
    if (currCount > prevCount) {
      reproject();
    }
  }, [hotspots.length, ready, reproject]);

  // -------------------------------------------------------------------------
  // Hotspot drag handlers (overlay 2D)
  // -------------------------------------------------------------------------
  const onHotspotPointerDown = useCallback((e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    draggingRef.current = { id, pointerId: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = draggingRef.current;
      if (!drag || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      setDragPos({ id: drag.id, x: px, y: py });

      const engine = engineRef.current;
      if (!engine || !onHotspotPositionChange) return;
      const coords = engine.screenToCoordinates(px, py);
      if (!coords) return;

      const p = yawPitchToXYPercents(coords.yaw, coords.pitch);
      onHotspotPositionChange(
        drag.id,
        Math.round(p.xPercent * 10) / 10,
        Math.round(p.yPercent * 10) / 10
      );
    },
    [onHotspotPositionChange]
  );

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const drag = draggingRef.current;
    if (drag) {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(drag.pointerId);
      draggingRef.current = null;
    }
    setDragPos(null);
  }, []);

  // -------------------------------------------------------------------------
  // Click on background to add hotspot (when addMode)
  // -------------------------------------------------------------------------
  const onContainerClick = useCallback(
    (e: React.MouseEvent) => {
      if (!addMode || !containerRef.current || !onRequestAddHotspot) return;
      if ((e.target as HTMLElement).closest('[data-hotspot-marker]')) return;
      const rect = containerRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const engine = engineRef.current;
      if (!engine) return;

      const coords = engine.screenToCoordinates(px, py);
      if (!coords) return;
      const p = yawPitchToXYPercents(coords.yaw, coords.pitch);
      onRequestAddHotspot(
        Math.round(p.xPercent * 10) / 10,
        Math.round(p.yPercent * 10) / 10
      );
    },
    [addMode, onRequestAddHotspot]
  );

  // -------------------------------------------------------------------------
  // Zoom controls
  // -------------------------------------------------------------------------
  const handleZoom = (direction: 'in' | 'out') => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.zoomBy(direction === 'in' ? 0.8 : 1.25);
    setZoomLevel(
      direction === 'in' ? Math.min(zoomLevel + 0.2, 3) : Math.max(zoomLevel - 0.2, 0.5)
    );
  };

  // -------------------------------------------------------------------------
  // Empty / Error states
  // -------------------------------------------------------------------------
  if (!hasPanorama) {
    return (
      <div
        className={`flex items-center justify-center bg-black text-[#71717A] p-4 ${className}`}
      >
        <div className="text-xs font-mono space-y-1 text-center">
          <Move3D className="w-6 h-6 mx-auto mb-1 opacity-40" />
          <div className="text-[#A1A1AA]">No panorama image</div>
          <div>Upload a 360° image for this room to preview it here.</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`flex items-center justify-center bg-black text-rose-300 p-4 ${className}`}
      >
        <div className="text-xs font-mono space-y-1 text-center">
          <AlertTriangle className="w-6 h-6 text-rose-400 mx-auto" />
          <div className="font-bold">360° Viewer Error</div>
          <div className="text-rose-400">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full ${className}`}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onContainerClick}
    >
      {/* Three.js SPHR panorama container */}
      <div
        ref={containerRef}
        className="absolute inset-0 bg-black"
        style={{ cursor: addMode ? 'crosshair' : 'grab' }}
      />

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/70 text-[#dbfcff]">
          <Loader2 className="w-6 h-6 animate-spin" />
          <div className="text-xs font-mono">Initializing 360° viewer…</div>
        </div>
      )}

      {/* Hotspot markers (2D overlay, sphere-anchored) */}
      {ready &&
        hotspots.map((hotspot) => {
          const p = dragPos?.id === hotspot.id ? dragPos : projected[hotspot.id];
          if (p === null || p === undefined) return null;
          return (
            <button
              key={hotspot.id}
              data-hotspot-marker
              onPointerDown={(e) => onHotspotPointerDown(e, hotspot.id)}
              onClick={(e) => {
                e.stopPropagation();
                onHotspotClick?.(hotspot.id);
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-move touch-none"
              style={{
                left: `${p.x}px`,
                top: `${p.y}px`,
              }}
              title={hotspot.title}
            >
              <span
                className={`flex items-center justify-center w-5 h-5 rounded-full text-white shadow-lg ${
                  hotspot.type === 'room_link' ? 'bg-[#dbfcff]' : 'bg-[#ec4899]'
                }`}
              >
                {hotspot.type === 'room_link' ? (
                  <DoorOpen className="w-3 h-3" />
                ) : (
                  <MapPin className="w-3 h-3" />
                )}
              </span>
            </button>
          );
        })}

      {/* Zoom controls */}
      {ready && (
        <div className="absolute bottom-4 right-4 flex flex-col gap-1 z-20">
          <button
            type="button"
            onClick={() => handleZoom('in')}
            className="p-1.5 rounded bg-black/60 backdrop-blur border border-white/10 text-white/80 hover:text-white hover:bg-black/80"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom('out')}
            className="p-1.5 rounded bg-black/60 backdrop-blur border border-white/10 text-white/80 hover:text-white hover:bg-black/80"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Add-mode hint */}
      {addMode && ready && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#dbfcff] text-black text-[10px] font-mono font-bold animate-pulse">
          Click on the panorama to place a hotspot
        </div>
      )}
    </div>
  );
}
