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
} from '@/lib/xr/webgl-lifecycle';
import { WebGLPerfSampler } from '@/lib/xr/webgl-perf-monitor';
import type { WebGLPerfSnapshot } from '@/lib/xr/universal-state';

interface WebXROrbitEngineViewportProps {
  glbUrl?: string;
  sunAngle: number;
  resetNonce?: number;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(7.5, 4.8, 8.5);
const DEFAULT_TARGET = new THREE.Vector3(0, 1.4, 0);

/**
 * WEBXR Engine Viewport: Three.js PBR Orbit + RoomEnvironment IBL + ACESFilmicToneMapping + Solar Azimuth.
 */
export default function WebXROrbitEngineViewport({
  glbUrl,
  sunAngle,
  resetNonce = 0,
  onPerfSample,
}: WebXROrbitEngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;
  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposing = false;
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07090e');
    scene.fog = new THREE.FogExp2('#07090e', 0.032);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 200);
    camera.position.copy(DEFAULT_CAMERA_POS);
    cameraRef.current = camera;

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
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minDistance = 3.5;
    controls.maxDistance = 26;
    controls.update();
    controlsRef.current = controls;

    // Key, Fill & Rim Architectural Lighting
    const hemi = new THREE.HemisphereLight('#dbfcff', '#18181b', 0.65);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff3d6', 2.2);
    sun.castShadow = !softwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0004;
    const radInit = (sunAngle * Math.PI) / 180;
    sun.position.set(
      Math.cos(radInit) * 14,
      Math.max(2.5, Math.sin(radInit) * 14),
      Math.sin(radInit) * 9 + 4
    );
    scene.add(sun);
    sunLightRef.current = sun;

    const rimLight = new THREE.DirectionalLight('#63d7e8', 0.6);
    rimLight.position.set(-10, 6, -12);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(28, 28, '#26d0ce', '#1f2937');
    scene.add(grid);

    const pavilionGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d6d3d1',
      roughness: 0.45,
      metalness: 0.06,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.28,
      metalness: 0.86,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#63d7e8',
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.05,
      reflectivity: 0.9,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 4.8), stoneMat);
    plinth.position.y = 0.175;
    plinth.receiveShadow = true;
    pavilionGroup.add(plinth);

    const upperSlab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 5.0), darkMetalMat);
    upperSlab.position.set(0.35, 2.95, 0);
    upperSlab.castShadow = true;
    pavilionGroup.add(upperSlab);

    const core = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.55, 2.3), stoneMat);
    core.position.set(-1.15, 1.6, -0.35);
    core.castShadow = true;
    core.receiveShadow = true;
    pavilionGroup.add(core);

    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.45, 2.9), glassMat);
    glassWall.position.set(1.25, 1.55, 0.2);
    pavilionGroup.add(glassWall);

    scene.add(pavilionGroup);

    const modelLoader = new MultiFormatSpatialModelLoader(renderer);
    if (isValidSpatialAssetUrl(glbUrl)) {
      setLoadingProgress(5);
      modelLoader
        .load(glbUrl, (pct) => {
          if (!disposing) setLoadingProgress(pct);
        })
        .then((res) => {
          if (disposing) return;
          if (res.ok && res.root) {
            pavilionGroup.visible = false;
            scene.add(res.root);
          }
          setLoadingProgress(null);
        })
        .catch(() => {
          if (!disposing) setLoadingProgress(null);
        });
    }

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

    let rafId = 0;
    let lastRenderTime = 0;
    const animate = (now: number) => {
      if (disposing) return;
      rafId = requestAnimationFrame(animate);
      if (softwareGl && now - lastRenderTime < 65) return;
      lastRenderTime = now;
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
      unbindContext();
      modelLoader.dispose();
      sunLightRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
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
    const sun = sunLightRef.current;
    if (!sun) return;
    const rad = (sunAngle * Math.PI) / 180;
    sun.position.set(
      Math.cos(rad) * 14,
      Math.max(2.5, Math.sin(rad) * 14),
      Math.sin(rad) * 9 + 4
    );
  }, [sunAngle]);

  useEffect(() => {
    if (!resetNonce || !cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(DEFAULT_CAMERA_POS);
    controlsRef.current.target.copy(DEFAULT_TARGET);
    controlsRef.current.update();
  }, [resetNonce]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      {loadingProgress !== null && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg bg-black/75 border border-white/15 text-[11px] font-mono text-cyan-300">
          Loading Spatial Model · {loadingProgress}%
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07090e]/90 text-xs font-mono text-amber-300">
          WebGL context interrupted — awaiting GPU restoration...
        </div>
      )}
      {webglUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07090e]/95 px-6 text-center text-xs font-mono text-amber-300">
          WebGL acceleration is unavailable in this browser — enable GPU hardware acceleration to inspect the 3D scene.
        </div>
      )}
    </div>
  );
}
