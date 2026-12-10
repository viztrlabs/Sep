'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Headset,
  Info,
  Lock,
  Map as MapIcon,
  MapPin,
  Moon,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  SPHR_LIGHTING_PRESETS,
  SPHR_LIGHTING_PRESET_ORDER,
  type SphrLightingPresetId,
  type LightingRigRefs,
  CinematicMotionBlurShader,
  createLightingRigState,
  setLightingRigTarget,
  dampLightingRig,
  evaluateCameraJumpCurve,
} from '@/lib/xr/sphr-lighting-motion';
import {
  type SphrSpaceConfig,
  type SphrNodeItem,
  type SphrTagItem,
  extractSphrDisciplineLayers,
  parseSphrBootstrapJson,
  CANONICAL_SPHR_SPACES,
} from '@/lib/bootstrap';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
import {
  VizSplatEngine,
  SPATIAL_UI_RENDER_ORDER,
  applySpatialOverlayAlwaysOnTop,
  createDecoupledRaycastCamera,
  patchCameraCloneForSparkLod,
  syncDecoupledRaycastCamera,
} from '@/lib/xr/gaussian-splat-engine';
import { registerSplatServiceWorker } from '@/lib/xr/splat-asset-cache';
import { detectCapabilities, type DeviceCapabilities } from '@/lib/xr/capabilities';
import { isSafeMediaUrl } from '@/lib/supabase/storage-upload';
import { verifySpacePasscode } from '@/lib/xr/passcode';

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
  /** White-label embed mode (?embed=true) hiding outer navigation chrome */
  embedMode?: boolean;
  /** When true, clicking scene meshes or the 360 panorama sphere drops a new Mattertag */
  dropPinMode?: boolean;
  /** Controlled selected tag ID for syncing editor left pane <-> 3D billboard highlights */
  selectedTagId?: string | null;
  /** Callback invoked with exact [x, y, z] raycast coordinates when placing a pin */
  onPlaceTag?: (coords: [number, number, number], surfaceType: 'mesh' | 'panorama') => void;
  /** Callback invoked when an existing 3D billboard marker is clicked */
  onSelectTag?: (tag: SphrTagItem | null) => void;
  /** Callback invoked when deleting a selected Mattertag directly from the 3D viewport */
  onDeleteTag?: (tagId: string) => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpNormalMatrix = new THREE.Matrix3();
const _prevCamPos = new THREE.Vector3();
const _camDelta = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _bezierA = new THREE.Vector3();
const _bezierB = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function easeOutBounce(x: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) {
    const t = x - 1.5 / d1;
    return n1 * t * t + 0.75;
  }
  if (x < 2.5 / d1) {
    const t = x - 2.25 / d1;
    return n1 * t * t + 0.9375;
  }
  const t = x - 2.625 / d1;
  return n1 * t * t + 0.984375;
}

interface NodeTransitionState {
  startTime: number;
  duration: number;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  targetNode: SphrNodeItem;
  preloadedTexture: THREE.Texture | null;
  swappedTexture: boolean;
  baseFov: number;
  fovSurge: number;
  jumpDistance: number;
  reducedMotion: boolean;
}

interface PinDropAnimState {
  targetY: number;
  startTime: number;
  duration: number;
}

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
  embedMode = false,
  dropPinMode = false,
  selectedTagId,
  onPlaceTag,
  onSelectTag,
  onDeleteTag,
}: SphrAppProps) {
  // Normalize input into a valid SphrSpaceConfig with full space_data defaults
  const sphrConfig: SphrSpaceConfig = useMemo(() => {
    const parsed = parseSphrBootstrapJson(rawConfig as any);
    if (parsed.valid && parsed.config) {
      const cfg = parsed.config;
      const base = CANONICAL_SPHR_SPACES['nordic-pavilion'];
      const hasAnyLayer =
        Boolean(cfg.space.mesh) ||
        (cfg.space.space_data?.splats?.length ?? 0) > 0 ||
        (cfg.space.space_data?.nodes?.length ?? 0) > 0 ||
        (cfg.space.space_data?.tags?.length ?? 0) > 0;
      return {
        ...cfg,
        space: {
          ...cfg.space,
          id: cfg.space.id && cfg.space.id !== 'custom-space' ? cfg.space.id : experience?.slug || base.space.id,
          title:
            cfg.space.title && cfg.space.title !== 'VizTR Spatial Scene'
              ? cfg.space.title
              : experience?.title || base.space.title,
          type:
            cfg.space.type ||
            experience?.service_slug ||
            base.space.type,
          mesh: cfg.space.mesh || (!hasAnyLayer ? base.space.mesh : undefined),
          space_data: hasAnyLayer
            ? {
                ...base.space.space_data,
                ...cfg.space.space_data,
                nodes:
                  (cfg.space.space_data?.nodes?.length ?? 0) > 0
                    ? cfg.space.space_data.nodes
                    : base.space.space_data.nodes,
                tags:
                  (cfg.space.space_data?.tags?.length ?? 0) > 0
                    ? cfg.space.space_data.tags
                    : base.space.space_data.tags,
              }
            : base.space.space_data,
        },
      };
    }
    return CANONICAL_SPHR_SPACES['nordic-pavilion'];
  }, [rawConfig, experience?.slug, experience?.title, experience?.service_slug]);

  const layers = useMemo(() => extractSphrDisciplineLayers(sphrConfig), [sphrConfig]);
  const spaceData = sphrConfig.space?.space_data || {};
  const tagsList = useMemo(() => spaceData.tags || [], [spaceData]);
  const nodesList = useMemo(() => spaceData.nodes || [], [spaceData]);

  // Detect ?embed=true client-side as well as via SSR prop
  const [clientEmbedMode, setClientEmbedMode] = useState(embedMode);
  useEffect(() => {
    if (embedMode) {
      setClientEmbedMode(true);
      return;
    }
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('embed') === 'true' || params.get('embed') === '1') {
        setClientEmbedMode(true);
      }
    }
  }, [embedMode]);

  const isEmbedded = embedMode || clientEmbedMode;

  // Enforce zero outer margin/padding and full-bleed viewport when embedded via ?embed=true
  useEffect(() => {
    if (!isEmbedded || typeof document === 'undefined') return;
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-sphr-embed', 'true');
    styleEl.textContent = `
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
        overflow: hidden !important;
        background: #0A0D10 !important;
      }
      #public-main-content,
      [data-dashboard-shell],
      [data-sphr-embed-root] {
        margin: 0 !important;
        padding: 0 !important;
      }
    `;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, [isEmbedded]);

  // Optional password gate for protected client links (never active inside /admin/spaces editor)
  const sharingConfig = sphrConfig.space.sharing;
  const requiresPasscode = Boolean(
    !editorMode && sharingConfig?.passwordProtected && sharingConfig?.passwordHash
  );
  const [passcodeUnlocked, setPasscodeUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [verifyingPasscode, setVerifyingPasscode] = useState(false);

  useEffect(() => {
    if (!requiresPasscode) {
      setPasscodeUnlocked(true);
      return;
    }
    if (typeof window !== 'undefined') {
      const key = `viztr-space-unlock:${sphrConfig.space.id}:${sharingConfig?.passwordHash?.slice(0, 12)}`;
      if (window.sessionStorage.getItem(key) === '1') {
        setPasscodeUnlocked(true);
      }
    }
  }, [requiresPasscode, sphrConfig.space.id, sharingConfig?.passwordHash]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    setVerifyingPasscode(true);
    const ok = await verifySpacePasscode(
      passcodeInput,
      sharingConfig?.passwordSalt,
      sharingConfig?.passwordHash
    );
    setVerifyingPasscode(false);
    if (ok) {
      setPasscodeUnlocked(true);
      if (typeof window !== 'undefined') {
        const key = `viztr-space-unlock:${sphrConfig.space.id}:${sharingConfig?.passwordHash?.slice(0, 12)}`;
        window.sessionStorage.setItem(key, '1');
      }
    } else {
      setPasscodeError('Incorrect access passcode. Please try again.');
    }
  };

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
    sphrConfig.space?.space_data?.nodes?.[0]?.uuid || null
  );
  const [isTransitioningNode, setIsTransitioningNode] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [internalSelectedTagId, setInternalSelectedTagId] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeSplatCount, setActiveSplatCount] = useState(0);
  const [sceneReadyTick, setSceneReadyTick] = useState(0);
  const [lightingPreset, setLightingPreset] = useState<SphrLightingPresetId>('daylight');
  const [exposureMultiplier, setExposureMultiplier] = useState(1.0);
  const [motionBlurEnabled, setMotionBlurEnabled] = useState(true);
  const [showLightingControls, setShowLightingControls] = useState(false);

  const effectiveSelectedTagId = selectedTagId !== undefined ? selectedTagId : internalSelectedTagId;
  const selectedTag: SphrTagItem | null = useMemo(() => {
    if (!effectiveSelectedTagId) return null;
    return tagsList.find((t) => t.id === effectiveSelectedTagId) || null;
  }, [effectiveSelectedTagId, tagsList]);

  const activeNode: SphrNodeItem | null = useMemo(() => {
    if (nodesList.length === 0) return null;
    return nodesList.find((n) => n.uuid === activeNodeUuid) || nodesList[0];
  }, [nodesList, activeNodeUuid]);

  const activeNodeLinks = useMemo(() => {
    if (!activeNode?.links || activeNode.links.length === 0) return [];
    return activeNode.links
      .map((lnk) => {
        const target = nodesList.find((n) => n.uuid === lnk.targetUuid);
        if (!target) return null;
        return { link: lnk, target };
      })
      .filter((item): item is { link: NonNullable<SphrNodeItem['links']>[number]; target: SphrNodeItem } =>
        Boolean(item)
      );
  }, [activeNode, nodesList]);

  // 2D Minimap XZ bounding box -> SVG 180x180 projection
  const minimapBounds = useMemo(() => {
    const xs: number[] = [];
    const zs: number[] = [];
    const init = spaceData.initialPosition;
    if (init && typeof init.x === 'number' && typeof init.z === 'number') {
      xs.push(init.x);
      zs.push(init.z);
    }
    nodesList.forEach((n) => {
      if (typeof n.position?.x === 'number' && typeof n.position?.z === 'number') {
        xs.push(n.position.x);
        zs.push(n.position.z);
      }
    });
    tagsList.forEach((t) => {
      if (Array.isArray(t.position) && typeof t.position[0] === 'number' && typeof t.position[2] === 'number') {
        xs.push(t.position[0]);
        zs.push(t.position[2]);
      }
    });
    if (xs.length === 0) {
      xs.push(-6, 6);
      zs.push(-6, 6);
    }
    let minX = Math.min(...xs);
    let maxX = Math.max(...xs);
    let minZ = Math.min(...zs);
    let maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ, 12);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const half = span * 0.65;
    minX = cx - half;
    maxX = cx + half;
    minZ = cz - half;
    maxZ = cz + half;
    const size = 180;
    const pad = 22;
    const usable = size - pad * 2;
    const toSvg = (wx: number, wz: number) => ({
      x: THREE.MathUtils.clamp(pad + ((wx - minX) / (maxX - minX || 1)) * usable, 12, size - 12),
      y: THREE.MathUtils.clamp(pad + ((wz - minZ) / (maxZ - minZ || 1)) * usable, 12, size - 12),
    });
    return { size, minX, maxX, minZ, maxZ, toSvg };
  }, [spaceData.initialPosition, nodesList, tagsList]);

  const containerRef = useRef<HTMLDivElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRadarRef = useRef<SVGGElement | null>(null);
  const minimapHeadingRef = useRef<HTMLSpanElement | null>(null);
  const minimapBoundsRef = useRef(minimapBounds);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const splatEngineRef = useRef<VizSplatEngine | null>(null);
  const tagsGroupRef = useRef<THREE.Group | null>(null);
  const portalsGroupRef = useRef<THREE.Group | null>(null);
  const panoMeshRef = useRef<THREE.Mesh | null>(null);
  const modelLoaderRef = useRef<MultiFormatSpatialModelLoader | null>(null);
  const lightingRigRef = useRef<LightingRigRefs | null>(null);

  // Pin drop animation & smooth multi-node transition refs (60fps render-loop driven)
  const knownTagIdsRef = useRef<Set<string>>(new Set());
  const tagsInitializedRef = useRef(false);
  const pinDropAnimsRef = useRef<Map<string, PinDropAnimState>>(new Map());
  const nodeTransitionRef = useRef<NodeTransitionState | null>(null);

  // Stable refs for interactive callbacks so WebGL never tears down on React state changes
  const autoRotateRef = useRef(autoRotate);
  const dropPinModeRef = useRef(dropPinMode);
  const motionBlurEnabledRef = useRef(motionBlurEnabled);
  const onPlaceTagRef = useRef(onPlaceTag);
  const onSelectTagRef = useRef(onSelectTag);
  const onNavigateNodeRef = useRef<((node: SphrNodeItem) => void) | null>(null);
  const initialPosRef = useRef(spaceData.initialPosition || { x: 0, y: 1.6, z: 6.5 });

  useEffect(() => {
    minimapBoundsRef.current = minimapBounds;
  }, [minimapBounds]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    motionBlurEnabledRef.current = motionBlurEnabled;
  }, [motionBlurEnabled]);

  useEffect(() => {
    if (lightingRigRef.current) {
      setLightingRigTarget(lightingRigRef.current, lightingPreset, exposureMultiplier);
    }
  }, [lightingPreset, exposureMultiplier]);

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
    return activeNode?.image || layers.virtualTour.entryPanoramaUrl || null;
  }, [activeNode, layers.virtualTour.entryPanoramaUrl]);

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

    const initialLighting = SPHR_LIGHTING_PRESETS.daylight;
    const backgroundColor = new THREE.Color(initialLighting.backgroundHex);
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = backgroundColor;
    const sceneFog = new THREE.FogExp2(initialLighting.fogHex, initialLighting.fogDensity);
    scene.fog = sceneFog;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 500);
    patchCameraCloneForSparkLod(camera);
    const raycastCamera = createDecoupledRaycastCamera(camera);
    cameraRef.current = camera;
    const initPos = initialPosRef.current;
    camera.position.set(initPos.x, initPos.y, initPos.z);

    // Ensure /splat-sw.js Gaussian Splat LoD asset cache worker is registered in standalone & embed views
    void registerSplatServiceWorker();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialLighting.exposure;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.replaceChildren(renderer.domElement);
    rendererRef.current = renderer;

    // Studio environment map for PBR architectural materials
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = initialLighting.environmentIntensity;
    }
    pmremGenerator.dispose();

    // Post-processing composer for cinematic directional/radial motion blur during multi-node jumps (GPU only)
    let composer: EffectComposer | null = null;
    let motionBlurPass: ShaderPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      motionBlurPass = new ShaderPass(CinematicMotionBlurShader);
      composer.addPass(motionBlurPass);
      composer.addPass(new OutputPass());
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, Math.max(0.8, initPos.y * 0.8), 0);
    controls.minDistance = 0.5;
    controls.maxDistance = 48;
    controls.update();

    // Dynamic Daylight / Sunset / Night architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(
      initialLighting.hemiSkyHex,
      initialLighting.hemiGroundHex,
      initialLighting.hemiIntensity
    );
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(
      initialLighting.keyColorHex,
      initialLighting.keyIntensity
    );
    dirLight.position.set(...initialLighting.keyPosition);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(
      initialLighting.rimColorHex,
      initialLighting.rimIntensity
    );
    rimLight.position.set(...initialLighting.rimPosition);
    scene.add(rimLight);

    const interiorLight = new THREE.PointLight(
      initialLighting.interiorColorHex,
      initialLighting.interiorIntensity,
      28,
      2
    );
    interiorLight.position.set(0, 3.4, 0);
    scene.add(interiorLight);

    const lightingRig = createLightingRigState(
      'daylight',
      hemiLight,
      dirLight,
      rimLight,
      interiorLight,
      sceneFog,
      backgroundColor
    );
    lightingRigRef.current = lightingRig;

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

    const portalsGroup = new THREE.Group();
    portalsGroup.name = 'sphr-node-portals-layer';
    portalsGroupRef.current = portalsGroup;
    scene.add(portalsGroup);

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
      syncDecoupledRaycastCamera(raycastCamera, camera);
      _raycaster.setFromCamera(_pointerNdc, raycastCamera);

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

      // C. Click 3D Room-Link Floor Portal hotspots to trigger smooth camera sweep to linked room
      if (portalsGroup.visible && portalsGroup.children.length > 0) {
        const portalHits = _raycaster.intersectObjects(portalsGroup.children, true);
        if (portalHits.length > 0) {
          let target: THREE.Object3D | null = portalHits[0].object;
          while (target && !target.userData?.targetNode && target.parent) {
            target = target.parent;
          }
          if (target?.userData?.targetNode && onNavigateNodeRef.current) {
            onNavigateNodeRef.current(target.userData.targetNode as SphrNodeItem);
            return;
          }
        }
      }
    };

    const handleControlStart = () => {
      // Never fight manual user camera drag during a scripted multi-node jump
      const activeTr = nodeTransitionRef.current;
      if (activeTr) {
        if (Math.abs(camera.fov - activeTr.baseFov) > 0.01) {
          camera.fov = activeTr.baseFov;
          camera.updateProjectionMatrix();
        }
        const panoMatLocal = panoMesh.material as THREE.MeshBasicMaterial;
        panoMatLocal.opacity = 0.92;
        nodeTransitionRef.current = null;
        setIsTransitioningNode(false);
      }
    };
    controls.addEventListener('start', handleControlStart);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      renderer.setSize(
        Math.max(container.clientWidth, 1),
        Math.max(container.clientHeight, 1)
      );
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Animation & Render loop (with software WebGL pacing per threejs skill)
    let animId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastFrameTime = performance.now();
    let smoothedBlur = 0;
    let smoothedDirX = 0;
    let smoothedDirY = 0;
    _prevCamPos.copy(camera.position);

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
      const dt = Math.max(0.001, Math.min(0.1, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const panoMatLocal = panoMesh.material as THREE.MeshBasicMaterial;
      dampLightingRig(lightingRig, scene, renderer, panoMatLocal, dt);

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current && !nodeTransitionRef.current;
      controls.autoRotateSpeed = 0.8;

      // 3-phase cinematic multi-node camera jump with refined Bézier curve, FOV surge & motion blur
      let targetBlurIntensity = 0;
      let targetDirX = 0;
      let targetDirY = 0;

      const tr = nodeTransitionRef.current;
      if (tr) {
        const rawT = Math.min(1, (now - tr.startTime) / tr.duration);

        // Phase 1: Smooth cubic fade-out of departure photosphere (0.0 -> 0.24)
        if (rawT < 0.24) {
          const fadeOut = rawT / 0.24;
          panoMatLocal.opacity = THREE.MathUtils.lerp(0.92, 0.0, fadeOut * fadeOut * (3 - 2 * fadeOut));
        } else if (rawT < 0.72) {
          panoMatLocal.opacity = 0.0;
        } else {
          // Phase 3: Smooth cubic fade-in of arrival photosphere (0.72 -> 1.0)
          const fadeIn = (rawT - 0.72) / 0.28;
          panoMatLocal.opacity = THREE.MathUtils.lerp(0.0, 0.92, fadeIn * fadeIn * (3 - 2 * fadeIn));
        }

        // Phase 2: Weighted cinematic Bézier camera glide (0.08 -> 0.92)
        if (rawT >= 0.08) {
          const moveT = Math.min(1, (rawT - 0.08) / 0.84);
          const { progress, velocity } = evaluateCameraJumpCurve(moveT);
          const lookSample = evaluateCameraJumpCurve(Math.min(1, moveT * 1.08));

          // Quadratic Bézier path: startPos -> controlPos -> endPos (zero allocation)
          _bezierA.lerpVectors(tr.startPos, tr.controlPos, progress);
          _bezierB.lerpVectors(tr.controlPos, tr.endPos, progress);
          camera.position.lerpVectors(_bezierA, _bezierB, progress);

          // Slightly leading gaze interpolation so camera turns naturally into destination room
          controls.target.lerpVectors(tr.startTarget, tr.endTarget, lookSample.progress);

          // Subtle cinematic optical FOV surge proportional to instantaneous velocity
          if (!tr.reducedMotion && tr.fovSurge > 0) {
            const nextFov = tr.baseFov + velocity * tr.fovSurge;
            if (Math.abs(camera.fov - nextFov) > 0.01) {
              camera.fov = nextFov;
              camera.updateProjectionMatrix();
            }
          }

          // Project camera displacement into screen space for directional + radial shutter blur
          if (motionBlurEnabledRef.current && !tr.reducedMotion) {
            _camDelta.subVectors(camera.position, _prevCamPos);
            _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
            _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
            const sx = _camDelta.dot(_camRight);
            const sy = _camDelta.dot(_camUp);
            const speedMag = Math.hypot(sx, sy);
            if (speedMag > 1e-4) {
              targetDirX = THREE.MathUtils.clamp(sx / speedMag, -1, 1);
              targetDirY = THREE.MathUtils.clamp(sy / speedMag, -1, 1);
            }
            const distScale = THREE.MathUtils.clamp(0.42 + tr.jumpDistance * 0.085, 0.45, 1.0);
            targetBlurIntensity = velocity * distScale;
          }
        }

        // Swap photosphere texture cleanly at midpoint while sphere is invisible
        if (rawT >= 0.48 && !tr.swappedTexture) {
          tr.swappedTexture = true;
          panoMesh.position.set(tr.endPos.x, tr.endPos.y, tr.endPos.z);
          if (tr.preloadedTexture) {
            if (panoMatLocal.map && panoMatLocal.map !== tr.preloadedTexture) {
              panoMatLocal.map.dispose();
            }
            panoMatLocal.map = tr.preloadedTexture;
            panoMatLocal.color.copy(lightingRig.panoTintColor);
            panoMatLocal.needsUpdate = true;
          }
        }

        if (rawT >= 1) {
          panoMatLocal.opacity = 0.92;
          camera.position.copy(tr.endPos);
          controls.target.copy(tr.endTarget);
          if (Math.abs(camera.fov - tr.baseFov) > 0.01) {
            camera.fov = tr.baseFov;
            camera.updateProjectionMatrix();
          }
          nodeTransitionRef.current = null;
          setIsTransitioningNode(false);
        }
      }

      controls.update();
      _prevCamPos.copy(camera.position);

      // Smoothly damp cinematic motion blur shutter envelope (zero harsh snap on start/stop)
      const blurAlpha = 1 - Math.exp(-14 * dt);
      smoothedBlur = THREE.MathUtils.lerp(smoothedBlur, targetBlurIntensity, blurAlpha);
      if (smoothedBlur < 0.0015 && targetBlurIntensity === 0) smoothedBlur = 0;
      smoothedDirX = THREE.MathUtils.lerp(smoothedDirX, targetDirX, blurAlpha);
      smoothedDirY = THREE.MathUtils.lerp(smoothedDirY, targetDirY, blurAlpha);

      splatEngine.tick(camera, false);

      // Update 2D minimap SVG radar gaze cone & position pip directly at 60fps (zero React re-renders)
      if (minimapRadarRef.current) {
        const pt = minimapBoundsRef.current.toSvg(camera.position.x, camera.position.z);
        camera.getWorldDirection(_tmpForward);
        const yawDeg = THREE.MathUtils.radToDeg(Math.atan2(_tmpForward.x, -_tmpForward.z));
        minimapRadarRef.current.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${yawDeg.toFixed(1)})`
        );
        if (minimapHeadingRef.current) {
          const compass = ((Math.round(yawDeg) % 360) + 360) % 360;
          minimapHeadingRef.current.textContent = `${compass}°`;
        }
      }

      // Animate newly dropped pins (y + 0.8 -> targetY with bounce landing) & scale Mattertag billboards
      for (let i = 0; i < tagsGroup.children.length; i++) {
        const tg = tagsGroup.children[i];
        const tagObj = tg.userData.tag as SphrTagItem | undefined;
        if (tagObj) {
          const dropAnim = pinDropAnimsRef.current.get(tagObj.id);
          if (dropAnim) {
            const elapsed = Math.min(1, (now - dropAnim.startTime) / dropAnim.duration);
            const bounce = easeOutBounce(elapsed);
            tg.position.y = THREE.MathUtils.lerp(dropAnim.targetY + 0.8, dropAnim.targetY, bounce);
            if (elapsed >= 1) {
              tg.position.y = dropAnim.targetY;
              pinDropAnimsRef.current.delete(tagObj.id);
            }
          }
        }

        const dist = camera.position.distanceTo(tg.position);
        const sprite = tg.userData.billboardSprite as THREE.Sprite | undefined;
        if (sprite) {
          const scaleFactor = THREE.MathUtils.clamp(dist * 0.14, 0.55, 2.8);
          sprite.scale.set(scaleFactor * 1.9, scaleFactor * 0.54, 1);
          sprite.position.y = THREE.MathUtils.clamp(dist * 0.045, 0.22, 1.0);
        }
      }

      if (!isSoftwareGl && composer && motionBlurPass && smoothedBlur > 0.002) {
        motionBlurPass.uniforms.uIntensity.value = smoothedBlur;
        motionBlurPass.uniforms.uDirection.value.set(smoothedDirX, smoothedDirY);
        motionBlurPass.uniforms.uRadialStrength.value = 0.044 * smoothedBlur;
        motionBlurPass.uniforms.uChromaAmount.value = 0.0034 * smoothedBlur * smoothedBlur;
        motionBlurPass.uniforms.uVignetteAmount.value = 0.24 * smoothedBlur;
        composer.render();
      } else {
        if (isSoftwareGl) {
          renderer.domElement.style.filter =
            smoothedBlur > 0.01 ? `blur(${(smoothedBlur * 2.2).toFixed(2)}px)` : '';
        }
        renderer.render(scene, camera);
      }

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
      if (composer) {
        composer.setSize(nw, nh);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposeObject3DTree(meshGroup);
      disposeObject3DTree(tagsGroup);
      disposeObject3DTree(portalsGroup);
      panoGeo.dispose();
      panoMat.map?.dispose();
      panoMat.dispose();
      envTarget.dispose();
      composer?.dispose();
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
      portalsGroupRef.current = null;
      panoMeshRef.current = null;
      modelLoaderRef.current = null;
      lightingRigRef.current = null;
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

  // 4. Sync 360° Equirectangular Panorama Texture on Sphere (skipped mid-transition so cross-fade controls swap)
  useEffect(() => {
    const panoMesh = panoMeshRef.current;
    if (!panoMesh || nodeTransitionRef.current) return;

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
        if (lightingRigRef.current) {
          mat.color.copy(lightingRigRef.current.panoTintColor);
        } else {
          mat.color.setHex(0xffffff);
        }
        mat.needsUpdate = true;
      },
      undefined,
      () => {}
    );

    return () => {
      cancelled = true;
    };
  }, [activeNodePanoramaUrl, sceneReadyTick]);

  // 5. Sync Interactive 3D Mattertag Billboard Markers (zero camera reset + elastic drop animation on new pins)
  useEffect(() => {
    const tagsGroup = tagsGroupRef.current;
    const renderer = rendererRef.current;
    if (!tagsGroup || !renderer) return;

    // On first sync, seed knownTagIds so initial pre-existing tags sit immediately at rest
    if (!tagsInitializedRef.current) {
      tagsList.forEach((t) => knownTagIdsRef.current.add(t.id));
      tagsInitializedRef.current = true;
    }

    // Prune deleted tag IDs from known/anim tracking
    const currentIdSet = new Set(tagsList.map((t) => t.id));
    Array.from(knownTagIdsRef.current).forEach((id) => {
      if (!currentIdSet.has(id)) {
        knownTagIdsRef.current.delete(id);
        pinDropAnimsRef.current.delete(id);
      }
    });

    // Dispose previous markers cleanly
    while (tagsGroup.children.length > 0) {
      const child = tagsGroup.children[0];
      tagsGroup.remove(child);
      disposeObject3DTree(child);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const now = performance.now();

    tagsList.forEach((tag, idx) => {
      const isSelected = tag.id === effectiveSelectedTagId;
      const isNewPin = !knownTagIdsRef.current.has(tag.id);
      if (isNewPin) {
        knownTagIdsRef.current.add(tag.id);
        pinDropAnimsRef.current.set(tag.id, {
          targetY: tag.position[1],
          startTime: now,
          duration: 680,
        });
      }

      const activeAnim = pinDropAnimsRef.current.get(tag.id);
      let startY = tag.position[1];
      if (activeAnim) {
        activeAnim.targetY = tag.position[1];
        const elapsed = Math.min(1, (now - activeAnim.startTime) / activeAnim.duration);
        if (elapsed >= 1) {
          pinDropAnimsRef.current.delete(tag.id);
        } else {
          startY = THREE.MathUtils.lerp(activeAnim.targetY + 0.8, activeAnim.targetY, easeOutBounce(elapsed));
        }
      }

      const tagGroup = new THREE.Group();
      tagGroup.position.set(tag.position[0], startY, tag.position[2]);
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

      applySpatialOverlayAlwaysOnTop(
        tagGroup,
        isSelected ? SPATIAL_UI_RENDER_ORDER + 20 : SPATIAL_UI_RENDER_ORDER + 10
      );
      tagsGroup.add(tagGroup);
    });
  }, [tagsList, effectiveSelectedTagId, sceneReadyTick]);

  // 5b. Sync 3D Floor Portal Markers for Active Node's Linked Rooms (click-to-sweep in scene)
  useEffect(() => {
    const portalsGroup = portalsGroupRef.current;
    if (!portalsGroup) return;

    while (portalsGroup.children.length > 0) {
      const child = portalsGroup.children[0];
      portalsGroup.remove(child);
      disposeObject3DTree(child);
    }

    activeNodeLinks.forEach(({ target }) => {
      const portalGroup = new THREE.Group();
      const yPos = (target.floorY ?? 0) + 0.04;
      portalGroup.position.set(target.position.x, yPos, target.position.z);
      portalGroup.userData = { targetNode: target };

      const outerRingGeo = new THREE.RingGeometry(0.28, 0.36, 36);
      const outerRingMat = new THREE.MeshBasicMaterial({
        color: 0x63d7e8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.userData = { targetNode: target };
      portalGroup.add(outerRing);

      const innerDiscGeo = new THREE.CircleGeometry(0.22, 32);
      const innerDiscMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const innerDisc = new THREE.Mesh(innerDiscGeo, innerDiscMat);
      innerDisc.rotation.x = -Math.PI / 2;
      innerDisc.position.y = 0.005;
      innerDisc.userData = { targetNode: target };
      portalGroup.add(innerDisc);

      applySpatialOverlayAlwaysOnTop(portalGroup, SPATIAL_UI_RENDER_ORDER);
      portalsGroup.add(portalGroup);
    });
  }, [activeNodeLinks, sceneReadyTick]);

  // 6. Synchronize Layer Visibility
  useEffect(() => {
    if (meshGroupRef.current) meshGroupRef.current.visible = visibleLayers.mesh;
    if (splatEngineRef.current) {
      void splatEngineRef.current.setVisible(visibleLayers.splats && Boolean(layers.vizsplat.primarySplatUrl));
    }
    if (panoMeshRef.current) panoMeshRef.current.visible = visibleLayers.nodes;
    if (portalsGroupRef.current) portalsGroupRef.current.visible = visibleLayers.nodes;
    if (tagsGroupRef.current) tagsGroupRef.current.visible = visibleLayers.tags;
  }, [visibleLayers, layers.vizsplat.primarySplatUrl]);

  // Smooth multi-node camera jump: refined cubic-Bézier flight arc + cinematic motion blur + photosphere cross-fade
  const handleSelectNode = useCallback((node: SphrNodeItem) => {
    setActiveNodeUuid(node.uuid);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const startPos = cam.position.clone();
    const endPos = new THREE.Vector3(node.position.x, node.position.y, node.position.z);
    const startTarget = ctrl.target.clone();
    const endTarget = node.lookAt
      ? new THREE.Vector3(node.lookAt.x, node.lookAt.y, node.lookAt.z)
      : new THREE.Vector3(node.position.x, node.position.y, node.position.z - 2);

    const dist = startPos.distanceTo(endPos);
    const arcLift = dist > 1.5 ? Math.min(0.85, dist * 0.085) : 0;

    // Build curved quadratic Bézier control point with gentle upward arc & lateral glide
    const midPos = startPos.clone().lerp(endPos, 0.5);
    const travelDir = endPos.clone().sub(startPos);
    const lateralBank = dist > 3 ? Math.min(0.45, dist * 0.04) : 0;
    const lateralVec = new THREE.Vector3(-travelDir.z, 0, travelDir.x);
    if (lateralVec.lengthSq() > 1e-4) {
      lateralVec.normalize().multiplyScalar(lateralBank);
    }
    const controlPos = midPos.add(lateralVec);
    controlPos.y += arcLift;

    const prevBaseFov = nodeTransitionRef.current?.baseFov ?? 50;
    const duration = reducedMotion
      ? 320
      : dist > 0.25
        ? Math.round(THREE.MathUtils.clamp(920 + dist * 26, 980, 1480))
        : 480;

    const transition: NodeTransitionState = {
      startTime: performance.now(),
      duration,
      startPos,
      controlPos,
      endPos,
      startTarget,
      endTarget,
      targetNode: node,
      preloadedTexture: null,
      swappedTexture: false,
      baseFov: prevBaseFov,
      fovSurge: dist > 0.8 ? THREE.MathUtils.clamp(dist * 0.45, 2.2, 5.2) : 1.2,
      jumpDistance: dist,
      reducedMotion,
    };

    // Preload destination equirectangular panorama texture immediately while fading out
    if (node.image) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        node.image,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          transition.preloadedTexture = tex;
          // If transition already passed midpoint, apply immediately with active lighting tint
          if (transition.swappedTexture && panoMeshRef.current) {
            const mat = panoMeshRef.current.material as THREE.MeshBasicMaterial;
            if (mat.map && mat.map !== tex) mat.map.dispose();
            mat.map = tex;
            if (lightingRigRef.current) {
              mat.color.copy(lightingRigRef.current.panoTintColor);
            } else {
              mat.color.setHex(0xffffff);
            }
            mat.needsUpdate = true;
          }
        },
        undefined,
        () => {}
      );
    }

    nodeTransitionRef.current = transition;
    setIsTransitioningNode(true);
  }, []);

  useEffect(() => {
    onNavigateNodeRef.current = handleSelectNode;
  }, [handleSelectNode]);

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
      data-sphr-embed-root={isEmbedded ? 'true' : undefined}
      className={`${
        isEmbedded
          ? 'fixed inset-0 w-screen h-screen m-0 p-0'
          : `relative w-full ${editorMode ? 'h-full' : 'h-screen'}`
      } bg-[#0A0D10] text-[#F3F0E9] overflow-hidden select-none ${isEmbedded ? '' : className}`}
    >
      {/* WebGL Spatial Viewport Container */}
      <div
        ref={containerRef}
        className={`absolute inset-0 z-0 touch-none ${dropPinMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Optional Passcode Gate for Password-Protected Client Experiences */}
      {requiresPasscode && !passcodeUnlocked && (
        <div className="absolute inset-0 z-50 bg-[#0A0D10]/96 flex items-center justify-center p-4">
          <form
            onSubmit={handleUnlockSubmit}
            className="max-w-sm w-full rounded-2xl bg-[#10141A] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#63D7E8]/15 border border-[#63D7E8]/35 flex items-center justify-center text-[#63D7E8]">
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-mono text-[#63D7E8] uppercase tracking-wider">
                  Protected Client Space
                </p>
                <h2 className="text-sm font-semibold text-white truncate">{sphrConfig.space.title}</h2>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono text-neutral-400 block">Access Passcode</label>
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode to view space"
                autoFocus
                required
                className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 focus:border-[#63D7E8] focus:outline-none text-sm text-white font-mono"
              />
              {passcodeError && (
                <p className="text-[11px] font-mono text-rose-400">{passcodeError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyingPasscode}
              className="w-full py-2.5 rounded-xl bg-[#63D7E8] hover:bg-[#82E2F0] disabled:opacity-60 text-[#0A0D10] text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              {verifyingPasscode ? 'Verifying…' : 'Unlock Space'}
            </button>
          </form>
        </div>
      )}

      {/* Top Floating HUD: Space Header & Action Pills (hidden in compact editorMode & ?embed=true) */}
      {!editorMode && !isEmbedded && (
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
                  <span>SPHR World · {(sphrConfig.space?.type || 'webxr').toUpperCase()}</span>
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

      {/* Editor Viewport Floating Badge for Selected Pin with Direct Delete */}
      {editorMode && selectedTag && (
        <div className="absolute top-14 left-3 z-30 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#10141A]/96 border border-[#63D7E8]/50 shadow-2xl max-w-sm">
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-[#63D7E8] uppercase tracking-wider">
              Selected Pin · [{selectedTag.position.map((v) => v.toFixed(2)).join(', ')}]
            </div>
            <div className="text-xs font-semibold text-white truncate">
              {selectedTag.title || 'New Tag'}
            </div>
          </div>
          {onDeleteTag && (
            <button
              type="button"
              onClick={() => onDeleteTag(selectedTag.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/50 text-rose-300 text-[11px] font-mono font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCloseTagCard}
            aria-label="Clear pin selection"
            className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Selected 3D Mattertag Popover Card (Public & Embed Viewer) */}
      {selectedTag && !editorMode && (
        <div className={`absolute ${isEmbedded ? 'top-4' : 'top-24'} left-4 z-30 max-w-xs w-full p-4 rounded-xl bg-[#10141A]/96 border border-[#63D7E8]/40 shadow-2xl space-y-2.5`}>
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

      {/* Interactive Architectural 2D Minimap & 60fps Radar Gaze Cone */}
      <aside
        aria-label="2D Architectural Minimap"
        className={`absolute z-20 ${
          editorMode
            ? 'bottom-16 right-3'
            : isEmbedded
              ? 'top-3 right-3'
              : 'top-20 right-4'
        }`}
      >
        {showMinimap ? (
          <div className="w-[200px] rounded-xl bg-[#0D1218]/94 border border-white/15 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10 bg-[#10141A]">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#63D7E8] font-semibold">
                <MapIcon className="w-3 h-3" />
                <span>FLOOR RADAR</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  ref={minimapHeadingRef}
                  className="text-[10px] font-mono text-neutral-400 tabular-nums"
                >
                  0°
                </span>
                <button
                  type="button"
                  onClick={() => setShowMinimap(false)}
                  aria-label="Collapse minimap"
                  className="text-neutral-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="p-2 relative">
              <svg
                viewBox={`0 0 ${minimapBounds.size} ${minimapBounds.size}`}
                className="w-full h-[170px] rounded-lg bg-[#080B0F] border border-white/10 block"
              >
                <defs>
                  <radialGradient id="sphr-radar-cone" cx="50%" cy="100%" r="100%">
                    <stop offset="0%" stopColor="#63D7E8" stopOpacity="0.58" />
                    <stop offset="100%" stopColor="#63D7E8" stopOpacity="0.04" />
                  </radialGradient>
                </defs>

                {/* Architectural grid */}
                {[36, 72, 108, 144].map((pos) => (
                  <g key={pos} stroke="rgba(255,255,255,0.06)" strokeWidth="0.75">
                    <line x1={pos} y1="0" x2={pos} y2={minimapBounds.size} />
                    <line x1="0" y1={pos} x2={minimapBounds.size} y2={pos} />
                  </g>
                ))}

                {/* Compass North marker */}
                <text
                  x={minimapBounds.size / 2}
                  y="11"
                  textAnchor="middle"
                  fill="rgba(99,215,232,0.55)"
                  fontSize="8"
                  fontFamily="ui-monospace, monospace"
                >
                  N
                </text>

                {/* Room-to-room authored link corridors */}
                {nodesList.map((node) => {
                  const fromPt = minimapBounds.toSvg(node.position.x, node.position.z);
                  return (node.links || []).map((lnk) => {
                    const target = nodesList.find((n) => n.uuid === lnk.targetUuid);
                    if (!target) return null;
                    const toPt = minimapBounds.toSvg(target.position.x, target.position.z);
                    return (
                      <line
                        key={`${node.uuid}-${lnk.id}`}
                        x1={fromPt.x}
                        y1={fromPt.y}
                        x2={toPt.x}
                        y2={toPt.y}
                        stroke="rgba(99,215,232,0.4)"
                        strokeWidth="1.4"
                        strokeDasharray="3 3"
                      />
                    );
                  });
                })}

                {/* Mattertag micro-markers */}
                {tagsList.map((tag) => {
                  const pt = minimapBounds.toSvg(tag.position[0], tag.position[2]);
                  const isSel = tag.id === effectiveSelectedTagId;
                  return (
                    <circle
                      key={tag.id}
                      cx={pt.x}
                      cy={pt.y}
                      r={isSel ? 3.6 : 2.4}
                      fill={isSel ? '#FFFFFF' : '#F59E0B'}
                      opacity={0.9}
                      onClick={() => {
                        setInternalSelectedTagId(tag.id);
                        onSelectTag?.(tag);
                      }}
                      className="cursor-pointer"
                    >
                      <title>{tag.title}</title>
                    </circle>
                  );
                })}

                {/* Dynamic 60fps Camera Radar Gaze Cone + Position Pip */}
                <g ref={minimapRadarRef} transform="translate(90, 90) rotate(0)" pointerEvents="none">
                  <path
                    d="M 0 0 L -21 -44 A 49 49 0 0 1 21 -44 Z"
                    fill="url(#sphr-radar-cone)"
                  />
                  <line x1="0" y1="0" x2="0" y2="-36" stroke="#63D7E8" strokeWidth="1" strokeOpacity="0.7" />
                  <circle cx="0" cy="0" r="4.5" fill="#63D7E8" stroke="#0A0D10" strokeWidth="1.6" />
                </g>

                {/* Clickable Tour Node Pins */}
                {nodesList.map((node) => {
                  const pt = minimapBounds.toSvg(node.position.x, node.position.z);
                  const isActive = node.uuid === activeNode?.uuid;
                  return (
                    <g
                      key={node.uuid}
                      onClick={() => handleSelectNode(node)}
                      className="cursor-pointer"
                    >
                      <title>{`Navigate to ${node.title || node.uuid}`}</title>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 7.5 : 5.5}
                        fill={isActive ? 'rgba(99,215,232,0.22)' : 'rgba(255,255,255,0.08)'}
                        stroke={isActive ? '#63D7E8' : 'rgba(255,255,255,0.5)'}
                        strokeWidth={isActive ? 1.6 : 1.1}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 3 : 2.3}
                        fill={isActive ? '#FFFFFF' : '#63D7E8'}
                      />
                    </g>
                  );
                })}
              </svg>

              {isTransitioningNode && (
                <div className="mt-1.5 text-[10px] font-mono text-[#63D7E8] text-center truncate">
                  Sweeping to {activeNode?.title || 'Node'}…
                </div>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowMinimap(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0D1218]/92 border border-white/15 hover:border-[#63D7E8]/60 text-[11px] font-mono text-[#63D7E8] cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Radar</span>
          </button>
        )}
      </aside>

      {/* Bottom Floating Control Dock */}
      <footer
        className={`absolute ${isEmbedded ? 'bottom-2.5 px-2.5' : 'bottom-4 px-4'} inset-x-0 z-20 pointer-events-none`}
      >
        <div className="max-w-[1200px] mx-auto flex flex-col gap-2">
          {/* Linked-Room Quick Portals for Active Node */}
          {activeNodeLinks.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {activeNodeLinks.map(({ link, target }) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleSelectNode(target)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10141A]/94 border border-[#63D7E8]/45 hover:bg-[#63D7E8] hover:text-[#0A0D10] text-[#63D7E8] text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                >
                  <span>{link.label || target.title || target.uuid}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {/* Expandable Lighting & Motion Fine-Tuning Popover (Zero Center Viewport Occlusion) */}
          {showLightingControls && (
            <div
              role="region"
              aria-label="Lighting and camera transition settings"
              className="pointer-events-auto self-end w-full max-w-xs rounded-xl bg-[#0D1218]/96 border border-white/15 p-3.5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">Lighting &amp; Atmosphere</div>
                  <div className="text-[11px] font-mono text-neutral-400 tabular-nums">
                    {SPHR_LIGHTING_PRESETS[lightingPreset].label} · {SPHR_LIGHTING_PRESETS[lightingPreset].kelvin}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLightingControls(false)}
                  aria-label="Close lighting settings"
                  className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-neutral-400 leading-relaxed">
                {SPHR_LIGHTING_PRESETS[lightingPreset].description}
              </p>

              {/* Exposure Trim Slider */}
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <label htmlFor="sphr-exposure-slider" className="text-neutral-300">
                    Exposure
                  </label>
                  <span className="text-[#63D7E8] tabular-nums">
                    {(SPHR_LIGHTING_PRESETS[lightingPreset].exposure * exposureMultiplier).toFixed(2)} EV
                  </span>
                </div>
                <input
                  id="sphr-exposure-slider"
                  type="range"
                  min={0.7}
                  max={1.35}
                  step={0.05}
                  value={exposureMultiplier}
                  onChange={(e) => setExposureMultiplier(parseFloat(e.target.value))}
                  className="w-full accent-[#63D7E8] cursor-pointer"
                />
              </div>

              {/* Cinematic Jump Motion Blur Toggle */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-neutral-300">
                  <Wind className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
                  <span>Jump Motion Blur</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={motionBlurEnabled}
                  onClick={() => setMotionBlurEnabled((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    motionBlurEnabled
                      ? 'bg-[#63D7E8] text-[#0A0D10]'
                      : 'bg-white/10 text-neutral-400 hover:text-white'
                  }`}
                >
                  {motionBlurEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-center justify-between gap-2.5">
            {/* Waypoint / Node Navigator */}
            {nodesList.length > 0 && (
              <nav
                aria-label="Space viewpoints"
                className="pointer-events-auto flex items-center gap-1.5 p-1 rounded-xl bg-[#0D1218]/94 border border-white/10 overflow-x-auto max-w-full"
              >
                <div className="px-2 text-[10px] font-mono text-[#63D7E8] uppercase shrink-0">Nodes</div>
                {nodesList.map((node) => {
                  const isActive = node.uuid === activeNode?.uuid;
                  return (
                    <button
                      key={node.uuid}
                      type="button"
                      onClick={() => handleSelectNode(node)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              {/* Lighting Preset Control Panel (Daylight / Sunset / Night) */}
              <div
                role="group"
                aria-label="Lighting presets"
                className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1218]/94 border border-white/10"
              >
                {SPHR_LIGHTING_PRESET_ORDER.map((presetId) => {
                  const preset = SPHR_LIGHTING_PRESETS[presetId];
                  const isActive = lightingPreset === presetId;
                  const Icon =
                    presetId === 'daylight' ? Sun : presetId === 'sunset' ? Sunset : Moon;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setLightingPreset(presetId)}
                      title={`${preset.label} lighting (${preset.kelvin})`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? presetId === 'sunset'
                            ? 'bg-amber-400 text-[#0A0D10] font-semibold'
                            : presetId === 'night'
                              ? 'bg-indigo-400 text-[#0A0D10] font-semibold'
                              : 'bg-[#63D7E8] text-[#0A0D10] font-semibold'
                          : 'text-neutral-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowLightingControls((prev) => !prev)}
                  aria-label="Toggle lighting and motion blur settings"
                  aria-expanded={showLightingControls}
                  title="Exposure & Motion Blur Settings"
                  className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                    showLightingControls
                      ? 'bg-white/15 text-[#63D7E8]'
                      : 'text-neutral-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Layer Visibility & Camera Controls */}
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0D1218]/94 border border-white/10">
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
          </div>
        </div>
      </footer>

      {/* Slide-Over Spec & SPHR Layer Drawer */}
      {showDetails && !editorMode && !isEmbedded && (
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
                <span className="text-[#63D7E8] uppercase">{sphrConfig.space?.type || 'webxr'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Mesh Asset</span>
                <span className="text-white truncate">{sphrConfig.space?.mesh || 'None'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Splats Registered</span>
                <span className="text-white">
                  {spaceData.splats?.length || 0}
                  {activeSplatCount > 0 ? ` (${activeSplatCount.toLocaleString()} pts)` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400">Node Viewpoints</span>
                <span className="text-white">{spaceData.nodes?.length || 0}</span>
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
              href="/xr-world/virtual-tour/tour-builder"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#63D7E8] text-[#0A0D10] font-mono font-semibold text-xs hover:bg-[#82E2F0] transition-colors"
            >
              <span>Open in VR Tour Builder</span>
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
