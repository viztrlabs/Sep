'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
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
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const pedestalRingRef = useRef<THREE.Mesh | null>(null);
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposing = false;
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080b12');
    scene.fog = new THREE.FogExp2('#080b12', 0.035);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 150);
    camera.position.set(0, 4.3, 6.9);
    camera.lookAt(0, 0.85, 0);

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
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
    scene.add(grid);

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
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      <div className="hidden md:block absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-mono text-cyan-200 pointer-events-none whitespace-nowrap">
        Tabletop AR Pedestal · {scalePreset} Calibration{usdzUrl ? ' · USDZ Ready' : ''}
      </div>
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
