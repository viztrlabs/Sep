'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, CameraOff, SwitchCamera } from 'lucide-react';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
import { startCameraPassthroughStream, stopMediaStream } from '@/lib/xr/capabilities';
import {
  bindWebGLContextEvents,
  disposeThreeScene,
  isSoftwareWebGL,
  isValidSpatialAssetUrl,
  prefersReducedMotion,
} from '@/lib/xr/webgl-lifecycle';
import { WebGLPerfSampler } from '@/lib/xr/webgl-perf-monitor';
import type { ArScalePreset, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

interface WebARTabletopEngineViewportProps {
  glbUrl?: string;
  usdzUrl?: string;
  scalePreset: ArScalePreset;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

const SCALE_FACTOR: Record<ArScalePreset, number> = {
  '1:1': 1.35,
  '1:50': 0.95,
  '1:100': 0.65,
};

/**
 * AR Engine Viewport: Calibrated tabletop AR scale pedestal + RoomEnvironment PBR + USDZ/GLB preview.
 */
export default function WebARTabletopEngineViewport({
  glbUrl,
  usdzUrl,
  scalePreset,
  onPerfSample,
}: WebARTabletopEngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const pedestalRingRef = useRef<THREE.Mesh | null>(null);
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    cameraStreamRef.current = cameraStream;
    const videoEl = videoRef.current;
    if (videoEl) {
      if (cameraStream) {
        videoEl.srcObject = cameraStream;
        videoEl.play().catch(() => {});
      } else {
        videoEl.srcObject = null;
      }
    }
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (scene && renderer) {
      if (cameraStream) {
        scene.background = null;
        scene.fog = null;
        renderer.setClearColor(0x000000, 0);
        if (gridRef.current) gridRef.current.visible = false;
      } else {
        scene.background = new THREE.Color('#080b12');
        scene.fog = new THREE.FogExp2('#080b12', 0.035);
        renderer.setClearColor(0x080b12, 1);
        if (gridRef.current) gridRef.current.visible = true;
      }
    }
  }, [cameraStream]);

  useEffect(() => {
    return () => {
      stopMediaStream(cameraStreamRef.current);
      cameraStreamRef.current = null;
    };
  }, []);

  const handleToggleCamera = async () => {
    setCameraError(null);
    if (cameraStream) {
      stopMediaStream(cameraStream);
      setCameraStream(null);
      return;
    }
    setCameraLoading(true);
    const res = await startCameraPassthroughStream(cameraFacing);
    setCameraLoading(false);
    if (res.stream) {
      setCameraStream(res.stream);
    } else {
      setCameraError(res.error || 'Unable to start the live camera feed.');
    }
  };

  const handleFlipCamera = async () => {
    const next = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(next);
    if (!cameraStream) return;
    stopMediaStream(cameraStream);
    setCameraStream(null);
    setCameraLoading(true);
    const res = await startCameraPassthroughStream(next);
    setCameraLoading(false);
    if (res.stream) {
      setCameraStream(res.stream);
    } else {
      setCameraError(res.error || 'Unable to switch camera.');
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposing = false;
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const hasCam = Boolean(cameraStreamRef.current);
    scene.background = hasCam ? null : new THREE.Color('#080b12');
    scene.fog = hasCam ? null : new THREE.FogExp2('#080b12', 0.035);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 150);
    camera.position.set(0, 4.3, 6.9);
    camera.lookAt(0, 0.85, 0);

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    rendererRef.current = renderer;
    renderer.setClearColor(hasCam ? 0x000000 : 0x080b12, hasCam ? 0 : 1);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.background = 'transparent';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const pmremTarget = pmremGenerator.fromScene(envScene, 0.04);
    envScene.dispose();
    scene.environment = pmremTarget.texture;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.8, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 2.6;
    controls.maxDistance = 16;
    controls.update();

    scene.add(new THREE.HemisphereLight('#ffffff', '#1e293b', 0.85));
    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.8);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#63d7e8', 0.9);
    rimLight.position.set(-6, 5, -5);
    scene.add(rimLight);

    // Tabletop AR Reference Grid & Pedestal Calibration Ring
    const grid = new THREE.GridHelper(12, 24, '#63d7e8', '#1e293b');
    grid.visible = !hasCam;
    scene.add(grid);
    gridRef.current = grid;

    const ringGeo = new THREE.RingGeometry(2.55, 2.68, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#26d0ce',
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;
    scene.add(ring);
    pedestalRingRef.current = ring;

    const modelGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.35,
      metalness: 0.14,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#63d7e8',
      transparent: true,
      opacity: 0.44,
      roughness: 0.1,
      metalness: 0.05,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.0), bodyMat);
    tower.position.y = 0.75;
    modelGroup.add(tower);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.4), glassMat);
    canopy.position.set(0.2, 1.65, 0);
    modelGroup.add(canopy);

    modelGroup.scale.setScalar(SCALE_FACTOR[scalePreset]);
    ring.scale.setScalar(SCALE_FACTOR[scalePreset]);
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const modelLoader = new MultiFormatSpatialModelLoader(renderer);
    if (isValidSpatialAssetUrl(glbUrl)) {
      modelLoader
        .load(glbUrl)
        .then((res) => {
          if (disposing || !res.ok || !res.root) return;
          modelGroup.clear();
          modelGroup.add(res.root);
        })
        .catch(() => {
          // Keep procedural tabletop massing fallback
        });
    }

    let isUserInteracting = false;
    const onControlStart = () => {
      isUserInteracting = true;
    };
    const onControlEnd = () => {
      isUserInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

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

    const perfSampler = new WebGLPerfSampler(softwareGl, (snap) => {
      if (!disposing) onPerfRef.current?.(snap);
    });

    const reducedMotion = prefersReducedMotion();
    let rafId = 0;
    let lastRenderTime = 0;
    const animate = (now: number) => {
      if (disposing) return;
      rafId = requestAnimationFrame(animate);
      if (softwareGl && now - lastRenderTime < 65) return;
      lastRenderTime = now;
      if (!isUserInteracting && !reducedMotion) {
        modelGroup.rotation.y += 0.0025;
      }
      controls.update();
      renderer.render(scene, camera);
      perfSampler.recordFrame(now, renderer, scene, { pmremTarget });
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposing = true;
      cancelAnimationFrame(rafId);
      perfSampler.reset();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      unbindContext();
      modelLoader.dispose();
      sceneRef.current = null;
      rendererRef.current = null;
      gridRef.current = null;
      modelGroupRef.current = null;
      pedestalRingRef.current = null;
      disposeThreeScene({
        scene,
        renderer,
        container,
        controls,
        pmremGenerator,
        pmremTarget,
        forceContextRelease: true,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glbUrl]);

  useEffect(() => {
    const s = SCALE_FACTOR[scalePreset];
    if (modelGroupRef.current) {
      modelGroupRef.current.scale.setScalar(s);
    }
    if (pedestalRingRef.current) {
      pedestalRingRef.current.scale.setScalar(s);
    }
  }, [scalePreset]);

  return (
    <div className="relative w-full h-full bg-[#080b12] overflow-hidden">
      {cameraStream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover z-0 ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
        />
      )}
      <div ref={containerRef} className="relative z-10 w-full h-full" />

      <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-2">
        <div className="hidden md:block px-3 py-1.5 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-mono text-cyan-200 pointer-events-none whitespace-nowrap">
          Tabletop AR {cameraStream ? 'Live Camera' : 'Pedestal'} · {scalePreset}
          {usdzUrl ? ' · USDZ Ready' : ''}
        </div>
        <button
          type="button"
          onClick={handleToggleCamera}
          disabled={cameraLoading}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
            cameraStream
              ? 'bg-rose-500 hover:bg-rose-400 text-white'
              : 'bg-[#dbfcff] hover:bg-white text-[#131314]'
          }`}
        >
          {cameraStream ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{cameraLoading ? 'Opening Camera…' : cameraStream ? 'Stop Camera AR' : 'Live Camera AR'}</span>
        </button>
        {cameraStream && (
          <button
            type="button"
            onClick={handleFlipCamera}
            title="Switch front/rear camera"
            className="p-1.5 rounded-lg bg-black/70 border border-white/20 text-[#dbfcff] hover:bg-black/90 cursor-pointer"
          >
            <SwitchCamera className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {cameraError && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 z-20 max-w-md px-3.5 py-2 rounded-lg bg-rose-950/90 border border-rose-500/40 text-[11px] font-mono text-rose-200 text-center">
          {cameraError}
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080b12]/90 text-xs font-mono text-amber-300">
          WebGL context interrupted — awaiting GPU restoration...
        </div>
      )}
      {webglUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080b12]/95 px-6 text-center text-xs font-mono text-amber-300">
          WebGL is unavailable on this device — use the Mobile QR action below to launch iOS QuickLook or Android SceneViewer.
        </div>
      )}
    </div>
  );
}
