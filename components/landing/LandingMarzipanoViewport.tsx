'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Compass, Info, X } from 'lucide-react';
import { useTourEngine } from '@/components/tour-viewer/useTourEngine';
import type { TourScene } from '@/lib/tourClientStore';
import { UNIFIED_SPATIAL_NODES } from '@/lib/spatial-assets';

export interface TourRoomNode {
  id: string;
  name: string;
  shortName: string;
  url: string;
  thumbnailUrl: string;
  floorX: number;
  floorY: number;
  initialYawDeg: number;
  targetId: string;
  targetLabel: string;
  secondaryTargetId: string;
  secondaryTargetLabel: string;
  infoTitle: string;
  infoDescription: string;
}

export const LANDING_TOUR_ROOMS: TourRoomNode[] = UNIFIED_SPATIAL_NODES.map((node) => ({
  id: node.id,
  name: node.name,
  shortName: node.shortName,
  url: node.panoramaUrl,
  thumbnailUrl: node.thumbnailUrl,
  floorX: node.floorX,
  floorY: node.floorY,
  initialYawDeg: node.initialYawDeg,
  targetId: node.targetId,
  targetLabel: node.targetLabel,
  secondaryTargetId: node.secondaryTargetId,
  secondaryTargetLabel: node.secondaryTargetLabel,
  infoTitle: node.infoTitle,
  infoDescription: node.infoDescription,
}));

export interface LandingTourHandle {
  zoomBy: (factor: number) => void;
  setFovDeg: (fovDeg: number) => void;
  recenter: () => void;
}

export interface LandingTourViewMetrics {
  yawRad: number;
  pitchRad: number;
  fovDeg: number;
  ready: boolean;
}

interface LandingMarzipanoViewportProps {
  activeRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onViewMetrics?: (metrics: LandingTourViewMetrics) => void;
  customPanoramaUrl?: string | null;
  gyroEnabled?: boolean;
}

const LandingMarzipanoViewport = forwardRef<LandingTourHandle, LandingMarzipanoViewportProps>(
  function LandingMarzipanoViewport(
    { activeRoomId, onSelectRoom, onViewMetrics, customPanoramaUrl = null, gyroEnabled = false },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [infoNote, setInfoNote] = useState<{ title: string; description: string } | null>(null);
    const onSelectRoomRef = useRef(onSelectRoom);
    onSelectRoomRef.current = onSelectRoom;
    const onViewMetricsRef = useRef(onViewMetrics);
    onViewMetricsRef.current = onViewMetrics;

    const scenes: TourScene[] = useMemo(
      () =>
        LANDING_TOUR_ROOMS.map((room) => ({
          id: room.id,
          name: room.name,
          type: '360' as const,
          url: customPanoramaUrl && room.id === activeRoomId ? customPanoramaUrl : room.url,
          thumbnailUrl: room.thumbnailUrl,
          initialYaw: room.initialYawDeg,
          initialPitch: 0,
          initialFov: 80,
          hotspots: [
            {
              id: `nav-primary-${room.id}`,
              yaw: 0.42,
              pitch: -0.06,
              type: 'link' as const,
              targetSceneId: room.targetId,
              title: room.targetLabel,
              description: 'Click to move to adjoining panorama node',
            },
            {
              id: `nav-secondary-${room.id}`,
              yaw: -1.15,
              pitch: -0.04,
              type: 'link' as const,
              targetSceneId: room.secondaryTargetId,
              title: room.secondaryTargetLabel,
              description: 'Click to jump directly to connected room',
            },
            {
              id: `info-${room.id}`,
              yaw: -0.42,
              pitch: 0.08,
              type: 'info' as const,
              title: room.infoTitle,
              description: room.infoDescription,
            },
          ],
          viewConstraints: {
            top: -85,
            bottom: 85,
            left: -180,
            right: 180,
            zoomMin: 42,
            zoomMax: 112,
            mobileZoomEnabled: true,
          },
          autorotateEnabled: false,
          autorotateSpeed: 0,
        })),
      [customPanoramaUrl, activeRoomId]
    );

    const engine = useTourEngine(containerRef, {
      scenes,
      activeSceneId: activeRoomId,
      transitionDuration: 450,
      onHotspotClick: (sceneId, hotspotId) => {
        const room = LANDING_TOUR_ROOMS.find((r) => r.id === sceneId);
        if (!room) return;
        if (hotspotId.startsWith('nav-primary-')) {
          setInfoNote(null);
          onSelectRoomRef.current(room.targetId);
        } else if (hotspotId.startsWith('nav-secondary-')) {
          setInfoNote(null);
          onSelectRoomRef.current(room.secondaryTargetId);
        } else if (hotspotId.startsWith('info-')) {
          setInfoNote({ title: room.infoTitle, description: room.infoDescription });
        }
      },
    });

    // Gyroscope & DeviceOrientation 360° look support for mobile & tablet browsers
    useEffect(() => {
      if (!gyroEnabled) return;
      let baseAlpha: number | null = null;
      let baseBeta: number | null = null;

      const handleOrientation = (ev: DeviceOrientationEvent) => {
        if (ev.alpha === null || ev.beta === null) return;
        if (baseAlpha === null) baseAlpha = ev.alpha;
        if (baseBeta === null) baseBeta = ev.beta;

        const dYawRad = -((ev.alpha - baseAlpha) * Math.PI) / 180;
        const dPitchRad = Math.max(-1.1, Math.min(1.1, ((ev.beta - baseBeta) * Math.PI) / 180));
        const view = engine.getCurrentScene()?.view?.();
        if (view && typeof view.setYaw === 'function' && typeof view.setPitch === 'function') {
          view.setYaw(dYawRad);
          view.setPitch(dPitchRad);
        }
      };

      window.addEventListener('deviceorientation', handleOrientation);
      return () => {
        window.removeEventListener('deviceorientation', handleOrientation);
      };
    }, [gyroEnabled, engine]);

    useImperativeHandle(
      ref,
      () => ({
        zoomBy: (factor: number) => {
          engine.zoomBy(factor);
        },
        setFovDeg: (fovDeg: number) => {
          const v = engine.getCurrentScene()?.view?.();
          if (!v || typeof v.setFov !== 'function') return;
          const clampedDeg = Math.min(110, Math.max(42, fovDeg));
          v.setFov((clampedDeg * Math.PI) / 180);
        },
        recenter: () => {
          const room = LANDING_TOUR_ROOMS.find((r) => r.id === activeRoomId) || LANDING_TOUR_ROOMS[0];
          engine.lookTo((room.initialYawDeg * Math.PI) / 180, 0, (80 * Math.PI) / 180);
        },
      }),
      [engine, activeRoomId]
    );

    useEffect(() => {
      setInfoNote(null);
    }, [activeRoomId]);

    useEffect(() => {
      onViewMetricsRef.current?.({
        yawRad: engine.view.yaw,
        pitchRad: engine.view.pitch,
        fovDeg: Math.round((engine.view.fov * 180) / Math.PI),
        ready: !engine.loading && !engine.error,
      });
    }, [engine.view.yaw, engine.view.pitch, engine.view.fov, engine.loading, engine.error]);

    const activeRoom = LANDING_TOUR_ROOMS.find((r) => r.id === activeRoomId) || LANDING_TOUR_ROOMS[0];

    if (engine.error) {
      return (
        <div className="relative w-full h-full bg-[#090d16] flex flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="text-xs font-mono text-amber-300">{engine.error}</div>
          <button
            type="button"
            onClick={engine.reload}
            className="px-4 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold cursor-pointer"
          >
            Reload 360° Engine
          </button>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full bg-[#060911] select-none overflow-hidden">
        <div
          ref={containerRef}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          role="region"
          aria-label={`Three.js SPHR 360 degree virtual tour: ${activeRoom.name}`}
        />

        {engine.loading && (
          <div className="absolute inset-0 z-30 bg-[#090d16] flex flex-col items-center justify-center gap-2.5">
            <Compass className="w-5 h-5 text-cyan-400" />
            <div className="text-xs font-mono text-cyan-200">Loading 360° Panorama Node…</div>
            <div className="w-44 h-1 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-300"
                style={{ width: `${Math.max(20, Math.round(engine.progress * 100))}%` }}
              />
            </div>
          </div>
        )}

        {/* Top-Left Room Indicator + Drag Hint */}
        <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 max-w-[60%] pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090d16]/94 border border-cyan-400/40 text-[11px] font-mono text-[#F3F0E9]">
            <Compass className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="font-semibold text-cyan-200 truncate">{activeRoom.name}</span>
            <span className="text-white/25 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-[#929BA4] hidden sm:inline">
              {gyroEnabled ? 'Gyroscope 360° Active · Tilt Device' : 'Drag to Look 360° · Click Hotspots'}
            </span>
          </div>
        </div>

        {/* Inline Hotspot Info Popover */}
        {infoNote && (
          <div className="absolute top-16 left-4 z-30 max-w-sm rounded-xl border border-cyan-400/45 bg-[#090d16]/95 p-3.5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-cyan-300">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>{infoNote.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setInfoNote(null)}
                aria-label="Close material specification note"
                className="p-0.5 rounded text-[#929BA4] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#D6DADF] leading-relaxed">{infoNote.description}</p>
          </div>
        )}
      </div>
    );
  }
);

export default LandingMarzipanoViewport;

