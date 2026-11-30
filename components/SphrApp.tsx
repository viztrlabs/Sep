'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Headset,
  Info,
  Layers,
  Maximize2,
  Minimize2,
  Navigation,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  type SphrSpaceConfig,
  type SphrNodeItem,
  type SphrTagItem,
  extractSphrDisciplineLayers,
  parseSphrBootstrapJson,
  CANONICAL_SPHR_SPACES,
} from '@/lib/bootstrap';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
import { VizSplatEngine } from '@/lib/xr/gaussian-splat-engine';
import { detectCapabilities, type DeviceCapabilities } from '@/lib/xr/capabilities';

export interface SphrAppProps {
  config: SphrSpaceConfig | Record<string, any>;
  experience?: {
    id: string;
    slug: string;
    title: string;
    description?: string;
    service_slug?: string;
    metadata?: Record<string, any>;
  };
  className?: string;
}

export default function SphrApp({ config: rawConfig, experience, className = 'w-full h-full' }: SphrAppProps) {
  // Normalize input into a valid SphrSpaceConfig
  const sphrConfig: SphrSpaceConfig = useMemo(() => {
    if (rawConfig && 'space' in rawConfig && (rawConfig as any).space?.id) {
      return rawConfig as SphrSpaceConfig;
    }
    const parsed = parseSphrBootstrapJson(rawConfig as any);
    if (parsed.valid && parsed.config) {
      return parsed.config;
    }
    return CANONICAL_SPHR_SPACES['nordic-pavilion'];
  }, [rawConfig]);

  const layers = useMemo(() => extractSphrDisciplineLayers(sphrConfig), [sphrConfig]);

  // HUD & Visibility state
  const [visibleLayers, setVisibleLayers] = useState<{
    mesh: boolean;
    splats: boolean;
    nodes: boolean;
    tags: boolean;
  }>({
    mesh: true,
    splats: true,
    nodes: true,
    tags: true,
  });

  const [activeNodeUuid, setActiveNodeUuid] = useState<string | null>(
    sphrConfig.space.space_data.nodes?.[0]?.uuid || null
  );
  const [selectedTag, setSelectedTag] = useState<SphrTagItem | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  const [lightingPreset, setLightingPreset] = useState<'golden-hour' | 'studio' | 'twilight'>('golden-hour');
  const [autoRotate, setAutoRotate] = useState(false);
  const [fps, setFps] = useState(60);
  const [activeSplatCount, setActiveSplatCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const splatEngineRef = useRef<VizSplatEngine | null>(null);
  const tagsGroupRef = useRef<THREE.Group | null>(null);
  const panoMeshRef = useRef<THREE.Mesh | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/experience/${experience?.slug || sphrConfig.space.id}`;
    }
    return `https://viztr.com/experience/${experience?.slug || sphrConfig.space.id}`;
  }, [experience?.slug, sphrConfig.space.id]);

  useEffect(() => {
    detectCapabilities().then(setCaps).catch(() => setCaps(null));
  }, []);

  // Three.js Runtime Initialization
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x0a0d10);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    cameraRef.current = camera;
    const initPos = sphrConfig.space.space_data.initialPosition || { x: 0, y: 1.6, z: 6.5 };
    camera.position.set(initPos.x, initPos.y, initPos.z);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.target.set(0, initPos.y * 0.8, 0);
    controls.minDistance = 0.5;
    controls.maxDistance = 50;

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfff5e6, 1.8);
    dirLight.position.set(10, 15, 8);
    scene.add(dirLight);

    const hemiLight = new THREE.HemisphereLight(0x63d7e8, 0x1a2128, 0.5);
    scene.add(hemiLight);

    // Groups for layers
    const meshGroup = new THREE.Group();
    meshGroupRef.current = meshGroup;
    scene.add(meshGroup);

    const tagsGroup = new THREE.Group();
    tagsGroupRef.current = tagsGroup;
    scene.add(tagsGroup);

    // 1. Load Architectural Mesh Layer
    const modelLoader = new MultiFormatSpatialModelLoader(renderer);
    const meshUrl = layers.webxr.meshUrl || '/models/nordic-pavilion.glb';
    modelLoader
      .load(meshUrl)
      .then((res) => {
        if (res && res.root) {
          meshGroup.add(res.root);
        }
      })
      .catch(() => {});

    // 2. Load Gaussian Splat Layer (SparkJS Engine)
    const splatEngine = new VizSplatEngine(renderer, false);
    splatEngineRef.current = splatEngine;
    scene.add(splatEngine.rootGroup);
    if (layers.vizsplat.primarySplatUrl) {
      splatEngine
        .loadSplatUrl(layers.vizsplat.primarySplatUrl)
        .then((sRes) => {
          if (sRes.ok) {
            splatEngine.rootGroup.visible = true;
            setActiveSplatCount(sRes.splatCount);
          }
        })
        .catch(() => {});
    }

    // 3. Load 360° Panorama Sphere (Nodes Layer)
    if (layers.virtualTour.entryPanoramaUrl) {
      const panoGeo = new THREE.SphereGeometry(100, 48, 32);
      panoGeo.scale(-1, 1, 1);
      const textureLoader = new THREE.TextureLoader();
      textureLoader.load(
        layers.virtualTour.entryPanoramaUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          const panoMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85 });
          const panoMesh = new THREE.Mesh(panoGeo, panoMat);
          panoMeshRef.current = panoMesh;
          scene.add(panoMesh);
        },
        undefined,
        () => {}
      );
    }

    // 4. Render 3D Spatial Tags Layer
    const tags = sphrConfig.space.space_data.tags || [];
    tags.forEach((tag) => {
      const tagGroup = new THREE.Group();
      tagGroup.position.set(tag.position[0], tag.position[1], tag.position[2]);
      tagGroup.userData = { tag };

      // Glowing beacon core
      const coreGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x63d7e8,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      tagGroup.add(coreMesh);

      // Pulsing pulse ring
      const ringGeo = new THREE.RingGeometry(0.12, 0.16, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x63d7e8, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      tagGroup.add(ringMesh);

      tagsGroup.add(tagGroup);
    });

    // Raycasting for tag clicks
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handlePointerDown = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(tagsGroup.children, true);
      if (intersects.length > 0) {
        let target: THREE.Object3D | null = intersects[0].object;
        while (target && !target.userData?.tag && target.parent) {
          target = target.parent;
        }
        if (target?.userData?.tag) {
          setSelectedTag(target.userData.tag as SphrTagItem);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // Animation & Render loop
    let animId = 0;
    let lastTime = performance.now();
    let frames = 0;

    const animate = (time: number) => {
      animId = requestAnimationFrame(animate);

      // Frame rate counter
      frames++;
      if (time - lastTime >= 1000) {
        setFps(Math.round((frames * 1000) / (time - lastTime)));
        frames = 0;
        lastTime = time;
      }

      if (autoRotate) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.8;
      } else {
        controls.autoRotate = false;
      }

      controls.update();

      // Billboard tags towards camera
      tagsGroup.children.forEach((tg) => {
        tg.quaternion.copy(camera.quaternion);
      });

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      splatEngine.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [sphrConfig, layers, autoRotate]);

  // Synchronize Layer Visibility
  useEffect(() => {
    if (meshGroupRef.current) meshGroupRef.current.visible = visibleLayers.mesh;
    if (splatEngineRef.current) splatEngineRef.current.applyTuning({ budget: visibleLayers.splats ? 500000 : 0 });
    if (panoMeshRef.current) panoMeshRef.current.visible = visibleLayers.nodes;
    if (tagsGroupRef.current) tagsGroupRef.current.visible = visibleLayers.tags;
  }, [visibleLayers]);

  // Teleport camera to Node
  const handleSelectNode = useCallback((node: SphrNodeItem) => {
    setActiveNodeUuid(node.uuid);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;

    const targetPos = new THREE.Vector3(node.position.x, node.position.y, node.position.z);
    cam.position.copy(targetPos);
    if (node.lookAt) {
      ctrl.target.set(node.lookAt.x, node.lookAt.y, node.lookAt.z);
    } else {
      ctrl.target.set(node.position.x, node.position.y, node.position.z - 2);
    }
    ctrl.update();
  }, []);

  // QR Code Rendering
  useEffect(() => {
    if (!showQrModal || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, shareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0a0d10', light: '#ffffff' },
    }).catch(() => {});
  }, [showQrModal, shareUrl]);

  return (
    <main className={`relative w-full h-screen bg-[#0A0D10] text-[#F3F0E9] overflow-hidden select-none ${className}`}>
      {/* WebGL Spatial Viewport Container */}
      <div ref={containerRef} className="absolute inset-0 z-0 touch-none" />

      {/* Top Floating HUD: Space Header & Action Pills */}
      <header className="absolute top-0 inset-x-0 z-20 pointer-events-none p-4 sm:p-5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          {/* Project Title & Breadcrumb */}
          <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 min-w-0">
            <Link
              href="/xr-world"
              aria-label="Back to XR World"
              className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8] truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>SPHR World · {sphrConfig.space.type.toUpperCase()}</span>
                <span className="text-white/30">·</span>
                <span className="text-neutral-400">{fps} FPS</span>
              </div>
              <h1 className="text-sm sm:text-base font-display font-semibold text-white truncate">
                {sphrConfig.space.title}
              </h1>
            </div>
          </div>

          {/* Quick Actions (AR/VR Launch, Share, Specs) */}
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {caps?.vr && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold bg-[#63D7E8] text-[#0A0D10] hover:bg-[#82E2F0] transition-colors cursor-pointer"
              >
                <Headset className="w-3.5 h-3.5" />
                <span>Enter WebXR VR</span>
              </button>
            )}

            {caps?.ar && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold bg-[#63D7E8] text-[#0A0D10] hover:bg-[#82E2F0] transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Launch WebAR</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-mono bg-black/60 backdrop-blur-md border border-white/10 text-white hover:border-[#63D7E8]/60 transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#63D7E8]" />
              <span className="hidden sm:inline">Share &amp; QR</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              aria-label="Toggle Space Specs"
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                showDetails ? 'bg-[#63D7E8] text-[#0A0D10] border-[#63D7E8]' : 'bg-black/60 backdrop-blur-md border-white/10 text-white hover:border-[#63D7E8]/60'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Selected 3D Tag Popover Card */}
      {selectedTag && (
        <div className="absolute top-24 left-4 z-30 max-w-xs w-full p-4 rounded-xl bg-[#10141A]/95 backdrop-blur-xl border border-[#63D7E8]/40 shadow-2xl space-y-2">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-mono text-[#63D7E8] uppercase tracking-wider">
              {selectedTag.discipline || '3D Spatial Feature'}
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="p-1 rounded text-neutral-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <h3 className="text-sm font-semibold text-white">{selectedTag.title}</h3>
          <p className="text-xs text-neutral-300 leading-relaxed">{selectedTag.text}</p>
        </div>
      )}

      {/* Bottom Floating Control Dock */}
      <footer className="absolute bottom-4 inset-x-0 z-20 pointer-events-none px-4">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Waypoint / Node Navigator */}
          {sphrConfig.space.space_data.nodes && sphrConfig.space.space_data.nodes.length > 0 && (
            <nav
              aria-label="Space viewpoints"
              className="pointer-events-auto flex items-center gap-1.5 p-1 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 overflow-x-auto max-w-full"
            >
              <div className="px-2 text-[10px] font-mono text-[#63D7E8] uppercase">Nodes</div>
              {sphrConfig.space.space_data.nodes.map((node) => {
                const isActive = node.uuid === activeNodeUuid;
                return (
                  <button
                    key={node.uuid}
                    type="button"
                    onClick={() => handleSelectNode(node)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap cursor-pointer ${
                      isActive ? 'bg-[#63D7E8] text-[#0A0D10] font-semibold' : 'text-neutral-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {node.title || node.uuid}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Layer Visibility & Camera Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/70 backdrop-blur-md border border-white/10">
            {/* Toggle Mesh */}
            <button
              type="button"
              onClick={() => setVisibleLayers((p) => ({ ...p, mesh: !p.mesh }))}
              title="Toggle Mesh Dollhouse"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                visibleLayers.mesh ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <Box className="w-4 h-4" />
            </button>

            {/* Toggle Splats */}
            <button
              type="button"
              onClick={() => setVisibleLayers((p) => ({ ...p, splats: !p.splats }))}
              title="Toggle Gaussian Splats"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                visibleLayers.splats ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            {/* Toggle Panoramas */}
            <button
              type="button"
              onClick={() => setVisibleLayers((p) => ({ ...p, nodes: !p.nodes }))}
              title="Toggle 360 Nodes"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                visibleLayers.nodes ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
            </button>

            {/* Auto Orbit */}
            <button
              type="button"
              onClick={() => setAutoRotate((p) => !p)}
              title="Toggle Auto Orbit"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                autoRotate ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>

      {/* Slide-Over Spec & SPHR Layer Drawer */}
      {showDetails && (
        <aside className="absolute top-20 right-4 bottom-20 z-30 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#10141A]/95 backdrop-blur-xl border border-white/10 p-5 overflow-y-auto flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#63D7E8]">lukehollis/sphr · Specification</p>
                <h2 className="text-lg font-display font-semibold text-white mt-1">{sphrConfig.space.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border-t border-white/10 pt-4 space-y-2.5 text-xs font-mono">
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Space ID</span>
                <span className="text-white truncate">{sphrConfig.space.id}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Discipline Type</span>
                <span className="text-[#63D7E8] uppercase">{sphrConfig.space.type}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Mesh Asset</span>
                <span className="text-white truncate">{sphrConfig.space.mesh || 'None'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Splats Registered</span>
                <span className="text-white">{sphrConfig.space.space_data.splats?.length || 0}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Node Viewpoints</span>
                <span className="text-white">{sphrConfig.space.space_data.nodes?.length || 0}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Spatial Tags</span>
                <span className="text-white">{sphrConfig.space.space_data.tags?.length || 0}</span>
              </div>
            </div>

            {/* List tags */}
            {sphrConfig.space.space_data.tags && sphrConfig.space.space_data.tags.length > 0 && (
              <div className="border-t border-white/10 pt-4 space-y-2">
                <h4 className="text-xs font-mono text-neutral-400 uppercase">Tags &amp; Hotspots</h4>
                {sphrConfig.space.space_data.tags.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTag(t)}
                    className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 hover:border-[#63D7E8]/50 cursor-pointer space-y-1"
                  >
                    <div className="text-xs font-semibold text-white">{t.title}</div>
                    <div className="text-[11px] text-neutral-400 line-clamp-2">{t.text}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/10 pt-4">
            <Link
              href="/xr-world/vizsplat/editor"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#63D7E8] text-[#0A0D10] font-mono font-semibold text-xs hover:bg-[#82E2F0] transition-colors"
            >
              <span>Open in SuperSplat Editor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      )}

      {/* Share / QR Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#161A1E] border border-white/15 p-6 text-center space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Instant Spatial Sharing</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-white rounded-xl inline-block mx-auto shadow-lg">
              <canvas ref={qrCanvasRef} className="block" />
            </div>
            <p className="text-xs text-neutral-300">Scan with your iPhone, iPad, Android or Meta Quest headset.</p>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied to Clipboard' : 'Copy Public Share URL'}</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
