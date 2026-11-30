'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Headset,
  Info,
  MapPin,
  QrCode,
  RotateCcw,
  Sparkles,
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
import { isSafeMediaUrl } from '@/lib/supabase/storage-upload';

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
  /** Compact embedded mode for /admin/spaces editor */
  editorMode?: boolean;
  /** When true, clicking scene meshes or the 360 panorama sphere drops a new Mattertag */
  dropPinMode?: boolean;
  /** Controlled selected tag ID for syncing editor left pane <-> 3D billboard highlights */
  selectedTagId?: string | null;
  /** Callback invoked with exact [x, y, z] raycast coordinates when placing a pin */
  onPlaceTag?: (coords: [number, number, number], surfaceType: 'mesh' | 'panorama') => void;
  /** Callback invoked when an existing 3D billboard marker is clicked */
  onSelectTag?: (tag: SphrTagItem | null) => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpNormalMatrix = new THREE.Matrix3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Sprite;
    if ('geometry' in mesh && mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if ('map' in m && (m as THREE.MeshBasicMaterial).map) {
          (m as THREE.MeshBasicMaterial).map?.dispose();
        }
        m.dispose();
      });
    } else if (mat) {
      if ('map' in mat && (mat as THREE.MeshBasicMaterial).map) {
        (mat as THREE.MeshBasicMaterial).map?.dispose();
      }
      mat.dispose();
    }
  });
}

/**
 * Generates a high-DPI 2D canvas texture for an interactive 3D Mattertag billboard sprite.
 */
function createTagBillboardTexture(
  title: string,
  indexLabel: number,
  isSelected: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const displayTitle = (title || 'Mattertag').trim().slice(0, 26);

    // Outer pill card
    const padX = 18;
    const cardY = 22;
    const cardH = 82;
    const cardW = canvas.width - padX * 2;
    const radius = 18;

    ctx.beginPath();
    ctx.roundRect(padX, cardY, cardW, cardH, radius);
    ctx.fillStyle = isSelected ? 'rgba(99, 215, 232, 0.96)' : 'rgba(12, 17, 24, 0.92)';
    ctx.fill();
    ctx.lineWidth = isSelected ? 5 : 3;
    ctx.strokeStyle = isSelected ? '#FFFFFF' : '#63D7E8';
    ctx.stroke();

    // Pointer stem triangle
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 14, cardY + cardH - 1);
    ctx.lineTo(canvas.width / 2 + 14, cardY + cardH - 1);
    ctx.lineTo(canvas.width / 2, cardY + cardH + 22);
    ctx.closePath();
    ctx.fillStyle = isSelected ? '#FFFFFF' : '#63D7E8';
    ctx.fill();

    // Number badge circle
    const badgeCx = padX + 42;
    const badgeCy = cardY + cardH / 2;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, 22, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#0A0D10' : '#63D7E8';
    ctx.fill();

    ctx.fillStyle = isSelected ? '#63D7E8' : '#0A0D10';
    ctx.font = 'bold 24px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(indexLabel), badgeCx, badgeCy + 1);

    // Tag title text
    ctx.fillStyle = isSelected ? '#0A0D10' : '#F3F0E9';
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayTitle, badgeCx + 36, badgeCy + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy || 1);
  texture.needsUpdate = true;
  return texture;
}

function isVideoMediaUrl(url: string): boolean {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith('.mp4') || clean.endsWith('.webm');
}

export default function SphrApp({
  config: rawConfig,
  experience,
  className = 'w-full h-full',
  editorMode = false,
  dropPinMode = false,
  selectedTagId,
  onPlaceTag,
  onSelectTag,
}: SphrAppProps) {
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
  const tagsList = useMemo(() => sphrConfig.space.space_data.tags || [], [sphrConfig]);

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
  const [internalSelectedTagId, setInternalSelectedTagId] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [fps, setFps] = useState(60);
  const [activeSplatCount, setActiveSplatCount] = useState(0);
  const [sceneReadyTick, setSceneReadyTick] = useState(0);

  const effectiveSelectedTagId = selectedTagId !== undefined ? selectedTagId : internalSelectedTagId;
  const selectedTag: SphrTagItem | null = useMemo(() => {
    if (!effectiveSelectedTagId) return null;
    return tagsList.find((t) => t.id === effectiveSelectedTagId) || null;
  }, [effectiveSelectedTagId, tagsList]);

  const containerRef = useRef<HTMLDivElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const splatEngineRef = useRef<VizSplatEngine | null>(null);
  const tagsGroupRef = useRef<THREE.Group | null>(null);
  const panoMeshRef = useRef<THREE.Mesh | null>(null);
  const modelLoaderRef = useRef<MultiFormatSpatialModelLoader | null>(null);

  // Stable refs for interactive callbacks so WebGL never tears down on React state changes
  const autoRotateRef = useRef(autoRotate);
  const dropPinModeRef = useRef(dropPinMode);
  const onPlaceTagRef = useRef(onPlaceTag);
  const onSelectTagRef = useRef(onSelectTag);
  const initialPosRef = useRef(sphrConfig.space.space_data.initialPosition || { x: 0, y: 1.6, z: 6.5 });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    dropPinModeRef.current = dropPinMode;
  }, [dropPinMode]);

  useEffect(() => {
    onPlaceTagRef.current = onPlaceTag;
  }, [onPlaceTag]);

  useEffect(() => {
    onSelectTagRef.current = onSelectTag;
  }, [onSelectTag]);

  const activeNodePanoramaUrl = useMemo(() => {
    const nodes = sphrConfig.space.space_data.nodes || [];
    const active = nodes.find((n) => n.uuid === activeNodeUuid) || nodes[0];
    return active?.image || layers.virtualTour.entryPanoramaUrl || null;
  }, [sphrConfig.space.space_data.nodes, activeNodeUuid, layers.virtualTour.entryPanoramaUrl]);

  const shareUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/experience/${experience?.slug || sphrConfig.space.id}`;
    }
    return `https://viztr.com/experience/${experience?.slug || sphrConfig.space.id}`;
  }, [experience?.slug, sphrConfig.space.id]);

  useEffect(() => {
    detectCapabilities().then(setCaps).catch(() => setCaps(null));
  }, []);

  // 1. Initialize Three.js Scene & Renderer ONCE on mount (stable WebGL lifecycle)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x0a0d10);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 500);
    cameraRef.current = camera;
    const initPos = initialPosRef.current;
    camera.position.set(initPos.x, initPos.y, initPos.z);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.replaceChildren(renderer.domElement);
    rendererRef.current = renderer;

    // Studio environment map for PBR architectural materials
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, Math.max(0.8, initPos.y * 0.8), 0);
    controls.minDistance = 0.5;
    controls.maxDistance = 48;
    controls.update();

    // Balanced warm/cool architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(0xaad8e6, 0x1a2128, 0.75);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff5e6, 1.85);
    dirLight.position.set(10, 15, 8);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x63d7e8, 0.55);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    // Layer Groups
    const meshGroup = new THREE.Group();
    meshGroup.name = 'sphr-mesh-layer';
    meshGroupRef.current = meshGroup;
    scene.add(meshGroup);

    // 360° Equirectangular Panorama Sphere (always present for raycasting & texture swaps)
    const panoGeo = new THREE.SphereGeometry(60, 48, 32);
    panoGeo.scale(-1, 1, 1);
    const panoMat = new THREE.MeshBasicMaterial({
      color: 0x0e141c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const panoMesh = new THREE.Mesh(panoGeo, panoMat);
    panoMesh.name = 'sphr-panorama-sphere';
    panoMeshRef.current = panoMesh;
    scene.add(panoMesh);

    const tagsGroup = new THREE.Group();
    tagsGroup.name = 'sphr-tags-layer';
    tagsGroupRef.current = tagsGroup;
    scene.add(tagsGroup);

    const modelLoader = new MultiFormatSpatialModelLoader(renderer);
    modelLoaderRef.current = modelLoader;

    const splatEngine = new VizSplatEngine(renderer, isSoftwareGl);
    splatEngineRef.current = splatEngine;
    scene.add(splatEngine.rootGroup);

    setSceneReadyTick((t) => t + 1);

    // Pointer interaction: distinguishes OrbitControls drag (> 5px) from clean click
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist > 5) return; // User orbited or panned

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      // A. Drop Pin Mode: raycast scene meshes first, then 360° panorama sphere
      if (dropPinModeRef.current && onPlaceTagRef.current) {
        if (meshGroup.visible && meshGroup.children.length > 0) {
          const meshHits = _raycaster.intersectObjects(meshGroup.children, true);
          if (meshHits.length > 0) {
            const hit = meshHits[0];
            _tmpVec.copy(hit.point);
            if (hit.face) {
              _tmpNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
              _tmpNormal.copy(hit.face.normal).applyMatrix3(_tmpNormalMatrix).normalize();
              _tmpVec.addScaledVector(_tmpNormal, 0.04);
            }
            const coords: [number, number, number] = [
              Math.round(_tmpVec.x * 1000) / 1000,
              Math.round(_tmpVec.y * 1000) / 1000,
              Math.round(_tmpVec.z * 1000) / 1000,
            ];
            onPlaceTagRef.current(coords, 'mesh');
            return;
          }
        }

        if (panoMesh.visible) {
          const panoHits = _raycaster.intersectObject(panoMesh, false);
          if (panoHits.length > 0) {
            const hit = panoHits[0];
            // Project distant 60m sky sphere hit to a crisp 10m architectural anchor along exact click ray
            if (hit.distance > 18) {
              _tmpVec.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 10);
            } else {
              _tmpVec.copy(hit.point);
            }
            const coords: [number, number, number] = [
              Math.round(_tmpVec.x * 1000) / 1000,
              Math.round(_tmpVec.y * 1000) / 1000,
              Math.round(_tmpVec.z * 1000) / 1000,
            ];
            onPlaceTagRef.current(coords, 'panorama');
            return;
          }
        }
        return;
      }

      // B. Standard Mode: click 3D Mattertag billboard markers to inspect/edit
      if (tagsGroup.visible && tagsGroup.children.length > 0) {
        const tagHits = _raycaster.intersectObjects(tagsGroup.children, true);
        if (tagHits.length > 0) {
          let target: THREE.Object3D | null = tagHits[0].object;
          while (target && !target.userData?.tag && target.parent) {
            target = target.parent;
          }
          if (target?.userData?.tag) {
            const picked = target.userData.tag as SphrTagItem;
            setInternalSelectedTagId(picked.id);
            onSelectTagRef.current?.(picked);
            return;
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Animation & Render loop (with software WebGL pacing per threejs skill)
    let animId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let frames = 0;

    const afterSoftwareDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 8);
      } else {
        timeoutId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      frames++;
      if (now - lastTime >= 1000) {
        setFps(Math.round((frames * 1000) / (now - lastTime)));
        frames = 0;
        lastTime = now;
      }

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
      controls.autoRotateSpeed = 0.8;
      controls.update();

      splatEngine.tick(camera, false);

      // Keep Mattertag billboard sprites crisp and consistently readable across mesh & 360 sphere distances
      for (let i = 0; i < tagsGroup.children.length; i++) {
        const tg = tagsGroup.children[i];
        const dist = camera.position.distanceTo(tg.position);
        const sprite = tg.userData.billboardSprite as THREE.Sprite | undefined;
        if (sprite) {
          const scaleFactor = THREE.MathUtils.clamp(dist * 0.14, 0.55, 2.8);
          sprite.scale.set(scaleFactor * 1.9, scaleFactor * 0.54, 1);
          sprite.position.y = THREE.MathUtils.clamp(dist * 0.045, 0.22, 1.0);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterSoftwareDraw(tick);
      } else {
        animId = requestAnimationFrame(tick);
      }
    };

    animId = requestAnimationFrame(tick);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const nw = Math.max(container.clientWidth, 1);
      const nh = Math.max(container.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      disposeObject3DTree(meshGroup);
      disposeObject3DTree(tagsGroup);
      panoGeo.dispose();
      panoMat.map?.dispose();
      panoMat.dispose();
      envTarget.dispose();
      splatEngine.dispose();
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      meshGroupRef.current = null;
      splatEngineRef.current = null;
      tagsGroupRef.current = null;
      panoMeshRef.current = null;
      modelLoaderRef.current = null;
    };
  }, []);

  // 2. Sync Architectural Dollhouse Mesh Layer (.glb/.gltf)
  useEffect(() => {
    const meshGroup = meshGroupRef.current;
    const loader = modelLoaderRef.current;
    if (!meshGroup || !loader) return;

    let cancelled = false;
    const meshUrl = layers.webxr.meshUrl;

    // Clear previous mesh children cleanly
    while (meshGroup.children.length > 0) {
      const child = meshGroup.children[0];
      meshGroup.remove(child);
      disposeObject3DTree(child);
    }

    if (!meshUrl) return;

    loader
      .load(meshUrl)
      .then((res) => {
        if (cancelled || !meshGroupRef.current || !res?.root) return;
        meshGroupRef.current.add(res.root);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [layers.webxr.meshUrl, sceneReadyTick]);

  // 3. Sync Gaussian Splat Layer (.spz/.ply) via SparkJS 2.0 VizSplatEngine
  useEffect(() => {
    const splatEngine = splatEngineRef.current;
    if (!splatEngine) return;

    let cancelled = false;
    const splatUrl = layers.vizsplat.primarySplatUrl;

    if (!splatUrl) {
      void splatEngine.setVisible(false);
      setActiveSplatCount(0);
      return;
    }

    void splatEngine.setVisible(true).then(() => {
      if (cancelled) return;
      return splatEngine.loadSplatUrl(splatUrl).then((sRes) => {
        if (cancelled) return;
        if (sRes.ok) {
          setActiveSplatCount(sRes.splatCount);
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [layers.vizsplat.primarySplatUrl, sceneReadyTick]);

  // 4. Sync 360° Equirectangular Panorama Texture on Sphere
  useEffect(() => {
    const panoMesh = panoMeshRef.current;
    if (!panoMesh) return;

    let cancelled = false;
    const mat = panoMesh.material as THREE.MeshBasicMaterial;

    if (!activeNodePanoramaUrl) {
      if (mat.map) {
        mat.map.dispose();
        mat.map = null;
      }
      mat.color.setHex(0x0e141c);
      mat.needsUpdate = true;
      return;
    }

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    textureLoader.load(
      activeNodePanoramaUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        if (mat.map) mat.map.dispose();
        mat.map = tex;
        mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      },
      undefined,
      () => {}
    );

    return () => {
      cancelled = true;
    };
  }, [activeNodePanoramaUrl, sceneReadyTick]);

  // 5. Sync Interactive 3D Mattertag Billboard Markers (zero camera reset!)
  useEffect(() => {
    const tagsGroup = tagsGroupRef.current;
    const renderer = rendererRef.current;
    if (!tagsGroup || !renderer) return;

    // Dispose previous markers cleanly
    while (tagsGroup.children.length > 0) {
      const child = tagsGroup.children[0];
      tagsGroup.remove(child);
      disposeObject3DTree(child);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    tagsList.forEach((tag, idx) => {
      const isSelected = tag.id === effectiveSelectedTagId;
      const tagGroup = new THREE.Group();
      tagGroup.position.set(tag.position[0], tag.position[1], tag.position[2]);
      tagGroup.userData = { tag };

      // Anchor core sphere at exact [x, y, z]
      const coreGeo = new THREE.SphereGeometry(isSelected ? 0.1 : 0.075, 16, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: isSelected ? 0xffffff : 0x63d7e8,
        emissive: 0x00d9f5,
        emissiveIntensity: isSelected ? 1.1 : 0.7,
        roughness: 0.25,
        metalness: 0.2,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.userData = { tag };
      tagGroup.add(coreMesh);

      // Anchor ring base
      const ringGeo = new THREE.RingGeometry(0.11, 0.155, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isSelected ? 0xffffff : 0x63d7e8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.72,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.userData = { tag };
      tagGroup.add(ringMesh);

      // Interactive camera-facing 3D billboard sprite with title badge
      const billboardTex = createTagBillboardTexture(tag.title, idx + 1, isSelected, maxAniso);
      const spriteMat = new THREE.SpriteMaterial({
        map: billboardTex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(0, 0.45, 0);
      sprite.scale.set(1.5, 0.42, 1);
      sprite.renderOrder = isSelected ? 20 : 10;
      sprite.userData = { tag };
      tagGroup.add(sprite);
      tagGroup.userData.billboardSprite = sprite;

      tagsGroup.add(tagGroup);
    });
  }, [tagsList, effectiveSelectedTagId, sceneReadyTick]);

  // 6. Synchronize Layer Visibility
  useEffect(() => {
    if (meshGroupRef.current) meshGroupRef.current.visible = visibleLayers.mesh;
    if (splatEngineRef.current) {
      void splatEngineRef.current.setVisible(visibleLayers.splats && Boolean(layers.vizsplat.primarySplatUrl));
    }
    if (panoMeshRef.current) panoMeshRef.current.visible = visibleLayers.nodes;
    if (tagsGroupRef.current) tagsGroupRef.current.visible = visibleLayers.tags;
  }, [visibleLayers, layers.vizsplat.primarySplatUrl]);

  // Teleport camera to Node
  const handleSelectNode = useCallback((node: SphrNodeItem) => {
    setActiveNodeUuid(node.uuid);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;

    cam.position.set(node.position.x, node.position.y, node.position.z);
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

  const handleCloseTagCard = () => {
    setInternalSelectedTagId(null);
    onSelectTag?.(null);
  };

  return (
    <main
      className={`relative w-full ${editorMode ? 'h-full' : 'h-screen'} bg-[#0A0D10] text-[#F3F0E9] overflow-hidden select-none ${className}`}
    >
      {/* WebGL Spatial Viewport Container */}
      <div
        ref={containerRef}
        className={`absolute inset-0 z-0 touch-none ${dropPinMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Top Floating HUD: Space Header & Action Pills (hidden in compact editorMode) */}
      {!editorMode && (
        <header className="absolute top-0 inset-x-0 z-20 pointer-events-none p-4 sm:p-5">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            {/* Project Title & Breadcrumb */}
            <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#0D1218]/92 border border-white/10 min-w-0">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-mono bg-[#0D1218]/92 border border-white/10 text-white hover:border-[#63D7E8]/60 transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#63D7E8]" />
                <span className="hidden sm:inline">Share &amp; QR</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                aria-label="Toggle Space Specs"
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  showDetails
                    ? 'bg-[#63D7E8] text-[#0A0D10] border-[#63D7E8]'
                    : 'bg-[#0D1218]/92 border-white/10 text-white hover:border-[#63D7E8]/60'
                }`}
              >
                <Info className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Selected 3D Mattertag Popover Card */}
      {selectedTag && !editorMode && (
        <div className="absolute top-24 left-4 z-30 max-w-xs w-full p-4 rounded-xl bg-[#10141A]/96 border border-[#63D7E8]/40 shadow-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-mono text-[#63D7E8] uppercase tracking-wider">
              {selectedTag.discipline || '3D Mattertag'}
            </span>
            <button
              type="button"
              onClick={handleCloseTagCard}
              className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <h3 className="text-sm font-semibold text-white">{selectedTag.title}</h3>
          {selectedTag.text && (
            <p className="text-xs text-neutral-300 leading-relaxed">{selectedTag.text}</p>
          )}
          {selectedTag.mediaUrl && isSafeMediaUrl(selectedTag.mediaUrl) && (
            <div className="rounded-lg overflow-hidden border border-white/10 bg-black/50">
              {isVideoMediaUrl(selectedTag.mediaUrl) ? (
                <video
                  src={selectedTag.mediaUrl}
                  controls
                  playsInline
                  className="w-full max-h-44 object-cover"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={selectedTag.mediaUrl}
                  alt={selectedTag.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-44 object-cover"
                />
              )}
            </div>
          )}
          {selectedTag.linkUrl && isSafeMediaUrl(selectedTag.linkUrl) && (
            <a
              href={selectedTag.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#63D7E8] hover:underline"
            >
              <span>Open Reference</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <div className="pt-1 border-t border-white/10 text-[10px] font-mono text-neutral-500">
            XYZ: [{selectedTag.position.map((v) => v.toFixed(2)).join(', ')}]
          </div>
        </div>
      )}

      {/* Bottom Floating Control Dock */}
      <footer className="absolute bottom-4 inset-x-0 z-20 pointer-events-none px-4">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Waypoint / Node Navigator */}
          {sphrConfig.space.space_data.nodes && sphrConfig.space.space_data.nodes.length > 0 && (
            <nav
              aria-label="Space viewpoints"
              className="pointer-events-auto flex items-center gap-1.5 p-1 rounded-xl bg-[#0D1218]/92 border border-white/10 overflow-x-auto max-w-full"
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
                      isActive
                        ? 'bg-[#63D7E8] text-[#0A0D10] font-semibold'
                        : 'text-neutral-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {node.title || node.uuid}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Layer Visibility & Camera Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D1218]/92 border border-white/10">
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

            <button
              type="button"
              onClick={() => setVisibleLayers((p) => ({ ...p, nodes: !p.nodes }))}
              title="Toggle 360 Panorama Sphere"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                visibleLayers.nodes ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setVisibleLayers((p) => ({ ...p, tags: !p.tags }))}
              title="Toggle 3D Mattertags"
              className={`p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                visibleLayers.tags ? 'text-[#63D7E8] bg-white/10' : 'text-neutral-500 hover:text-white'
              }`}
            >
              <MapPin className="w-4 h-4" />
            </button>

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
      {showDetails && !editorMode && (
        <aside className="absolute top-20 right-4 bottom-20 z-30 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#10141A]/96 border border-white/10 p-5 overflow-y-auto flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#63D7E8]">lukehollis/sphr · Specification</p>
                <h2 className="text-lg font-display font-semibold text-white mt-1">{sphrConfig.space.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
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
                <span className="text-white">
                  {sphrConfig.space.space_data.splats?.length || 0}
                  {activeSplatCount > 0 ? ` (${activeSplatCount.toLocaleString()} pts)` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Node Viewpoints</span>
                <span className="text-white">{sphrConfig.space.space_data.nodes?.length || 0}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Spatial Tags</span>
                <span className="text-white">{tagsList.length}</span>
              </div>
            </div>

            {/* List tags */}
            {tagsList.length > 0 && (
              <div className="border-t border-white/10 pt-4 space-y-2">
                <h4 className="text-xs font-mono text-neutral-400 uppercase">Tags &amp; Hotspots</h4>
                {tagsList.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setInternalSelectedTagId(t.id);
                      onSelectTag?.(t);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-white/[0.03] border border-white/10 hover:border-[#63D7E8]/50 cursor-pointer space-y-1"
                  >
                    <div className="text-xs font-semibold text-white">{t.title}</div>
                    <div className="text-[11px] text-neutral-400 line-clamp-2">{t.text}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/10 pt-4">
            <Link
              href="/xr-world/vizsplat/editor"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#63D7E8] text-[#0A0D10] font-mono font-semibold text-xs hover:bg-[#82E2F0] transition-colors"
            >
              <span>Open in VizSplat Editor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      )}

      {/* Share / QR Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-[#161A1E] border border-white/15 p-6 text-center space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Instant Spatial Sharing</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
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
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono cursor-pointer"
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
