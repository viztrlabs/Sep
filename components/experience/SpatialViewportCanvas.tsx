'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import type { XRServiceSlug } from '@/lib/xr/service-viewers';

export interface SpatialViewportProps {
  serviceSlug: XRServiceSlug;
  heroImage: string;
  lightingPreset?: 'golden-hour' | 'studio' | 'dusk';
  exposure?: number;
  autoRotate?: boolean;
  renderStyle?: 'pbr' | 'clay' | 'wireframe';
  showGrid?: boolean;
  panoramaUrl?: string;
  panoramaLabel?: string;
  className?: string;
}

export default function SpatialViewportCanvas({
  serviceSlug,
  heroImage,
  lightingPreset = 'golden-hour',
  exposure = 1.05,
  autoRotate = true,
  renderStyle = 'pbr',
  showGrid = true,
  panoramaUrl,
  panoramaLabel,
  className = 'w-full h-full',
}: SpatialViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [panoOffset, setPanoOffset] = useState({ x: 50, y: 50 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Interactive 360° panoramic viewport for Virtual Tour
  useEffect(() => {
    if (serviceSlug !== 'virtual-tour' || !autoRotate || reducedMotion) return;
    let frame = 0;
    const tick = () => {
      if (!dragRef.current.active) {
        setPanoOffset((prev) => ({
          x: (prev.x + 0.04) % 100,
          y: prev.y,
        }));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [serviceSlug, autoRotate, reducedMotion]);

  // Three.js procedural spatial viewport for WebXR, WebAR, VR, and VizSplat
  useEffect(() => {
    if (serviceSlug === 'virtual-tour') return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      setWebglFailed(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    const bgHex =
      lightingPreset === 'studio' ? 0x161a1e : lightingPreset === 'dusk' ? 0x0b0f14 : 0x101418;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.032);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);
    camera.position.set(7.5, 4.4, 8.8);
    camera.lookAt(0, 1.4, 0);

    // Three-point studio lighting calibrated to preset
    const ambient = new THREE.AmbientLight(
      lightingPreset === 'dusk' ? 0x6ea8c9 : 0xe9eef4,
      lightingPreset === 'studio' ? 0.75 : 0.45
    );
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(
      lightingPreset === 'golden-hour' ? 0xffdfb0 : lightingPreset === 'dusk' ? 0x7dd3fc : 0xffffff,
      lightingPreset === 'studio' ? 1.8 : 2.1
    );
    keyLight.position.set(9, 13, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x63d7e8, 0.85);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // Subtle ground plane & optional grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({
        color: lightingPreset === 'studio' ? 0x1c2127 : 0x12161b,
        roughness: 0.88,
        metalness: 0.08,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    if (showGrid || serviceSlug === 'webar') {
      const grid = new THREE.GridHelper(24, 24, 0x2f4854, 0x1c242b);
      grid.position.y = 0.005;
      scene.add(grid);
    }

    const root = new THREE.Group();
    scene.add(root);

    const isWire = renderStyle === 'wireframe';
    const isClay = renderStyle === 'clay';

    if (serviceSlug === 'vizsplat') {
      // Procedural 3D Gaussian-inspired radiance point cloud architectural courtyard
      const count = 14000;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color(0x63d7e8),
        new THREE.Color(0xd8cbb8),
        new THREE.Color(0x94a3b8),
        new THREE.Color(0xe6b87d),
      ];
      for (let i = 0; i < count; i++) {
        const band = i % 5;
        let x = 0;
        let y = 0;
        let z = 0;
        if (band === 0) {
          // Cantilever roof slab
          x = (Math.random() - 0.5) * 6.8;
          y = 3.0 + (Math.random() - 0.5) * 0.35;
          z = (Math.random() - 0.5) * 4.4;
        } else if (band === 1) {
          // Lower podium
          x = (Math.random() - 0.5) * 7.6;
          y = 0.25 + Math.random() * 0.35;
          z = (Math.random() - 0.5) * 5.2;
        } else if (band === 2) {
          // Glass core volume
          const angle = Math.random() * Math.PI * 2;
          const r = 1.6 + Math.random() * 0.9;
          x = Math.cos(angle) * r;
          y = 0.5 + Math.random() * 2.5;
          z = Math.sin(angle) * r * 0.7;
        } else if (band === 3) {
          // Vertical timber fins
          const fin = (i % 9) - 4;
          x = fin * 0.65 + (Math.random() - 0.5) * 0.08;
          y = 0.5 + Math.random() * 2.5;
          z = -1.6 + (Math.random() - 0.5) * 0.25;
        } else {
          // Courtyard reflection basin
          x = (Math.random() - 0.5) * 5.2;
          y = 0.06 + Math.random() * 0.06;
          z = 1.9 + (Math.random() - 0.5) * 1.4;
        }
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        const c = palette[band % palette.length];
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.065,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        sizeAttenuation: true,
      });
      const cloud = new THREE.Points(geo, mat);
      root.add(cloud);
    } else {
      // Architectural Modernist Pavilion (PBR / Clay / Wireframe)
      const stoneMat = new THREE.MeshStandardMaterial({
        color: isClay ? 0xcfd4da : 0xd6cfc2,
        roughness: isClay ? 0.92 : 0.72,
        metalness: 0.05,
        wireframe: isWire,
      });
      const darkBronzeMat = new THREE.MeshStandardMaterial({
        color: isClay ? 0x8f969e : 0x262b30,
        roughness: 0.35,
        metalness: isClay ? 0.1 : 0.75,
        wireframe: isWire,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: isClay ? 0xb8c2cc : 0x88d4e8,
        roughness: 0.08,
        metalness: 0.1,
        transmission: isWire || isClay ? 0 : 0.55,
        transparent: true,
        opacity: isWire ? 0.5 : 0.65,
        wireframe: isWire,
      });
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0b7a8c,
        roughness: 0.12,
        metalness: 0.65,
        wireframe: isWire,
      });

      // Plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 5.0), stoneMat);
      plinth.position.set(0, 0.175, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      root.add(plinth);

      // Reflecting pool
      const pool = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.8), waterMat);
      pool.position.set(1.5, 0.36, 1.25);
      root.add(pool);

      // Core monolithic wall
      const coreWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 1.8), stoneMat);
      coreWall.position.set(-0.8, 1.6, -0.9);
      coreWall.castShadow = true;
      coreWall.receiveShadow = true;
      root.add(coreWall);

      // Glazed living pavilion
      const glassBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 2.4), glassMat);
      glassBox.position.set(1.1, 1.52, -0.3);
      root.add(glassBox);

      // Cantilevered upper roof slab
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.28, 4.6), stoneMat);
      roof.position.set(0.3, 2.92, -0.25);
      roof.castShadow = true;
      roof.receiveShadow = true;
      root.add(roof);

      // Vertical architectural mullions
      for (let i = -3; i <= 3; i++) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 0.12), darkBronzeMat);
        mullion.position.set(i * 0.95, 1.55, 1.45);
        mullion.castShadow = true;
        root.add(mullion);
      }

      // AR placement ring or VR teleport beacon
      if (serviceSlug === 'webar' || serviceSlug === 'virtual-reality') {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(4.5, 4.68, 64),
          new THREE.MeshBasicMaterial({ color: 0x63d7e8, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.02;
        root.add(ring);
      }
    }

    // Simple pointer orbit interaction
    let azimuth = 0.72;
    let elevation = 0.42;
    let radius = 11.4;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      azimuth -= dx * 0.0075;
      elevation = Math.max(0.14, Math.min(1.2, elevation + dy * 0.0055));
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(6.2, Math.min(20, radius + e.deltaY * 0.01));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      if (autoRotate && !isDragging && !reducedMotion) {
        azimuth += 0.0028;
      }
      camera.position.x = Math.sin(azimuth) * Math.cos(elevation) * radius;
      camera.position.y = Math.max(0.8, Math.sin(elevation) * radius + 0.8);
      camera.position.z = Math.cos(azimuth) * Math.cos(elevation) * radius;
      camera.lookAt(0, 1.35, 0);
      renderer?.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      renderer?.dispose();
    };
  }, [serviceSlug, lightingPreset, exposure, autoRotate, renderStyle, showGrid, reducedMotion]);

  if (serviceSlug === 'virtual-tour') {
    const activeSrc = panoramaUrl || heroImage || '/images/viztr/service-virtual-tour.jpg';
    return (
      <div
        className={`relative overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#101316] ${className}`}
        onPointerDown={(e) => {
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          setPanoOffset((prev) => ({
            x: (prev.x - dx * 0.12 + 100) % 100,
            y: Math.max(15, Math.min(85, prev.y - dy * 0.12)),
          }));
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      >
        <Image
          src={activeSrc}
          alt={panoramaLabel || '360° Architectural Virtual Tour'}
          fill
          priority
          referrerPolicy="no-referrer"
          className="object-cover scale-125 transition-transform duration-75"
          style={{ objectPosition: `${panoOffset.x}% ${panoOffset.y}%` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/35 pointer-events-none" />
      </div>
    );
  }

  if (webglFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#101316] ${className}`}>
        <Image
          src={heroImage || '/images/viztr/service-webxr.jpg'}
          alt="Spatial architectural preview fallback"
          fill
          referrerPolicy="no-referrer"
          className="object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/40 flex items-end p-6">
          <div className="text-xs font-mono text-white/85">
            WebGL hardware acceleration unavailable on this device. Displaying high-resolution architectural fallback.
          </div>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className={`relative cursor-grab active:cursor-grabbing ${className}`} />;
}
