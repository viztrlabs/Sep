'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import { ThreePanoramaEngine } from '@/lib/xr/three-panorama-engine';
import type { SpatialTourTelemetry, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

interface TourStationNode {
  id: string;
  label: string;
  panoramaUrl: string;
  floorLinks: Array<{ id: string; targetSceneId: string; yaw: number; pitch: number }>;
  mattertags: Array<{
    id: string;
    title: string;
    description: string;
    yaw: number;
    pitch: number;
  }>;
}

const DEFAULT_STATIONS: TourStationNode[] = [
  {
    id: '01-atrium',
    label: '01 Atrium',
    panoramaUrl: '/360-images/00.jpg',
    floorLinks: [
      { id: 'link-salon', targetSceneId: '02-salon', yaw: 0.45, pitch: -0.24 },
      { id: 'link-terrace', targetSceneId: '03-terrace', yaw: -0.75, pitch: -0.24 },
    ],
    mattertags: [
      {
        id: 'mt-atrium',
        title: 'Travertine Cantilever',
        description: 'Honed Roman travertine soffit with 2700K architectural slot grazing.',
        yaw: 0.12,
        pitch: 0.14,
      },
    ],
  },
  {
    id: '02-salon',
    label: '02 Salon',
    panoramaUrl: '/360-images/01.jpg',
    floorLinks: [
      { id: 'link-atrium-2', targetSceneId: '01-atrium', yaw: -2.4, pitch: -0.24 },
      { id: 'link-gallery', targetSceneId: '04-gallery', yaw: 0.9, pitch: -0.24 },
    ],
    mattertags: [
      {
        id: 'mt-salon',
        title: 'Acoustic Oak Louvers',
        description: 'Bookmatched smoked white oak baffles integrated into concealed HVAC plenums.',
        yaw: -0.4,
        pitch: 0.08,
      },
    ],
  },
  {
    id: '03-terrace',
    label: '03 Terrace',
    panoramaUrl: '/360-images/02.jpg',
    floorLinks: [{ id: 'link-atrium-3', targetSceneId: '01-atrium', yaw: 2.2, pitch: -0.24 }],
    mattertags: [
      {
        id: 'mt-terrace',
        title: 'Zero-Edge Reflection Basin',
        description: 'Structural glass parapet with perimeter infinity weir overlooking skyline.',
        yaw: 0.55,
        pitch: -0.04,
      },
    ],
  },
  {
    id: '04-gallery',
    label: '04 Gallery',
    panoramaUrl: '/360-images/04.jpg',
    floorLinks: [{ id: 'link-salon-4', targetSceneId: '02-salon', yaw: -2.1, pitch: -0.24 }],
    mattertags: [],
  },
];

function formatCompass(yawRad: number): { deg: number; cardinal: string } {
  const rawDeg = (yawRad * 180) / Math.PI;
  const deg = ((Math.round(rawDeg) % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(deg / 45) % 8];
  return { deg, cardinal };
}

interface MatterportTourEngineViewportProps {
  tourSlug: string;
  measureTape: boolean;
  clearMeasureNonce?: number;
  requestedStationId?: string | null;
  requestedStationNonce?: number;
  onTelemetryChange?: (telemetry: SpatialTourTelemetry) => void;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

/**
 * TOUR Engine Viewport: Direct ThreePanoramaEngine mount with 16K spherical panorama,
 * frosted floor discs, 650ms ease-in-out forward dolly transitions, Mattertag pins,
 * compass heading readout, and interactive 3D Euclidean laser measurement.
 */
export default function MatterportTourEngineViewport({
  tourSlug,
  measureTape,
  clearMeasureNonce = 0,
  requestedStationId,
  requestedStationNonce = 0,
  onTelemetryChange,
  onPerfSample,
}: MatterportTourEngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ThreePanoramaEngine | null>(null);
  const measureTapeRef = useRef(measureTape);
  measureTapeRef.current = measureTape;

  const measurePtsRef = useRef<[number, number, number][]>([]);
  const compassRef = useRef<{ deg: number; cardinal: string }>({ deg: 0, cardinal: 'N' });
  const measuredDistRef = useRef<number | null>(null);
  const onTelemetryRef = useRef(onTelemetryChange);
  onTelemetryRef.current = onTelemetryChange;
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;

  const [stations, setStations] = useState<TourStationNode[]>(DEFAULT_STATIONS);
  const [activeStationId, setActiveStationId] = useState<string>(DEFAULT_STATIONS[0].id);
  const [loading, setLoading] = useState(true);
  const [gliding, setGliding] = useState(false);
  const [activeTag, setActiveTag] = useState<{ title: string; description: string } | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const emitTelemetry = (stationId: string, stationList: TourStationNode[]) => {
    const cur = stationList.find((s) => s.id === stationId) || stationList[0];
    onTelemetryRef.current?.({
      stationId: cur.id,
      stationTitle: cur.label,
      stations: stationList.map((s) => ({ id: s.id, label: s.label })),
      compassDeg: compassRef.current.deg,
      compassCardinal: compassRef.current.cardinal,
      measuredDistanceMeters: measuredDistRef.current,
      measurePointCount: measurePtsRef.current.length as 0 | 1 | 2,
    });
  };

  // Fetch custom tour scenes if stored in .data/tours/ or Supabase
  useEffect(() => {
    if (!tourSlug || tourSlug === 'obsidian-pavilion-tour') return;
    let cancelled = false;
    fetch(`/api/tours/${encodeURIComponent(tourSlug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload?.tour?.scenes?.length) return;
        const rawScenes = payload.tour.scenes as Array<Record<string, any>>;
        const rawTags = Array.isArray(payload.tour.mattertags) ? payload.tour.mattertags : [];
        const mapped: TourStationNode[] = rawScenes.map((rs, idx) => {
          const id = String(rs.id || `station-${idx + 1}`);
          const next = rawScenes[(idx + 1) % rawScenes.length];
          return {
            id,
            label: String(rs.name || rs.label || `Station ${idx + 1}`),
            panoramaUrl: String(rs.url || rs.thumbnailUrl || '/360-images/00.jpg'),
            floorLinks:
              rawScenes.length > 1
                ? [
                    {
                      id: `ring-${id}`,
                      targetSceneId: String(next.id || id),
                      yaw: ((idx * 55) * Math.PI) / 180,
                      pitch: -0.24,
                    },
                  ]
                : [],
            mattertags: rawTags
              .filter((m: any) => !m.roomId || m.roomId === id)
              .map((m: any, mIdx: number) => ({
                id: String(m.id || `tag-${idx}-${mIdx}`),
                title: String(m.title || 'Detail Note'),
                description: String(m.description || ''),
                yaw: typeof m.yaw === 'number' ? m.yaw : (mIdx * 0.7) % Math.PI,
                pitch: typeof m.pitch === 'number' ? m.pitch : 0.1,
              })),
          };
        });
        if (mapped.length > 0) {
          setStations(mapped);
          setActiveStationId(mapped[0].id);
        }
      })
      .catch(() => {
        // Keep rich local architectural 360° stations
      });
    return () => {
      cancelled = true;
    };
  }, [tourSlug]);

  // Mount ThreePanoramaEngine cleanly with ResizeObserver & context restore
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new ThreePanoramaEngine(
      container,
      {
        yaw: 0,
        pitch: 0,
        fov: Math.PI / 2.2,
      },
      {
        onWebGLContextLost: () => setContextLost(true),
        onWebGLContextRestored: () => setContextLost(false),
        onPerfSample: (snap) => onPerfRef.current?.(snap),
      }
    );
    engineRef.current = engine;

    const unsubView = engine.onViewChange((view) => {
      compassRef.current = formatCompass(view.yaw);
      emitTelemetry(activeStationIdRef.current, stationsRef.current);
    });

    const unsubFloor = engine.onFloorRingClick((targetRoomId) => {
      dollyToStationRef.current(targetRoomId);
    });

    const unsubRestore = engine.onContextRestored(() => {
      setReloadNonce((n) => n + 1);
    });

    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!measureTapeRef.current) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const hit = engine.raycastSphere(e.clientX, e.clientY);
      if (!hit) return;

      const pts = measurePtsRef.current;
      if (pts.length >= 2) {
        measurePtsRef.current = [hit];
        measuredDistRef.current = null;
        engine.setMeasurementLine(null, null);
      } else if (pts.length === 1) {
        const p1 = pts[0];
        const dist = Math.hypot(hit[0] - p1[0], hit[1] - p1[1], hit[2] - p1[2]);
        measurePtsRef.current = [p1, hit];
        measuredDistRef.current = dist;
        engine.setMeasurementLine(p1, hit);
      } else {
        measurePtsRef.current = [hit];
        measuredDistRef.current = null;
      }
      emitTelemetry(activeStationIdRef.current, stationsRef.current);
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointerup', onPointerUp);

    const handleResize = () => engine.resize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerup', onPointerUp);
      unsubView();
      unsubFloor();
      unsubRestore();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadNonce]);

  const activeStationIdRef = useRef(activeStationId);
  activeStationIdRef.current = activeStationId;
  const stationsRef = useRef(stations);
  stationsRef.current = stations;

  const dollyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dollyToStation = (targetId: string) => {
    const engine = engineRef.current;
    const current = stationsRef.current.find((s) => s.id === activeStationIdRef.current);
    const link = current?.floorLinks.find((l) => l.targetSceneId === targetId);
    if (!engine || targetId === activeStationIdRef.current) return;

    setGliding(true);
    engine.lookTo(
      {
        yaw: link ? link.yaw : engine.getView().yaw,
        pitch: link ? link.pitch * 0.25 : 0,
        fov: Math.PI / 2.9,
      },
      650
    );

    if (dollyTimerRef.current) clearTimeout(dollyTimerRef.current);
    dollyTimerRef.current = setTimeout(() => {
      setActiveStationId(targetId);
      setGliding(false);
    }, 520);
  };
  const dollyToStationRef = useRef(dollyToStation);
  dollyToStationRef.current = dollyToStation;

  useEffect(() => {
    return () => {
      if (dollyTimerRef.current) clearTimeout(dollyTimerRef.current);
    };
  }, []);

  // Load active station equirectangular panorama, floor rings, and Mattertag DOM beacons
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const station = stations.find((s) => s.id === activeStationId) || stations[0];
    if (!station) return;

    let cancelled = false;
    setLoading(true);

    const hotspotHandles: Array<{ destroy: () => void }> = [];

    engine
      .loadImage(station.panoramaUrl, station.label)
      .then(() => {
        if (cancelled) return;
        engine.setView({ fov: Math.PI / 2.2 }, false);
        engine.syncSceneFloorRings(station.floorLinks);

        for (const tag of station.mattertags) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'w-7 h-7 rounded-full bg-cyan-400/90 hover:bg-cyan-300 border-2 border-white shadow-lg flex items-center justify-center text-[#07090e] text-[11px] font-bold cursor-pointer transition-transform hover:scale-110';
          btn.textContent = '+';
          btn.title = tag.title;
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            setActiveTag({ title: tag.title, description: tag.description });
          });
          const handle = engine.createHotspot(btn, { yaw: tag.yaw, pitch: tag.pitch });
          hotspotHandles.push(handle);
        }

        emitTelemetry(station.id, stations);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      for (const h of hotspotHandles) {
        h.destroy();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStationId, stations, reloadNonce]);

  // Handle station jump requested from AdaptiveDockControls
  useEffect(() => {
    if (!requestedStationId || requestedStationId === activeStationId) return;
    dollyToStation(requestedStationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedStationId, requestedStationNonce]);

  // Clear laser measurement line when measureTape turned off or cleared from dock
  useEffect(() => {
    if (!measureTape || clearMeasureNonce > 0) {
      measurePtsRef.current = [];
      measuredDistRef.current = null;
      engineRef.current?.setMeasurementLine(null, null);
      emitTelemetry(activeStationIdRef.current, stationsRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureTape, clearMeasureNonce]);

  return (
    <div className="relative w-full h-full bg-[#07090e] overflow-hidden">
      <div
        ref={containerRef}
        className={`w-full h-full transition-opacity duration-300 ${
          gliding ? 'opacity-75' : 'opacity-100'
        }`}
      />

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#07090e]/80 backdrop-blur-md text-white gap-2 pointer-events-none">
          <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
          <span className="text-xs font-mono uppercase tracking-wider text-cyan-300">
            Streaming 16K Panorama Sphere...
          </span>
        </div>
      )}

      {measureTape && (
        <div className="hidden sm:block absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-black/75 border border-cyan-400/50 text-cyan-300 text-[11px] font-mono pointer-events-none whitespace-nowrap">
          3D Laser Measure Armed — Click two points inside scene
        </div>
      )}

      {activeTag && (
        <div className="absolute top-20 right-4 sm:right-6 z-20 w-72 rounded-xl bg-black/85 backdrop-blur-xl border border-cyan-400/40 p-4 space-y-2 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-300">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{activeTag.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className="p-1 text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-neutral-200 leading-relaxed">{activeTag.description}</p>
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07090e]/90 text-xs font-mono text-amber-300">
          WebGL panorama context interrupted — awaiting GPU restoration...
        </div>
      )}
    </div>
  );
}
