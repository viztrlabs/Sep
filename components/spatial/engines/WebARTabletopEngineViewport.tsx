'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface WebARTabletopEngineViewportProps {
  glbUrl?: string;
  usdzUrl?: string;
  scalePreset: '1:1' | '1:50' | '1:100';
}

const SCALE_FACTOR: Record<'1:1' | '1:50' | '1:100', number> = {
  '1:1': 1.35,
  '1:50': 0.95,
  '1:100': 0.65,
};

/**
 * AR Engine Viewport: Tabletop scale projection preview with ground reference grid & GLB/USDZ support.
 */
export default function WebARTabletopEngineViewport({
  glbUrl,
  scalePreset,
}: WebARTabletopEngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const width = container.clientWidth || window.innerWidth;
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#080b12');

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 150);
    camera.position.set(0, 4.2, 6.8);
    camera.lookAt(0, 0.8, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight('#ffffff', '#1e293b', 1.1));
    const keyLight = new THREE.DirectionalLight('#63d7e8', 1.6);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    // Tabletop AR Reference Grid & Pedestal Ring
    const grid = new THREE.GridHelper(12, 24, '#63d7e8', '#1e293b');
    scene.add(grid);

    const ringGeo = new THREE.RingGeometry(2.55, 2.65, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#26d0ce',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;
    scene.add(ring);

    const modelGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.35,
      metalness: 0.15,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#63d7e8',
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 2.0), bodyMat);
    tower.position.y = 0.75;
    modelGroup.add(tower);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.4), glassMat);
    canopy.position.set(0.2, 1.65, 0);
    modelGroup.add(canopy);

    modelGroup.scale.setScalar(SCALE_FACTOR[scalePreset]);
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    if (glbUrl && glbUrl.startsWith('http')) {
      import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
        if (disposed) return;
        new GLTFLoader().load(
          glbUrl,
          (gltf) => {
            if (disposed) return;
            modelGroup.clear();
            modelGroup.add(gltf.scene);
          },
          undefined,
          () => {
            // Keep procedural tabletop model fallback
          }
        );
      });
    }

    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      modelGroup.rotation.y += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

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
      if (!dragging) {
        modelGroup.rotation.y += 0.003;
      }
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
      modelGroupRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glbUrl]);

  useEffect(() => {
    if (modelGroupRef.current) {
      modelGroupRef.current.scale.setScalar(SCALE_FACTOR[scalePreset]);
    }
  }, [scalePreset]);

  return <div ref={containerRef} className="w-full h-full" />;
}
