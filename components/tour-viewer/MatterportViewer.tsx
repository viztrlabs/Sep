'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Headset,
  Layers,
  Mail,
  Maximize2,
  Pause,
  Phone,
  Play,
  Ruler,
  Share2,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTourEngine } from '@/components/tour-viewer/useTourEngine';
import { useShowcaseTelemetry } from '@/lib/xr/telemetry-client';
import type { TourScene } from '@/lib/tourClientStore';
import type { PresenterProfile, TourShowcasePayload } from '@/types/tour';

interface ShowcaseScene {
  id: string;
  label: string;
  thumbnail: string;
  waypoints: Array<{ id: string; targetSceneId: string; xPct: number; yPct: number; label: string }>;
  mattertags: Array<{ id: string; title: string; detail: string; xPct: number; yPct: number }>;
}

const SHOWCASE_SCENES: ShowcaseScene[] = [
  {
    id: '01-atrium',
    label: '01 Grand Atrium',
    thumbnail: '/images/viztr/hero-pavilion.jpg',
    waypoints: [
      { id: 'wp-1', targetSceneId: '02-bathroom', xPct: 38, yPct: 74, label: 'Walk to Marble Bath' },
      { id: 'wp-2', targetSceneId: '03-terrace', xPct: 64, yPct: 70, label: 'Walk to Sky Terrace' },
    ],
    mattertags: [
      {
        id: 'mt-1',
        title: 'Travertine Cantilever',
        detail: 'Honed Roman travertine soffit with recessed 2700K architectural grazing.',
        xPct: 48,
        yPct: 38,
      },
    ],
  },
  {
    id: '02-bathroom',
    label: '02 Marble Bath',
    thumbnail: '/images/viztr/studio-interior.jpg',
    waypoints: [
      { id: 'wp-3', targetSceneId: '01-atrium', xPct: 50, yPct: 76, label: 'Return to Grand Atrium' },
    ],
    mattertags: [
      {
        id: 'mt-2',
        title: 'Bookmatched Calacatta',
        detail: 'Full-height bookmatched Italian marble slab with brushed bronze fixtures.',
        xPct: 58,
        yPct: 45,
      },
    ],
  },
  {
    id: '03-terrace',
    label: '03 Sky Terrace',
    thumbnail: '/images/viztr/xr-webxr.jpg',
    waypoints: [
      { id: 'wp-4', targetSceneId: '01-atrium', xPct: 44, yPct: 75, label: 'Return to Grand Atrium' },
    ],
    mattertags: [
      {
        id: 'mt-3',
        title: 'Infinity Horizon Edge',
        detail: '18-meter cantilevered lap pool overlooking the marina skyline.',
        xPct: 52,
        yPct: 52,
      },
    ],
  },
];

function formatAzimuth(deg: number): string {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const dir = dirs[Math.round(norm / 45) % 8];
  return `${norm}° ${dir}`;
}

export function MatterportViewer({
  slug,
  initialTour,
}: {
  slug: string;
  initialTour: TourShowcasePayload | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const title =
    initialTour?.title ||
    slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

  const { trackQrScan } = useShowcaseTelemetry({
    slug,
    serviceType: 'TOUR',
  });

  const showcaseScenes: ShowcaseScene[] = useMemo(() => {
    const rawScenes = initialTour?.scenes;
    if (Array.isArray(rawScenes) && rawScenes.length > 0) {
      return rawScenes.map((rs: Record<string, unknown>, idx) => {
        const id = String(rs.id || `room-${idx}`);
        const label = String(rs.name || rs.label || `Room ${String(idx).padStart(2, '0')}`);
        const thumbnail = String(rs.url || rs.imageUrl || rs.thumbnailUrl || '/360-images/00.jpg');
        const nextScene = rawScenes[(idx + 1) % rawScenes.length] as Record<string, unknown>;
        const nextId = String(nextScene?.id || id);
        return {
          id,
          label,
          thumbnail,
          waypoints:
            rawScenes.length > 1
              ? [
                  {
                    id: `wp-${id}`,
                    targetSceneId: nextId,
                    xPct: 50,
                    yPct: 74,
                    label: `Walk to ${String(nextScene?.name || 'Next Room')}`,
                  },
                ]
              : [],
          mattertags: (initialTour?.mattertags || [])
            .filter((m) => m.roomId === id)
            .map((m) => ({
              id: m.id,
              title: m.title,
              detail: m.description,
              xPct: 50,
              yPct: 42,
            })),
        };
      });
    }
    return SHOWCASE_SCENES;
  }, [initialTour]);

  const [activeSceneId, setActiveSceneId] = useState(showcaseScenes[0].id);
  const [viewMode, setViewMode] = useState<'walkthrough' | 'dollhouse' | 'floorplan'>('walkthrough');
  const [gliding, setGliding] = useState(false);
  const [autotour, setAutotour] = useState(false);
  const [reelOpen, setReelOpen] = useState(true);
  const [muted, setMuted] = useState(true);

  const [presenterOpen, setPresenterOpen] = useState(false);
  const presenter: PresenterProfile = initialTour?.presenter || {
    name: 'Marcus Vance · VizTR',
    title: 'Principal Architectural Visualization Director',
    phone: '+971 4 555 0192',
    email: 'studio@viztr.com',
  };

  const [shareOpen, setShareOpen] = useState(false);
  const [activeMattertagId, setActiveMattertagId] = useState<string | null>(null);

  const [measureMode, setMeasureMode] = useState(false);
  const [measureUnit, setMeasureUnit] = useState<'m' | 'ft'>('m');
  const [measurePts, setMeasurePts] = useState<
    Array<{ xPct: number; yPct: number; vec3?: [number, number, number] }>
  >([]);

  const engineScenes: TourScene[] = useMemo(
    () =>
      showcaseScenes.map((s) => ({
        id: s.id,
        name: s.label,
        type: '360',
        url: s.thumbnail,
        thumbnailUrl: s.thumbnail,
        initialYaw: 0,
        initialPitch: 0,
        initialFov: 75,
        hotspots: s.waypoints.map((wp, wIdx) => ({
          id: wp.id,
          type: 'navigation' as const,
          yaw: ((wIdx * 72 + 24) * Math.PI) / 180,
          pitch: -0.25,
          targetSceneId: wp.targetSceneId,
          label: wp.label,
        })),
      })),
    [showcaseScenes]
  );

  const engine = useTourEngine(containerRef, {
    scenes: engineScenes,
    activeSceneId,
    onSceneChange: (id) => setActiveSceneId(id),
  });

  const { resize, setAutorotate } = engine;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          resize(width, height);
        }
      }
    });

    observer.observe(el);
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    resize(w, h);

    return () => observer.disconnect();
  }, [resize]);

  // Live SPHR camera azimuth in degrees: ((-yaw * 180 / PI) % 360 + 360) % 360
  const azimuthDeg = useMemo(() => {
    const raw = (-engine.view.yaw * 180) / Math.PI;
    return ((raw % 360) + 360) % 360;
  }, [engine.view.yaw]);

  const activeScene = useMemo(
    () => showcaseScenes.find((s) => s.id === activeSceneId) || showcaseScenes[0],
    [activeSceneId, showcaseScenes]
  );

  const navigateToScene = (nextId: string) => {
    setGliding(true);
    setActiveMattertagId(null);
    setTimeout(() => {
      setActiveSceneId(nextId);
      setGliding(false);
    }, 280);
  };

  useEffect(() => {
    setAutorotate(autotour, 0.5);
    if (!autotour) return undefined;
    const id = setInterval(() => {
      const idx = showcaseScenes.findIndex((s) => s.id === activeSceneId);
      const next = showcaseScenes[(idx + 1) % showcaseScenes.length];
      navigateToScene(next.id);
    }, 5500);
    return () => clearInterval(id);
  }, [autotour, activeSceneId, setAutorotate, showcaseScenes]);

  const measuredDistance = useMemo(() => {
    if (measurePts.length < 2) return null;
    const [a, b] = measurePts;
    let meters: number;
    if (a.vec3 && b.vec3) {
      const dx = b.vec3[0] - a.vec3[0];
      const dy = b.vec3[1] - a.vec3[1];
      const dz = b.vec3[2] - a.vec3[2];
      meters = Math.sqrt(dx * dx + dy * dy + dz * dz);
    } else {
      const dx = b.xPct - a.xPct;
      const dy = b.yPct - a.yPct;
      meters = Math.sqrt(dx * dx + dy * dy) * 0.14;
    }
    if (measureUnit === 'ft') {
      const totalInches = Math.round(meters * 39.3701);
      const ft = Math.floor(totalInches / 12);
      const inch = totalInches % 12;
      return `${ft} ft ${inch} in`;
    }
    return `${meters.toFixed(2)} m`;
  }, [measurePts, measureUnit]);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleMeasureClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!measureMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const vec3 = engine.raycastSphere(e.clientX, e.clientY) ?? undefined;
    setMeasurePts((prev) => {
      const next = prev.length >= 2 ? [{ xPct, yPct, vec3 }] : [...prev, { xPct, yPct, vec3 }];
      if (next.length === 2 && next[0].vec3 && next[1].vec3) {
        engine.setMeasurementLine(next[0].vec3, next[1].vec3);
      } else {
        engine.setMeasurementLine(null, null);
      }
      return next;
    });
  };

  return (
    <div
      className={`relative w-full h-full bg-[#090d16] text-white transition-transform duration-300 ${
        gliding ? 'scale-105 opacity-85' : 'scale-100 opacity-100'
      }`}
    >
      {/* Core SPHR WebGL Viewport */}
      <div
        ref={containerRef}
        onPointerDown={() => {
          if (autotour) setAutotour(false);
        }}
        className="absolute inset-0 w-full h-full"
      />

      {/* 3D Measurement Tape Overlay */}
      {measureMode && (
        <div
          onClick={handleMeasureClick}
          className="fixed inset-0 z-20 cursor-crosshair bg-cyan-500/5"
        >
          <svg className="w-full h-full pointer-events-none">
            {measurePts.length === 2 && (
              <line
                x1={`${measurePts[0].xPct}%`}
                y1={`${measurePts[0].yPct}%`}
                x2={`${measurePts[1].xPct}%`}
                y2={`${measurePts[1].yPct}%`}
                stroke="#63D7E8"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
            )}
          </svg>
          {measurePts.map((pt, i) => (
            <div
              key={i}
              style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#63D7E8] border-2 border-white pointer-events-none"
            />
          ))}
          {measuredDistance && (
            <div
              style={{
                left: `${(measurePts[0].xPct + measurePts[1].xPct) / 2}%`,
                top: `${(measurePts[0].yPct + measurePts[1].yPct) / 2}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-full bg-[#090d16]/90 border border-[#63D7E8] text-xs font-mono text-[#63D7E8]"
            >
              {measuredDistance}
            </div>
          )}
        </div>
      )}

      {/* Concentric Mattertag Beacons */}
      {activeScene.mattertags.map((mt) => (
        <div
          key={mt.id}
          style={{ left: `${mt.xPct}%`, top: `${mt.yPct}%` }}
          className="fixed z-20 -translate-x-1/2 -translate-y-1/2"
        >
          <button
            type="button"
            onClick={() => setActiveMattertagId((prev) => (prev === mt.id ? null : mt.id))}
            className="w-6 h-6 rounded-full bg-[#63D7E8]/30 border-2 border-[#63D7E8] flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-white" />
          </button>
          {activeMattertagId === mt.id && (
            <div className="mt-2 w-60 p-3 rounded-xl bg-[#090d16]/95 border border-[#63D7E8]/40 backdrop-blur-md shadow-2xl text-xs space-y-1">
              <div className="font-display font-bold text-white">{mt.title}</div>
              <p className="text-[#929BA4] leading-relaxed">{mt.detail}</p>
            </div>
          )}
        </div>
      ))}

      {/* Top Left: Heading Compass & Presenter HUD */}
      <div className="fixed top-4 left-4 z-30 flex items-center gap-2.5">
        <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15">
          <Compass className="w-4 h-4 text-[#63D7E8]" />
          <span className="font-mono text-xs font-bold text-[#63D7E8]">
            {formatAzimuth(azimuthDeg)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPresenterOpen((v) => !v)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 hover:border-[#63D7E8] cursor-pointer"
        >
          <User className="w-3.5 h-3.5 text-[#63D7E8]" />
          <span className="font-display text-xs font-semibold text-white">{title}</span>
        </button>
      </div>

      {presenterOpen && (
        <div className="fixed top-16 left-4 z-40 w-72 p-4 rounded-2xl bg-[#0d1424]/95 border border-white/15 backdrop-blur-xl shadow-2xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-white">{presenter.name}</span>
            <button type="button" onClick={() => setPresenterOpen(false)} className="text-[#929BA4] hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[#929BA4]">{presenter.title}</div>
          <div className="flex items-center gap-2 text-[#D5DDE3] font-mono">
            <Phone className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>{presenter.phone}</span>
          </div>
          <div className="flex items-center gap-2 text-[#D5DDE3] font-mono">
            <Mail className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>{presenter.email}</span>
          </div>
        </div>
      )}

      {/* Top Right: Audio & Measurement Tape */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        {measureMode && (
          <>
            <button
              type="button"
              onClick={() => setMeasureUnit((u) => (u === 'm' ? 'ft' : 'm'))}
              className="px-2.5 py-2 rounded-full bg-[#090d16]/80 border border-white/15 text-xs font-mono text-[#63D7E8] cursor-pointer"
            >
              {measureUnit === 'm' ? 'm' : 'ft/in'}
            </button>
            <button
              type="button"
              onClick={() => setMeasurePts([])}
              title="Clear Measurements"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-full bg-[#090d16]/80 border border-white/15 text-xs font-mono text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            setMeasureMode((v) => !v);
            setMeasurePts([]);
          }}
          title="3D Measurement Tape"
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full backdrop-blur-md border text-xs font-mono cursor-pointer ${
            measureMode
              ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
              : 'bg-[#090d16]/80 text-white border-white/15 hover:border-[#63D7E8]'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
          <span>{measureMode ? 'Measuring' : 'Measure'}</span>
        </button>

        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className="p-2.5 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 text-white hover:border-[#63D7E8] cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#63D7E8]" />}
        </button>
      </div>

      {/* Bottom Left: Highlight Reel & Autotour + Multi-Mode Dock */}
      <div className="fixed bottom-4 left-4 z-30 flex flex-col gap-2 max-w-[calc(100vw-8rem)]">
        {reelOpen && (
          <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#090d16]/85 backdrop-blur-md border border-white/15 overflow-x-auto">
            {showcaseScenes.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => navigateToScene(sc.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
                  activeSceneId === sc.id
                    ? 'bg-[#63D7E8] text-[#090d16] font-bold'
                    : 'text-[#D5DDE3] hover:bg-white/10'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutotour((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full backdrop-blur-md border text-xs font-mono cursor-pointer ${
              autotour
                ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                : 'bg-[#090d16]/80 text-white border-white/15'
            }`}
          >
            {autotour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autotour ? 'Pause' : 'Autotour'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReelOpen((v) => !v)}
            className="px-3 py-2 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 text-xs font-mono text-white cursor-pointer"
          >
            {reelOpen ? 'Hide Reel' : 'Show Reel'}
          </button>

          <div className="flex items-center gap-1 p-1 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15">
            {(
              [
                { id: 'walkthrough', label: 'Walkthrough', icon: Compass },
                { id: 'dollhouse', label: 'Dollhouse', icon: Box },
                { id: 'floorplan', label: 'Floorplan', icon: Layers },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setViewMode(m.id);
                    engine.setCameraMode(m.id);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[#63D7E8] text-[#090d16] font-bold'
                      : 'text-[#D5DDE3] hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Right: VR, Share, Fullscreen */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => trackQrScan('VR')}
          title="Launch VR Mode"
          className="p-2.5 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 text-white hover:border-[#63D7E8] cursor-pointer"
        >
          <Headset className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (!shareOpen) {
              trackQrScan('WEBAR');
            }
            setShareOpen((v) => !v);
          }}
          title="Share Tour"
          className="p-2.5 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 text-white hover:border-[#63D7E8] cursor-pointer"
        >
          <Share2 className="w-4 h-4 text-[#63D7E8]" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title="Fullscreen"
          className="p-2.5 rounded-full bg-[#090d16]/80 backdrop-blur-md border border-white/15 text-white hover:border-[#63D7E8] cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {shareOpen && (
        <div className="fixed bottom-16 right-4 z-40 w-64 p-4 rounded-2xl bg-[#0d1424]/95 border border-white/15 backdrop-blur-xl shadow-2xl space-y-2 text-xs">
          <div className="font-display font-bold text-white">Share 3D Showcase</div>
          <div className="font-mono text-[11px] text-[#63D7E8] break-all">
            /virtual-tour/{slug}
          </div>
          <button
            type="button"
            onClick={() => setShareOpen(false)}
            className="w-full py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}

export default MatterportViewer;
