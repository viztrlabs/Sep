'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useSharedExperience } from './SharedExperienceContext';

interface PlayCanvasPublicProps {
  scene: { entities?: Record<string, unknown>; settings?: Record<string, unknown> };
  camera: { position: [number, number, number]; target: [number, number, number]; fov: number };
}

/**
 * Legacy 'playcanvas' public viewer consolidated onto Three.js so existing
 * experiences render locally without external PlayCanvas CDN scripts.
 */
export function PlayCanvasPublicViewer({ scene, camera }: PlayCanvasPublicProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { setOrientation } = useSharedExperience();
  const prevYawRef = useRef<number>(0);
  const prevPitchRef = useRef<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    try {
      const width = Math.max(container.clientWidth || 800, 1);
      const height = Math.max(container.clientHeight || 600, 1);

      const threeScene = new THREE.Scene();
      threeScene.background = new THREE.Color('#0d0d0f');

      const cam = new THREE.PerspectiveCamera(camera.fov || 60, width / height, 0.1, 1000);
      cam.position.set(camera.position[0] ?? 0, camera.position[1] ?? 1.6, camera.position[2] ?? 5);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      controls = new OrbitControls(cam, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.target.set(camera.target[0] ?? 0, camera.target[1] ?? 0, camera.target[2] ?? 0);
      controls.update();

      const ambient = new THREE.AmbientLight(0xffffff, 0.7);
      threeScene.add(ambient);

      const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
      dirLight.position.set(8, 12, 8);
      threeScene.add(dirLight);

      const grid = new THREE.GridHelper(24, 24, 0x353436, 0x1f1f22);
      threeScene.add(grid);

      if (scene.entities) {
        Object.values(scene.entities).forEach((entityData: any) => {
          if (!entityData || entityData.type === 'camera') return;
          let obj: THREE.Object3D | null = null;
          if (entityData.type === 'mesh') {
            const geo = new THREE.BoxGeometry(1, 1, 1);
            const mat = new THREE.MeshStandardMaterial({
              color: 0x3ecf8e,
              roughness: 0.45,
              metalness: 0.1,
            });
            geometries.push(geo);
            materials.push(mat);
            obj = new THREE.Mesh(geo, mat);
          } else if (entityData.type === 'light') {
            obj = new THREE.DirectionalLight(0xffffff, 1);
          } else {
            obj = new THREE.Group();
          }

          obj.name = entityData.name || 'Entity';
          if (entityData.position) {
            obj.position.set(
              entityData.position.x || 0,
              entityData.position.y || 0,
              entityData.position.z || 0,
            );
          }
          if (entityData.rotation) {
            obj.rotation.set(
              THREE.MathUtils.degToRad(entityData.rotation.x || 0),
              THREE.MathUtils.degToRad(entityData.rotation.y || 0),
              THREE.MathUtils.degToRad(entityData.rotation.z || 0),
            );
          }
          if (entityData.scale) {
            obj.scale.set(
              entityData.scale.x || 1,
              entityData.scale.y || 1,
              entityData.scale.z || 1,
            );
          }
          obj.visible = entityData.visible !== false;
          threeScene.add(obj);
        });
      }

      const euler = new THREE.Euler(0, 0, 0, 'YXZ');

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        controls?.update();

        euler.setFromQuaternion(cam.quaternion, 'YXZ');
        const yaw = euler.y;
        const pitch = euler.x;
        if (Math.abs(yaw - prevYawRef.current) > 0.001 || Math.abs(pitch - prevPitchRef.current) > 0.001) {
          setOrientation(yaw, pitch);
          prevYawRef.current = yaw;
          prevPitchRef.current = pitch;
        }

        renderer?.render(threeScene, cam);
      };

      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(Math.floor(entry.contentRect.width), 1);
          const h = Math.max(Math.floor(entry.contentRect.height), 1);
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          renderer?.setSize(w, h);
        }
      });
      resizeObserver.observe(container);

      setLoading(false);
      animate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize 3D viewport');
      setLoading(false);
    }

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      controls?.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className="absolute inset-0 bg-[#131314] flex items-center justify-center">
        <div className="text-sm text-red-400 font-mono">{error}</div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#131314]">
      <div ref={containerRef} className="absolute inset-0" role="region" aria-label="3D Experience" />
      {loading && (
        <div className="absolute inset-0 bg-[#131314] flex items-center justify-center z-10">
          <div className="text-xs font-mono text-[#dbfcff]">Loading 3D…</div>
        </div>
      )}
    </div>
  );
}
