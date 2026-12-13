'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  Compass,
  Footprints,
  Headset,
  Loader2,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GaussianSplatEngine,
  applySpatialOverlayAlwaysOnTop,
  createDecoupledRaycastCamera,
  patchCameraCloneForSparkLod,
  syncDecoupledRaycastCamera,
  type SplatLodTier,
  type SplatLodTelemetry,
} from '@/lib/xr/gaussian-splat-engine';
import {
  WebXRLocomotionManager,
  type LocomotionMode,
} from '@/lib/xr/webxr-locomotion';
import {
  bindWebGLContextEvents,
  disposeThreeScene,
  isSoftwareWebGL,
  prefersReducedMotion,
} from '@/lib/xr/webgl-lifecycle';
import { WebGLPerfSampler } from '@/lib/xr/webgl-perf-monitor';
import { resolveSpatialAssetUrl } from '@/lib/xr/resolve-spatial-asset-url';
import type { SpatialSplatTelemetry, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

export interface SpatialMattertagPin {
  id: string;
  title: string;
  description: string;
  position: [number, number, number];
}

export interface SplatViewportProps {
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  collisionMeshUrl?: string;
  scale?: number;
  lodScale?: number;
  flyInNonce?: number;
  hideInternalDock?: boolean;
  presenter?: { name: string; title?: string };
  mattertags?: SpatialMattertagPin[];
  onTelemetryChange?: (telemetry: SpatialSplatTelemetry) => void;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

const DEFAULT_MATTERTAGS: SpatialMattertagPin[] = [
  {
    id: 'pin-atrium',
    title: 'Main Atrium Volume',
    description: 'Double-height travertine gallery with real-time Gaussian splat reflections.',
    position: [0, 1.5, 0],
  },
  {
    id: 'pin-terrace',
    title: 'Cantilevered Terrace',
    description: '1 unit = 1m architectural scale with ground-snapped WebXR collision hull.',
    position: [1.8, 1.2, -1.6],
  },
];

function mapScaleToLodTier(val: number): SplatLodTier {
  if (val >= 1.5) return 'ultra';
  if (val >= 1.0) return 'high';
  if (val >= 0.5) return 'medium';
  return 'low';
}

export default function SplatViewport({
  title,
  splatUrl,
  colliderUrl,
  collisionMeshUrl,
  scale = 1,
  lodScale,
  flyInNonce = 0,
  hideInternalDock = false,
  presenter,
  mattertags = DEFAULT_MATTERTAGS,
  onTelemetryChange,
  onPerfSample,
}: SplatViewportProps) {
  const resolvedColliderUrl = collisionMeshUrl || colliderUrl;
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GaussianSplatEngine | null>(null);
  const locomotionRef = useRef<WebXRLocomotionManager | null>(null);
  const onTelemetryRef = useRef(onTelemetryChange);
  onTelemetryRef.current = onTelemetryChange;
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [splatCount, setSplatCount] = useState(0);
  const fpsRef = useRef<number>(0);
  const [lodTelemetry, setLodTelemetry] = useState<SplatLodTelemetry | null>(null);
  const [mode, setMode] = useState<LocomotionMode>('orbit');
  const [xrSupported, setXrSupported] = useState(false);
  const [xrPresenting, setXrPresenting] = useState(false);
  const [activeTag, setActiveTag] = useState<SpatialMattertagPin | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposing = false;
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d16');

    const camera = patchCameraCloneForSparkLod(
      new THREE.PerspectiveCamera(65, width / height, 0.08, 500)
    );
    const raycastCamera = createDecoupledRaycastCamera(camera);

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      setLoading(false);
      return;
    }
    renderer.xr.enabled = true;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGl ? 1 : 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const effectiveLodScale = lodScale ?? scale;
    const initialTier = mapScaleToLodTier(effectiveLodScale);

    const engine = new GaussianSplatEngine(renderer, softwareGl, {
      onProgress: (pct) => {
        if (!disposing) setProgress(pct);
      },
      onLodTierChange: (telemetry) => {
        if (disposing) return;
        setLodTelemetry(telemetry);
        onTelemetryRef.current?.({
          splatCount: telemetry.splatCount,
          tier: telemetry.tier,
          renderScale: telemetry.lodRenderScale,
          fps: fpsRef.current,
        });
      },
    });
    engineRef.current = engine;
    void engine.setVisible(true);
    engine.applyTuning({
      splatScale: effectiveLodScale,
      scale: effectiveLodScale,
      lodTier: initialTier,
    });
    scene.add(engine.rootGroup);

    // Depth-layered 3D Mattertag pins
    const tagGroup = new THREE.Group();
    tagGroup.name = 'viztr-splat-mattertags';
    const tagMeshes: THREE.Mesh[] = [];
    const tagMap = new Map<THREE.Object3D, SpatialMattertagPin>();

    for (const tag of mattertags) {
      const pinGeo = new THREE.SphereGeometry(0.11, 24, 24);
      const pinMat = new THREE.MeshBasicMaterial({
        color: '#63D7E8',
        transparent: true,
        opacity: 0.92,
        depthTest: true,
        depthWrite: false,
      });
      const pinMesh = new THREE.Mesh(pinGeo, pinMat);
      pinMesh.position.set(tag.position[0], tag.position[1], tag.position[2]);
      pinMesh.renderOrder = 999;

      const haloGeo = new THREE.RingGeometry(0.15, 0.21, 32);
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.renderOrder = 999;
      pinMesh.add(halo);

      applySpatialOverlayAlwaysOnTop(pinMesh, 999);
      tagGroup.add(pinMesh);
      tagMeshes.push(pinMesh);
      tagMap.set(pinMesh, tag);
    }
    scene.add(tagGroup);

    const locomotion = new WebXRLocomotionManager({
      camera,
      renderer,
      scene,
      domElement: renderer.domElement,
      raycastFloor: (rc) => engine.raycastCollider(rc),
      eyeHeightMeters: 1.6,
      onSessionChange: (presenting) => {
        if (!disposing) setXrPresenting(presenting);
      },
    });
    locomotionRef.current = locomotion;
    locomotion.isXRSupported().then((supported) => {
      if (!disposing) setXrSupported(supported);
    });

    const raycaster = new THREE.Raycaster();
    let downX = 0;
    let downY = 0;
    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      syncDecoupledRaycastCamera(raycastCamera, camera);
      raycaster.setFromCamera(ndc, raycastCamera);
      const hits = raycaster.intersectObjects(tagMeshes, false);
      if (hits.length > 0) {
        const hitTag = tagMap.get(hits[0].object);
        if (hitTag) setActiveTag(hitTag);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const unbindContext = bindWebGLContextEvents(renderer.domElement, {
      isDisposing: () => disposing,
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });

    const handleResize = () => {
      if (!container || disposing) return;
      const w = Math.max(container.clientWidth || window.innerWidth, 1);
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    const reducedMotion = prefersReducedMotion();

    Promise.all([
      engine.loadSplatUrl(resolveSpatialAssetUrl(splatUrl), title),
      resolvedColliderUrl
        ? engine.loadCollisionMesh(resolveSpatialAssetUrl(resolvedColliderUrl))
        : Promise.resolve(null),
    ])
      .then(([res, collider]) => {
        if (disposing) return;
        if (collider) {
          locomotion.setCollisionMesh(collider);
        }
        if (res.ok) {
          setSplatCount(res.splatCount);
          onTelemetryRef.current?.({
            splatCount: res.splatCount,
            tier: engine.getLodTelemetry().tier,
            renderScale: effectiveLodScale,
          });
          if (!reducedMotion) {
            engine.triggerFlyIn(1200);
          }
          setError(null);
        } else {
          setError(res.error || 'Unable to load Gaussian splat');
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!disposing) {
          setError(err instanceof Error ? err.message : 'Failed to load splat');
          setLoading(false);
        }
      });

    const perfSampler = new WebGLPerfSampler(softwareGl, (snap) => {
      if (!disposing) onPerfRef.current?.(snap);
    });

    let lastTime = performance.now();
    let lastSoftwareRender = 0;
    let fpsFrames = 0;
    let fpsWindowStart = performance.now();
    renderer.setAnimationLoop(() => {
      if (disposing) return;
      const now = performance.now();
      const dtSec = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      locomotion.tick(dtSec);
      if (softwareGl && !renderer.xr.isPresenting && now - lastSoftwareRender < 65) {
        return;
      }
      lastSoftwareRender = now;
      fpsFrames += 1;
      if (now - fpsWindowStart >= 1000) {
        const computedFps = Math.round((fpsFrames * 1000) / (now - fpsWindowStart));
        fpsRef.current = computedFps;
        fpsFrames = 0;
        fpsWindowStart = now;
        const current = engine.getLodTelemetry();
        if (current.splatCount > 0) {
          onTelemetryRef.current?.({
            splatCount: current.splatCount,
            tier: current.tier,
            renderScale: current.lodRenderScale,
            fps: computedFps,
          });
        }
      }
      for (const mesh of tagMeshes) {
        if (mesh.children[0]) {
          mesh.children[0].quaternion.copy(camera.quaternion);
        }
      }
      engine.tick(camera, renderer.xr.isPresenting);
      renderer.render(scene, camera);
      // Attribute packed Gaussian Splat GPU buffers (~48 bytes/splat) when SparkJS manages buffers internally
      const extraSplatBytes = engine.splatCount > 0 ? engine.splatCount * 48 : 0;
      perfSampler.recordFrame(now, renderer, scene, { extraGeometryBytes: extraSplatBytes });
    });

    return () => {
      disposing = true;
      perfSampler.reset();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      unbindContext();
      locomotion.dispose();
      locomotionRef.current = null;
      engine.dispose();
      engineRef.current = null;
      disposeThreeScene({
        scene,
        renderer,
        container,
        forceContextRelease: true,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [splatUrl, resolvedColliderUrl, scale, title, mattertags]);

  // Apply live LoD tuning changes from AdaptiveDockControls
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || typeof lodScale !== 'number') return;
    const tier = mapScaleToLodTier(lodScale);
    engine.applyTuning({
      splatScale: lodScale,
      scale: lodScale,
      lodTier: tier,
    });
    const current = engine.getLodTelemetry();
    setLodTelemetry(current);
    onTelemetryRef.current?.({
      splatCount: current.splatCount,
      tier,
      renderScale: lodScale,
      fps: fpsRef.current,
    });
  }, [lodScale]);

  // Trigger live Dyno Fly-In animation from AdaptiveDockControls
  useEffect(() => {
    if (!flyInNonce || !engineRef.current) return;
    engineRef.current.triggerFlyIn(1200);
  }, [flyInNonce]);

  const handleModeSwitch = (nextMode: LocomotionMode) => {
    setMode(nextMode);
    locomotionRef.current?.setMode(nextMode);
  };

  return (
    <div className="relative w-full h-full bg-[#090d16] overflow-hidden select-none">
      <div ref={containerRef} className="w-full h-full" />

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090d16]/85 backdrop-blur-md text-white space-y-3">
          <Loader2 className="w-8 h-8 text-[#63D7E8] animate-spin" />
          <div className="text-xs font-mono tracking-wider uppercase text-[#63D7E8]">
            Streaming SparkJS 2.0 Splats · {progress}%
          </div>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d16]/90 text-xs font-mono text-amber-300">
          WebGL context interrupted — awaiting GPU restoration...
        </div>
      )}

      {webglUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090d16]/95 px-6 text-center text-xs font-mono text-amber-300">
          Hardware-accelerated WebGL2 is unavailable in this browser — enable GPU acceleration to render SparkJS 2.0 Splats.
        </div>
      )}

      {error && !loading && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-rose-950/90 border border-rose-700/60 text-xs font-mono text-rose-200">
          {error}
        </div>
      )}

      {!hideInternalDock && (
        <div className="absolute top-4 left-4 z-10 max-w-xs rounded-2xl bg-[#090d16]/80 backdrop-blur-md border border-white/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-[#63D7E8]">
            <Box className="w-3.5 h-3.5" />
            <span>VizSplat · Spatial 3D</span>
          </div>
          <h1 className="text-sm font-bold text-white truncate">{title}</h1>
          {presenter?.name && (
            <p className="text-[11px] font-mono text-[#A1A1AA]">
              {presenter.name}
              {presenter.title ? ` · ${presenter.title}` : ''}
            </p>
          )}
          <div className="flex items-center gap-2 pt-1 text-[10px] font-mono text-[#71717A]">
            <span>{splatCount.toLocaleString('en-US')} splats</span>
            {lodTelemetry && (
              <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#63D7E8]">
                LoD: {lodTelemetry.tier}
              </span>
            )}
          </div>
        </div>
      )}

      {activeTag && (
        <div className="absolute top-20 right-4 z-20 w-72 rounded-2xl bg-[#090d16]/90 backdrop-blur-md border border-[#63D7E8]/40 p-4 space-y-2 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#63D7E8]">
              <MapPin className="w-3.5 h-3.5" />
              <span>{activeTag.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className="p-1 rounded-md text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#E5E2E3] leading-relaxed">{activeTag.description}</p>
        </div>
      )}

      {!hideInternalDock && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#090d16]/85 backdrop-blur-md border border-white/15 shadow-2xl">
          <button
            type="button"
            onClick={() => handleModeSwitch('orbit')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'orbit'
                ? 'bg-[#63D7E8] text-[#090d16] font-bold'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Orbit</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('walk')}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'walk'
                ? 'bg-[#63D7E8] text-[#090d16] font-bold'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>Walk (1.6m)</span>
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.triggerFlyIn(1200)}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-mono text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>Fly-In</span>
          </button>
          {xrSupported && (
            <button
              type="button"
              onClick={() =>
                xrPresenting
                  ? void locomotionRef.current?.exitXR()
                  : void locomotionRef.current?.enterXR()
              }
              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-mono font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Headset className="w-3.5 h-3.5" />
              <span>{xrPresenting ? 'Exit VR' : 'Enter VR'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
