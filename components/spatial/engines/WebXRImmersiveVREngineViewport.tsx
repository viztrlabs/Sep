'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { WebXRLocomotionSystem } from '@/lib/xr/webxr-locomotion';

interface WebXRImmersiveVREngineViewportProps {
  glbUrl?: string;
  colliderMeshUrl?: string;
}

/**
 * VR Engine Viewport: 1:1 Human-Scale WebXR 6DoF immersion with `WebXRLocomotionSystem` & `VRButton`.
 */
export default function WebXRImmersiveVREngineViewport({
  glbUrl,
  colliderMeshUrl,
}: WebXRImmersiveVREngineViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const width = container.clientWidth || window.innerWidth;
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07090e');

    const cameraRig = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 200);
    camera.position.set(0, 1.6, 5);
    cameraRig.add(camera);
    scene.add(cameraRig);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.xr.enabled = true;
    container.appendChild(renderer.domElement);

    const vrButton = VRButton.createButton(renderer);
    vrButton.style.position = 'absolute';
    vrButton.style.top = '72px';
    vrButton.style.right = '24px';
    vrButton.style.bottom = 'auto';
    vrButton.style.left = 'auto';
    vrButton.style.transform = 'none';
    vrButton.style.zIndex = '25';
    container.appendChild(vrButton);

    scene.add(new THREE.HemisphereLight('#dbfcff', '#111827', 1.0));
    const grid = new THREE.GridHelper(30, 30, '#26d0ce', '#1f2937');
    scene.add(grid);

    // Architectural room envelope at 1:1 scale
    const floorMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.8 });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);

    const columnMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.4 });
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

    const locomotion = new WebXRLocomotionSystem(camera, cameraRig, {
      eyeHeight: 1.6,
      stepClimbHeight: 0.35,
    });
    locomotion.setCollisionMesh(floorMesh);

    const targetMeshUrl = colliderMeshUrl || glbUrl;
    if (targetMeshUrl && targetMeshUrl.startsWith('http')) {
      import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
        if (disposed) return;
        new GLTFLoader().load(
          targetMeshUrl,
          (gltf) => {
            if (disposed) return;
            scene.add(gltf.scene);
            locomotion.setCollisionMesh(gltf.scene);
          },
          undefined,
          () => {
            // Keep procedural floor collider
          }
        );
      });
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let lastTime = performance.now();
    renderer.setAnimationLoop((time) => {
      if (disposed) return;
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      locomotion.update(delta, renderer.xr.getSession());
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      vrButton.remove();
      locomotion.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [glbUrl, colliderMeshUrl]);

  return <div ref={containerRef} className="w-full h-full relative" />;
}
