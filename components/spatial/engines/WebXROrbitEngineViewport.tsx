'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface WebXROrbitEngineViewportProps {
  glbUrl?: string;
  sunAngle: number;
}

/**
 * WEBXR Engine Viewport: Three.js PBR Orbit + ACESFilmicToneMapping + live DirectionalLight solar angle.
 */
export default function WebXROrbitEngineViewport({
  glbUrl,
  sunAngle,
}: WebXROrbitEngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const width = container.clientWidth || window.innerWidth;
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07090e');
    scene.fog = new THREE.FogExp2('#07090e', 0.035);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 200);
    camera.position.set(7.5, 4.8, 8.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#dbfcff', '#18181b', 0.75);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff3d6', 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);
    sunLightRef.current = sun;

    // Ground & Architectural Pavilion Massing
    const grid = new THREE.GridHelper(24, 24, '#26d0ce', '#1f2937');
    scene.add(grid);

    const pavilionGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#d6d3d1',
      roughness: 0.45,
      metalness: 0.08,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.3,
      metalness: 0.85,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#63d7e8',
      transparent: true,
      opacity: 0.32,
      roughness: 0.08,
      metalness: 0.1,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 4.6), stoneMat);
    plinth.position.y = 0.175;
    plinth.receiveShadow = true;
    pavilionGroup.add(plinth);

    const upperSlab = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 4.8), darkMetalMat);
    upperSlab.position.set(0.3, 2.9, 0);
    upperSlab.castShadow = true;
    pavilionGroup.add(upperSlab);

    const core = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 2.2), stoneMat);
    core.position.set(-1.1, 1.55, -0.3);
    core.castShadow = true;
    core.receiveShadow = true;
    pavilionGroup.add(core);

    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.4, 2.8), glassMat);
    glassWall.position.set(1.2, 1.5, 0.2);
    pavilionGroup.add(glassWall);

    scene.add(pavilionGroup);

    if (glbUrl && glbUrl.startsWith('http')) {
      import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
        if (disposed) return;
        new GLTFLoader().load(
          glbUrl,
          (gltf) => {
            if (disposed) return;
            pavilionGroup.visible = false;
            scene.add(gltf.scene);
          },
          undefined,
          () => {
            // Keep procedural architectural pavilion fallback
          }
        );
      });
    }

    // Orbit controls via pointer drag + wheel
    let yaw = 0.68;
    let pitch = 0.38;
    let radius = 10.5;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const target = new THREE.Vector3(0, 1.4, 0);

    const updateCam = () => {
      camera.position.set(
        target.x + Math.sin(yaw) * Math.cos(pitch) * radius,
        target.y + Math.sin(pitch) * radius,
        target.z + Math.cos(yaw) * Math.cos(pitch) * radius
      );
      camera.lookAt(target);
    };
    updateCam();

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = Math.max(0.08, Math.min(1.25, pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
      updateCam();
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(4, Math.min(22, radius + e.deltaY * 0.008));
      updateCam();
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      sunLightRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [glbUrl]);

  useEffect(() => {
    const sun = sunLightRef.current;
    if (!sun) return;
    const rad = (sunAngle * Math.PI) / 180;
    sun.position.set(Math.cos(rad) * 12, 8 + Math.sin(rad) * 4, Math.sin(rad) * 12);
  }, [sunAngle]);

  return <div ref={containerRef} className="w-full h-full" />;
}
