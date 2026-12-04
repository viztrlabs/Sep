'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
import { WebXRLocomotionManager } from '@/lib/xr/webxr-locomotion';
import {
  bindWebGLContextEvents,
  disposeThreeScene,
  isSoftwareWebGL,
  isValidSpatialAssetUrl,
} from '@/lib/xr/webgl-lifecycle';
import { WebGLPerfSampler } from '@/lib/xr/webgl-perf-monitor';
import type { VrHeadsetStatus, WebGLPerfSnapshot } from '@/lib/xr/universal-state';

interface WebXRImmersiveVREngineViewportProps {
  glbUrl?: string;
  colliderMeshUrl?: string;
  collisionSnap?: boolean;
  triggerSessionNonce?: number;
  onStatusChange?: (status: VrHeadsetStatus) => void;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

/**
 * VR Engine Viewport: 1:1 Human-Scale WebXR 6DoF immersion with WebXRLocomotionManager & floor collision snap.
 */
export default function WebXRImmersiveVREngineViewport({
  glbUrl,
  colliderMeshUrl,
  collisionSnap = true,
  triggerSessionNonce = 0,
  onStatusChange,
  onPerfSample,
}: WebXRImmersiveVREngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const locomotionRef = useRef<WebXRLocomotionManager | null>(null);
  const floorMeshRef = useRef<THREE.Mesh | null>(null);
  const collisionColliderRef = useRef<THREE.Object3D | null>(null);
  const vrPresentingRef = useRef(false);
  const vrSupportedRef = useRef(false);
  const onStatusRef = useRef(onStatusChange);
  onStatusRef.current = onStatusChange;
  const onPerfRef = useRef(onPerfSample);
  onPerfRef.current = onPerfSample;

  const [contextLost, setContextLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposing = false;
    onStatusRef.current?.('checking');

    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07090e');
    scene.fog = new THREE.FogExp2('#07090e', 0.025);

    const camera = new THREE.PerspectiveCamera(72, width / height, 0.1, 200);
    camera.position.set(0, 1.6, 5.5);

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      onStatusRef.current?.('unsupported');
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.xr.enabled = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const pmremTarget = pmremGenerator.fromScene(envScene, 0.04);
    envScene.dispose();
    scene.environment = pmremTarget.texture;

    const vrButton = VRButton.createButton(renderer);
    vrButton.style.position = 'absolute';
    vrButton.style.top = '72px';
    vrButton.style.right = '24px';
    vrButton.style.bottom = 'auto';
    vrButton.style.left = 'auto';
    vrButton.style.transform = 'none';
    vrButton.style.zIndex = '25';
    container.appendChild(vrButton);

    scene.add(new THREE.HemisphereLight('#dbfcff', '#111827', 0.9));
    const keyLight = new THREE.DirectionalLight('#fff6e5', 1.6);
    keyLight.position.set(6, 10, 5);
    scene.add(keyLight);

    const grid = new THREE.GridHelper(32, 32, '#26d0ce', '#1f2937');
    grid.position.y = 0.005;
    scene.add(grid);

    // 1:1 Human-scale architectural gallery hall
    const floorMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.75 });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);
    floorMeshRef.current = floorMesh;

    const columnMat = new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      roughness: 0.35,
      metalness: 0.1,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: '#63d7e8',
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
    });

    for (const [x, z] of [
      [-3.5, -3.5],
      [3.5, -3.5],
      [-3.5, 3.5],
      [3.5, 3.5],
    ]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), columnMat);
      col.position.set(x, 1.6, z);
      scene.add(col);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 8.5), canopyMat);
    roof.position.set(0, 3.31, 0);
    scene.add(roof);

    const locomotion = new WebXRLocomotionManager({
      camera,
      renderer,
      scene,
      domElement: renderer.domElement,
      eyeHeightMeters: 1.6,
      onSessionChange: (presenting) => {
        if (disposing) return;
        vrPresentingRef.current = presenting;
        onStatusRef.current?.(
          presenting ? 'presenting' : vrSupportedRef.current ? 'ready' : 'unsupported'
        );
      },
    });
    locomotion.setMode(collisionSnap ? 'walk' : 'fly');
    locomotion.setCollisionMesh(floorMesh);
    locomotionRef.current = locomotion;
    collisionColliderRef.current = floorMesh;

    locomotion.isXRSupported().then((supported) => {
      if (disposing) return;
      vrSupportedRef.current = supported;
      if (!vrPresentingRef.current) {
        onStatusRef.current?.(supported ? 'ready' : 'unsupported');
      }
    });

    const modelLoader = new MultiFormatSpatialModelLoader(renderer);
    const targetMeshUrl = colliderMeshUrl || glbUrl;
    if (isValidSpatialAssetUrl(targetMeshUrl)) {
      modelLoader
        .load(targetMeshUrl)
        .then((res) => {
          if (disposing || !res.ok || !res.root) return;
          scene.add(res.root);
          collisionColliderRef.current = res.root;
          if (collisionSnap) {
            locomotion.setCollisionMesh(res.root);
          }
        })
        .catch(() => {
          // Keep procedural floor collider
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

    let lastTime = performance.now();
    let lastSoftwareRender = 0;
    renderer.setAnimationLoop((time) => {
      if (disposing) return;
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      locomotion.tick(delta);
      if (softwareGl && !renderer.xr.isPresenting && time - lastSoftwareRender < 65) {
        return;
      }
      lastSoftwareRender = time;
      renderer.render(scene, camera);
      perfSampler.recordFrame(time, renderer, scene, { pmremTarget });
    });

    return () => {
      disposing = true;
      perfSampler.reset();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      unbindContext();
      vrButton.remove();
      modelLoader.dispose();
      locomotion.dispose();
      locomotionRef.current = null;
      floorMeshRef.current = null;
      collisionColliderRef.current = null;
      disposeThreeScene({
        scene,
        renderer,
        container,
        pmremGenerator,
        pmremTarget,
        forceContextRelease: true,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glbUrl, colliderMeshUrl]);

  useEffect(() => {
    const loc = locomotionRef.current;
    if (!loc) return;
    loc.setMode(collisionSnap ? 'walk' : 'fly');
    loc.setCollisionMesh(collisionSnap ? collisionColliderRef.current || floorMeshRef.current : null);
  }, [collisionSnap]);

  useEffect(() => {
    if (!triggerSessionNonce || !locomotionRef.current) return;
    if (vrPresentingRef.current) {
      void locomotionRef.current.exitXR();
    } else {
      void locomotionRef.current.enterXR();
    }
  }, [triggerSessionNonce]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      <div className="hidden md:block absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-mono text-neutral-300 pointer-events-none whitespace-nowrap">
        WASD + Drag to Walk (1.6m eye height) · Floor Snap {collisionSnap ? 'Active' : 'Free-Fly'}
      </div>
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07090e]/90 text-xs font-mono text-amber-300">
          WebGL context interrupted — awaiting GPU restoration...
        </div>
      )}
      {webglUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#07090e]/95 px-6 text-center text-xs font-mono text-amber-300">
          WebGL / WebXR hardware acceleration is unavailable in this browser — open on a WebXR-capable headset or GPU-enabled browser.
        </div>
      )}
    </div>
  );
}
