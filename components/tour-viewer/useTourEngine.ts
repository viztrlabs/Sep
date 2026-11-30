'use client';

/**
 * useTourEngine — unified Three.js SPHR 360° panorama engine for the tour
 * viewer, landing dashboard, and tour builder viewport.
 *
 * Replaces the legacy Marzipano runtime with ThreePanoramaEngine while keeping
 * a lightweight compatibility facade for callers using view/controls helpers.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TourScene } from '@/lib/tourClientStore';
import {
  ThreePanoramaEngine,
  type ThreePanoramaHotspotHandle,
} from '@/lib/xr/three-panorama-engine';
import {
  renderViewerHotspot,
  renderAlignmentMarker,
  destroyHotspotElement,
} from './hotspotRenderers';

export interface EngineView {
  yaw: number;
  pitch: number;
  fov: number;
}

interface UseTourEngineOpts {
  scenes: TourScene[];
  activeSceneId: string;
  transitionDuration?: number;
  onSceneChange?: (sceneId: string) => void;
  onHotspotClick?: (sceneId: string, hotspotId: string) => void;
}

export interface EngineApi {
  loading: boolean;
  progress: number;
  error: string | null;
  view: EngineView;
  getViewer: () => any;
  getMarzipano: () => any;
  getCurrentScene: () => any;
  lookTo: (yaw: number, pitch: number, fov?: number) => void;
  zoomBy: (factor: number) => void;
  screenToCoordinates: (x: number, y: number) => { yaw: number; pitch: number } | null;
  setAutorotate: (enabled: boolean, speedDegPerSec?: number) => void;
  reload: () => void;
}

/**
 * Minimal compatibility helper object so GyroscopeControl can register its
 * DeviceOrientation method without importing the removed marzipano package.
 */
function createGyroCompatShim() {
  class Dynamics {
    offset = 0;
  }

  function eventEmitter(target: Record<string, any>) {
    const handlers = new Map<string, Set<(...args: any[]) => void>>();
    target.addEventListener = (event: string, fn: (...args: any[]) => void) => {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(fn);
    };
    target.removeEventListener = (event: string, fn: (...args: any[]) => void) => {
      handlers.get(event)?.delete(fn);
    };
    target.emit = (event: string, ...args: any[]) => {
      handlers.get(event)?.forEach((fn) => fn(...args));
    };
    return target;
  }

  return {
    Dynamics,
    dependencies: { eventEmitter },
    util: {
      degToRad: (deg: number) => (deg * Math.PI) / 180,
    },
  };
}

export function useTourEngine(
  containerRef: React.RefObject<HTMLElement | null>,
  opts: UseTourEngineOpts
): EngineApi {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<EngineView>({ yaw: 0, pitch: 0, fov: Math.PI / 2 });
  const [ready, setReady] = useState(false);
  const [activatedSceneId, setActivatedSceneId] = useState<string | null>(null);
  const [autorotateState, setAutorotateState] = useState({ enabled: false, speed: 1 });
  const [autorotateTick, setAutorotateTick] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const engineRef = useRef<ThreePanoramaEngine | null>(null);
  const compatShimRef = useRef<ReturnType<typeof createGyroCompatShim> | null>(null);
  const viewerFacadeRef = useRef<any>(null);
  const sceneFacadeRef = useRef<any>(null);
  const activeHotspotsRef = useRef<{ handle: ThreePanoramaHotspotHandle; el: HTMLElement }[]>([]);
  const hotspotSyncRef = useRef<{ sceneId: string | null; sig: string }>({ sceneId: null, sig: '' });
  const controlMethodsRef = useRef<Map<string, { method: any; enabled: boolean }>>(new Map());
  const optsRef = useRef(opts);
  optsRef.current = opts;

  // --- Engine lifecycle (re-runs on WebGL context restore via reloadKey) ---
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    try {
      setLoading(true);
      setError(null);
      setProgress(0.2);

      const engine = new ThreePanoramaEngine(container, {
        yaw: 0,
        pitch: 0,
        fov: Math.PI / 2,
      });
      engineRef.current = engine;
      compatShimRef.current = createGyroCompatShim();

      const viewFacade = {
        yaw: () => engine.getView().yaw,
        pitch: () => engine.getView().pitch,
        fov: () => engine.getView().fov,
        setYaw: (yaw: number) => engine.setView({ yaw }, true),
        setPitch: (pitch: number) => engine.setView({ pitch }, true),
        setFov: (fov: number) => engine.setView({ fov }, true),
        setParameters: (params: { yaw?: number; pitch?: number; fov?: number }) =>
          engine.setView(params, true),
        coordinatesToScreen: (coords: { yaw: number; pitch: number } | [number, number]) => {
          const yaw = Array.isArray(coords) ? coords[0] : coords.yaw;
          const pitch = Array.isArray(coords) ? coords[1] : coords.pitch;
          return engine.coordinatesToScreen(yaw, pitch);
        },
        screenToCoordinates: (pt: { x: number; y: number } | [number, number]) => {
          const x = Array.isArray(pt) ? pt[0] : pt.x;
          const y = Array.isArray(pt) ? pt[1] : pt.y;
          return engine.screenToCoordinates(x, y);
        },
      };

      const hotspotContainerFacade = {
        createHotspot: (el: HTMLElement, coords: { yaw: number; pitch: number }) =>
          engine.createHotspot(el, coords),
        destroyHotspot: (handle: ThreePanoramaHotspotHandle | HTMLElement) =>
          engine.destroyHotspot(handle),
      };

      const sceneFacade = {
        view: () => viewFacade,
        hotspotContainer: () => hotspotContainerFacade,
      };
      sceneFacadeRef.current = sceneFacade;

      const controlsFacade: any = {
        registerMethod: (name: string, method: any) => {
          const entry = { method, enabled: false };
          controlMethodsRef.current.set(name, entry);
          if (method?.addEventListener) {
            method.addEventListener('parameterDynamics', (param: string, dyn: { offset?: number }) => {
              const current = controlMethodsRef.current.get(name);
              if (!current?.enabled || !engineRef.current) return;
              const delta = dyn?.offset ?? 0;
              if (!delta) return;
              const cur = engineRef.current.getView();
              if (param === 'yaw') {
                engineRef.current.setView({ yaw: cur.yaw + delta }, true);
              } else if (param === 'pitch') {
                engineRef.current.setView({ pitch: cur.pitch + delta }, true);
              }
            });
          }
        },
        enableMethod: (name: string) => {
          const entry = controlMethodsRef.current.get(name);
          if (entry) entry.enabled = true;
        },
        disableMethod: (name: string) => {
          const entry = controlMethodsRef.current.get(name);
          if (entry) entry.enabled = false;
        },
      };

      viewerFacadeRef.current = {
        scene: () => sceneFacade,
        controls: () => controlsFacade,
        lookTo: (params: { yaw?: number; pitch?: number; fov?: number }) => engine.lookTo(params),
        updateSize: () => engine.resize(),
        destroy: () => engine.destroy(),
      };

      const unsubView = engine.onViewChange((nextView) => {
        if (!cancelled) {
          setView(nextView);
        }
      });

      const unsubRestore = engine.onContextRestored(() => {
        if (!cancelled) {
          setReloadKey((k) => k + 1);
        }
      });

      setProgress(0.8);
      setReady(true);
      setLoading(false);

      return () => {
        cancelled = true;
        unsubView();
        unsubRestore();
        for (const { method } of controlMethodsRef.current.values()) {
          method?.__cleanup?.();
        }
        controlMethodsRef.current.clear();
        for (const { el } of activeHotspotsRef.current) {
          destroyHotspotElement(el);
        }
        activeHotspotsRef.current = [];
        hotspotSyncRef.current = { sceneId: null, sig: '' };
        engine.destroy();
        engineRef.current = null;
        viewerFacadeRef.current = null;
        sceneFacadeRef.current = null;
        setReady(false);
        setActivatedSceneId(null);
      };
    } catch (err) {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : 'Failed to initialize Three.js tour engine');
        setLoading(false);
      }
      return undefined;
    }
  }, [reloadKey, containerRef]);

  // --- Scene switch on activeSceneId change ---
  useEffect(() => {
    const engine = engineRef.current;
    if (!ready || !engine || !opts.activeSceneId) return;
    const { scenes, onSceneChange } = optsRef.current;
    const scene = scenes.find((s) => s.id === opts.activeSceneId);
    if (!scene) return;
    let cancelled = false;

    const loadScene = async () => {
      try {
        setError(null);
        setProgress(0.35);

        const vc = scene.viewConstraints || {
          top: -90,
          bottom: 90,
          left: -180,
          right: 180,
          zoomMin: 35,
          zoomMax: 120,
        };

        engine.setLimits({
          minFovRad: ((vc.zoomMin ?? 35) * Math.PI) / 180,
          maxFovRad: ((vc.zoomMax ?? 120) * Math.PI) / 180,
          minPitchRad: (Math.max(-85, Math.min(vc.top ?? -85, vc.bottom ?? 85)) * Math.PI) / 180,
          maxPitchRad: (Math.min(85, Math.max(vc.top ?? -85, vc.bottom ?? 85)) * Math.PI) / 180,
        });

        let yaw = ((scene.initialYaw || 0) * Math.PI) / 180;
        let pitch = ((scene.initialPitch || 0) * Math.PI) / 180;
        if (scene.spatialAlignment) {
          const r = scene.spatialAlignment.rotation;
          const sinYaw = 2 * (r.w * r.y + r.x * r.z);
          const cosYaw = 1 - 2 * (r.y * r.y + r.z * r.z);
          yaw += Math.atan2(sinYaw, cosYaw);
          const sinPitch = 2 * (r.w * r.x - r.y * r.z);
          pitch += Math.asin(Math.max(-1, Math.min(1, sinPitch)));
        }

        const fov = ((scene.initialFov || 75) * Math.PI) / 180;
        engine.setView({ yaw, pitch, fov }, true);

        const imageUrl = scene.url || scene.tileUrl || '';
        if (imageUrl) {
          await engine.loadImage(imageUrl);
        }
        if (cancelled) return;

        hotspotSyncRef.current = { sceneId: null, sig: '' };
        setProgress(1);
        setActivatedSceneId(scene.id);
        setView(engine.getView());
        onSceneChange?.(scene.id);
        setAutorotateState({
          enabled: !!scene.autorotateEnabled,
          speed: scene.autorotateSpeed || 1,
        });
        setAutorotateTick((k) => k + 1);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load panorama scene');
        }
      }
    };

    loadScene();

    return () => {
      cancelled = true;
    };
  }, [ready, opts.activeSceneId]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Hotspot & alignment marker sync for the active scene ---
  useEffect(() => {
    const engine = engineRef.current;
    if (!ready || !engine) return;
    const { scenes, activeSceneId, onHotspotClick } = optsRef.current;
    if (activatedSceneId !== activeSceneId) return;
    const scene = scenes.find((s) => s.id === activeSceneId);
    if (!scene) return;

    const sig =
      JSON.stringify((scene.hotspots ?? []).map((h) => [h.id, h.yaw, h.pitch, h.type])) +
      JSON.stringify((scene.alignmentMarkers ?? []).map((m) => [m.id, m.yaw, m.pitch]));
    if (hotspotSyncRef.current.sceneId === scene.id && hotspotSyncRef.current.sig === sig) return;
    hotspotSyncRef.current = { sceneId: scene.id, sig };

    for (const { handle, el } of activeHotspotsRef.current) {
      engine.destroyHotspot(handle);
      destroyHotspotElement(el);
    }
    const created: { handle: ThreePanoramaHotspotHandle; el: HTMLElement }[] = [];
    for (const hs of scene.hotspots || []) {
      const el = renderViewerHotspot(hs, () => onHotspotClick?.(scene.id, hs.id));
      const handle = engine.createHotspot(el, { yaw: hs.yaw, pitch: hs.pitch });
      created.push({ handle, el });
    }
    for (const marker of scene.alignmentMarkers || []) {
      const el = renderAlignmentMarker(marker);
      const handle = engine.createHotspot(el, { yaw: marker.yaw, pitch: marker.pitch });
      created.push({ handle, el });
    }
    activeHotspotsRef.current = created;
  }, [ready, activatedSceneId, opts.activeSceneId, opts.scenes]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Autorotate sync ---
  useEffect(() => {
    const engine = engineRef.current;
    if (!ready || !engine) return;
    engine.setAutorotate(autorotateState.enabled, (autorotateState.speed * Math.PI) / 180);
  }, [ready, autorotateState, autorotateTick, reloadKey]);

  const getViewer = useCallback(() => viewerFacadeRef.current, []);
  const getMarzipano = useCallback(() => compatShimRef.current, []);
  const getCurrentScene = useCallback(() => sceneFacadeRef.current, []);

  const lookTo = useCallback((yaw: number, pitch: number, fov?: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.lookTo({ yaw, pitch, ...(fov != null ? { fov } : {}) });
  }, []);

  const zoomBy = useCallback((factor: number) => {
    engineRef.current?.zoomBy(factor);
  }, []);

  const screenToCoordinates = useCallback((x: number, y: number) => {
    return engineRef.current?.screenToCoordinates(x, y) ?? null;
  }, []);

  const setAutorotate = useCallback((enabled: boolean, speedDegPerSec?: number) => {
    setAutorotateState({ enabled, speed: speedDegPerSec ?? 1 });
  }, []);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return {
    loading,
    progress,
    error,
    view,
    getViewer,
    getMarzipano,
    getCurrentScene,
    lookTo,
    zoomBy,
    screenToCoordinates,
    setAutorotate,
    reload,
  };
}
