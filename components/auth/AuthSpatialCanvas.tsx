'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface AuthSpatialCanvasProps {
  title: string;
  subtitle: string;
  fallbackImage?: string;
}

export default function AuthSpatialCanvas({
  title,
  subtitle,
  fallbackImage = '/images/viztr/hero-pavilion.jpg',
}: AuthSpatialCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 640;

    let frameId = 0;
    let disposed = false;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const domCanvas = renderer.domElement;
    domCanvas.style.width = '100%';
    domCanvas.style.height = '100%';
    domCanvas.style.display = 'block';
    container.appendChild(domCanvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    domCanvas.addEventListener('webglcontextlost', onContextLost);
    domCanvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1017');
    scene.fog = new THREE.FogExp2('#0B1017', 0.045);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(5.4, 3.2, 6.2);

    const controls = new OrbitControls(camera, domCanvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 1.05, 0);

    // Warm / cool architectural three-point lighting rig
    const keyLight = new THREE.DirectionalLight('#FFE4C4', 2.4);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#7ADCEB', '#18202B', 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#63D7E8', 1.4);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Composite architectural pavilion sculpture (10 distinct PBR parts)
    const pavilionGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [envTex];

    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#1A212B',
      roughness: 0.82,
      metalness: 0.12,
    });
    const travertineMat = new THREE.MeshStandardMaterial({
      color: '#D9D3C7',
      roughness: 0.58,
      metalness: 0.05,
    });
    const bronzeFinMat = new THREE.MeshStandardMaterial({
      color: '#9F866B',
      roughness: 0.24,
      metalness: 0.88,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#88E3F2',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const warmInteriorMat = new THREE.MeshStandardMaterial({
      color: '#FFE0B2',
      emissive: '#FFBE73',
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });
    disposables.push(basaltMat, travertineMat, bronzeFinMat, glassMat, warmInteriorMat);

    // 1. Terraced ground plinth
    const plinthGeo = new THREE.BoxGeometry(4.8, 0.24, 3.6);
    const plinth = new THREE.Mesh(plinthGeo, basaltMat);
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;
    pavilionGroup.add(plinth);
    disposables.push(plinthGeo);

    // 2. Lower gallery slab
    const floor1Geo = new THREE.BoxGeometry(3.8, 0.16, 2.7);
    const floor1 = new THREE.Mesh(floor1Geo, travertineMat);
    floor1.position.set(0.1, 0.32, 0);
    floor1.castShadow = true;
    floor1.receiveShadow = true;
    pavilionGroup.add(floor1);
    disposables.push(floor1Geo);

    // 3. Structural atrium spine wall
    const wallGeo = new THREE.BoxGeometry(2.6, 1.5, 0.22);
    const wall = new THREE.Mesh(wallGeo, travertineMat);
    wall.position.set(-0.2, 1.15, -0.55);
    wall.castShadow = true;
    pavilionGroup.add(wall);
    disposables.push(wallGeo);

    // 4. Warm lit interior atrium volume
    const coreGeo = new THREE.BoxGeometry(1.75, 1.15, 1.25);
    const core = new THREE.Mesh(coreGeo, warmInteriorMat);
    core.position.set(0.15, 0.98, 0.08);
    pavilionGroup.add(core);
    disposables.push(coreGeo);

    // 5. Recessed perimeter glazing
    const glassGeo = new THREE.BoxGeometry(2.7, 1.32, 1.75);
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0.25, 1.06, 0.1);
    glass.renderOrder = 2;
    pavilionGroup.add(glass);
    disposables.push(glassGeo);

    // 6. Cantilevered upper roof deck
    const roofGeo = new THREE.BoxGeometry(4.2, 0.18, 2.6);
    const roof = new THREE.Mesh(roofGeo, basaltMat);
    roof.position.set(0.35, 1.82, 0.05);
    roof.castShadow = true;
    pavilionGroup.add(roof);
    disposables.push(roofGeo);

    // 7. Upper penthouse mezzanine cube
    const upperGeo = new THREE.BoxGeometry(2.1, 0.92, 1.65);
    const upper = new THREE.Mesh(upperGeo, travertineMat);
    upper.position.set(-0.55, 2.36, -0.2);
    upper.castShadow = true;
    pavilionGroup.add(upper);
    disposables.push(upperGeo);

    // 8. Architectural vertical bronze fins (instanced mesh)
    const finGeo = new THREE.BoxGeometry(0.05, 1.32, 0.16);
    const finMesh = new THREE.InstancedMesh(finGeo, bronzeFinMat, 6);
    const finDummy = new THREE.Object3D();
    for (let i = 0; i < 6; i++) {
      finDummy.position.set(-0.85 + i * 0.44, 1.06, 1.02);
      finDummy.updateMatrix();
      finMesh.setMatrixAt(i, finDummy.matrix);
    }
    finMesh.instanceMatrix.needsUpdate = true;
    finMesh.computeBoundingSphere();
    pavilionGroup.add(finMesh);
    disposables.push(finGeo);

    // 9. Reflecting water basin along front terrace
    const poolGeo = new THREE.BoxGeometry(2.4, 0.04, 0.85);
    const poolMat = new THREE.MeshPhysicalMaterial({
      color: '#194552',
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
    });
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(0.75, 0.26, 1.38);
    pavilionGroup.add(pool);
    disposables.push(poolGeo, poolMat);

    // 10. Ground blueprint reference grid with polygonOffset
    const gridHelper = new THREE.GridHelper(18, 24, '#2A4352', '#17222D');
    gridHelper.position.y = -0.02;
    scene.add(gridHelper);
    scene.add(pavilionGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let userInteracting = false;
    controls.addEventListener('start', () => {
      userInteracting = true;
    });

    const afterDraw = (cb: () => void) => {
      if (disposed || !renderer) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const clock = new THREE.Clock();
    const tick = () => {
      if (disposed || !renderer) return;
      const delta = Math.min(0.1, clock.getDelta());
      if (!userInteracting && !prefersReducedMotion) {
        pavilionGroup.rotation.y += delta * 0.14;
      }
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!container || !renderer || disposed) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      domCanvas.removeEventListener('webglcontextlost', onContextLost);
      domCanvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
      if (domCanvas.parentNode === container) {
        container.removeChild(domCanvas);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[280px] lg:min-h-screen bg-[#0B1017] overflow-hidden">
      {contextLost ? (
        <Image
          src={fallbackImage}
          alt={title}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          referrerPolicy="no-referrer"
          className="object-cover object-center opacity-75"
        />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#090d16]/95 via-[#090d16]/55 to-transparent"
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute bottom-6 left-6 right-6 z-10 space-y-1.5">
        <div className="text-xs font-mono text-[#63D7E8] font-semibold">
          Interactive 3D Architectural Preview
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F3F0E9]">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#B8C2CC] max-w-md leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
