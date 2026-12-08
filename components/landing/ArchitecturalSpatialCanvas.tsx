'use client';

import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { RotateCcw, Sun, Moon, Layers, ChevronDown, ChevronUp, Move3d } from 'lucide-react';
import { type VRSceneLayerMode } from '@/lib/spatial-assets';
import { type SphrSpaceConfig, extractSphrDisciplineLayers } from '@/lib/xr/bootstrap';
import {
  VizSplatEngine,
  SPATIAL_UI_RENDER_ORDER,
  applySpatialOverlayAlwaysOnTop,
  createDecoupledRaycastCamera,
  patchCameraCloneForSparkLod,
  syncDecoupledRaycastCamera,
  type SplatLodTier,
} from '@/lib/xr/gaussian-splat-engine';
import {
  SpatialArchitecturalHud,
  SpatialGrabbableManager,
  type ArchitecturalFinishVariant,
} from '@/lib/xr/iwsdk-spatial-ui';
import { MultiFormatSpatialModelLoader } from '@/lib/xr/spatial-model-loader';
import { clampTextureToMaxGpuSize } from '@/lib/xr/texture-clamp';

import {
  CAMERA_PRESETS,
  VR_WAYPOINTS,
  type CameraPresetKey,
  type VRWaypoint,
} from '@/lib/xr/landing-presets';

export type { VRSceneLayerMode, ArchitecturalFinishVariant, CameraPresetKey, VRWaypoint };
export { CAMERA_PRESETS, VR_WAYPOINTS };
export type SpatialLightingMode = 'twilight' | 'golden' | 'clay';
export type SpatialRenderMode = 'architectural' | 'ar-sim' | 'vr' | 'splat';
export type VRNavMode = 'teleport' | 'free-fly';
export type VREyeLevel = 'standing' | 'seated';
export type ARScaleMode = 'tabletop' | 'full-scale';

interface WebXRHitTestSourceLike {
  cancel?: () => void;
}

interface WebXRHitTestResultLike {
  getPose: (baseSpace: XRReferenceSpace) => { transform: { matrix: Float32Array } } | null;
}

interface WebXRFrameLike {
  getHitTestResults?: (source: WebXRHitTestSourceLike) => WebXRHitTestResultLike[];
}

interface WebXRSessionInitLike {
  requiredFeatures?: string[];
  optionalFeatures?: string[];
  domOverlay?: { root: HTMLElement };
}

// VR_WAYPOINTS imported and re-exported from @/lib/xr/landing-presets

export interface SpatialViewportHandle {
  setLightingMode: (mode: SpatialLightingMode) => void;
  setFinishVariant: (variant: ArchitecturalFinishVariant) => void;
  goToPreset: (preset: CameraPresetKey) => void;
  teleportToWaypoint: (waypointId: string) => void;
  setVrNavMode: (mode: VRNavMode) => void;
  setVrEyeLevel: (level: VREyeLevel) => void;
  setVrLayerMode: (mode: VRSceneLayerMode) => void;
  setArScaleMode: (mode: ARScaleMode) => void;
  loadModelUrl: (url: string, label?: string) => Promise<{ ok: boolean; triangles: number; error?: string }>;
  resetToProceduralModel: () => void;
  loadSplatUrl: (
    url: string,
    label?: string
  ) => Promise<{ ok: boolean; splatCount: number; format: string; error?: string }>;
  resetSplatScene: () => Promise<void>;
  loadPanoramaUrl: (url: string) => void;
  loadSphrSpace: (
    config: SphrSpaceConfig
  ) => Promise<{ ok: boolean; loadedLayers: string[]; error?: string }>;
  launchWebXRSession: () => Promise<'started' | 'unsupported' | 'error'>;
  endWebXRSession: () => Promise<void>;
  launchWebXRARSession: (overlayRoot?: HTMLElement | null) => Promise<'started' | 'unsupported' | 'error'>;
  endWebXRARSession: () => Promise<void>;
  setSplatBudget: (budget: number) => void;
  setSplatScale: (scale: number) => void;
  setPointCloudMode: (enabled: boolean) => void;
  setSplatAntialiasing: (aa: number) => void;
  setHybridSplatMesh: (enabled: boolean) => void;
  triggerSplatFlyIn: () => void;
  pairColliderMeshUrl: (url: string) => Promise<{ ok: boolean; meshCount: number }>;
  resetSceneAll: () => void;
  zoomBy: (factor: number) => void;
  setFov: (fov: number) => void;
  recenter: () => void;
}

export interface SpatialRuntimeTelemetry {
  fps: number;
  frameTimeMs: number;
  webgl2: boolean;
  webgpuSupported: boolean;
  isSoftwareGl: boolean;
  activeSplatCount: number;
  assetsLoaded: boolean;
  assetLoadProgress: number | null;
  vrHeadsetSupported: boolean;
  vrSessionActive: boolean;
  vrLayerMode: VRSceneLayerMode;
  finishVariant: ArchitecturalFinishVariant;
  cameraYawDeg: number;
  importedModelLabel: string | null;
  importedSplatLabel: string | null;
  panoramaReady: boolean;
  arSupported: boolean;
  arSessionActive: boolean;
  arSurfaceDetected: boolean;
  arModelPlaced: boolean;
  splatLodTier?: SplatLodTier;
  splatLodRenderScale?: number;
  splatCacheHit?: boolean;
  colliderPaired?: boolean;
  colliderMeshCount?: number;
  hybridSplatMesh?: boolean;
  cameraCloneActive?: boolean;
}

export interface ArchitecturalSpatialCanvasProps {
  className?: string;
  compact?: boolean;
  initialMode?: SpatialLightingMode;
  renderMode?: SpatialRenderMode;
  arScaleMode?: ARScaleMode;
  vrNavMode?: VRNavMode;
  vrEyeLevel?: VREyeLevel;
  vrLayerMode?: VRSceneLayerMode;
  activeTourNodeId?: string;
  panoramaUrl?: string;
  gyroEnabled?: boolean;
  showOrbitLines?: boolean;
  fov?: number;
  splatBudget?: number;
  splatScale?: number;
  pointCloudMode?: boolean;
  splatAntialiasing?: number;
  hideInternalDock?: boolean;
  interactive?: boolean;
  fallbackImage?: string;
  title?: string;
  onTelemetry?: (metrics: SpatialRuntimeTelemetry) => void;
  onWaypointChange?: (waypointId: string) => void;
  onLightingCycle?: (mode: SpatialLightingMode) => void;
  onFinishChange?: (variant: ArchitecturalFinishVariant) => void;
}

// CAMERA_PRESETS imported and re-exported from @/lib/xr/landing-presets

const DEFAULT_SPLAT_URL = '/splats/pavilion-site.spz';
const DEFAULT_COLLIDER_GLB_URL = '/models/nordic-pavilion.glb';

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _zoomDir = new THREE.Vector3();
const _moveForward = new THREE.Vector3();
const _moveRight = new THREE.Vector3();
const _moveDelta = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _pointerNdc = new THREE.Vector2();
const _arcStart = new THREE.Vector3();
const _arcMid = new THREE.Vector3();
const _arcPoint = new THREE.Vector3();
const _hitPos = new THREE.Vector3();
const _hitQuat = new THREE.Quaternion();
const _hitScale = new THREE.Vector3();
const _hitEuler = new THREE.Euler();
const _xrTempMatrix = new THREE.Matrix4();
const _xrRayOrigin = new THREE.Vector3();
const _xrRayDir = new THREE.Vector3();
const _xrTeleportTarget = new THREE.Vector3();
const _yawDir = new THREE.Vector3();
const _colliderNormalMatrix = new THREE.Matrix3();
const _colliderWorldNormal = new THREE.Vector3();

function detectWebGLInfo(): { isSoftwareGl: boolean; webgl2: boolean; webgpuSupported: boolean } {
  const webgpuSupported = typeof navigator !== 'undefined' && 'gpu' in navigator;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl2 = probeCanvas.getContext('webgl2');
    const gl = gl2 || probeCanvas.getContext('webgl');
    if (!gl) return { isSoftwareGl: true, webgl2: false, webgpuSupported };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
      webgl2: Boolean(gl2),
      webgpuSupported,
    };
  } catch {
    return { isSoftwareGl: true, webgl2: false, webgpuSupported };
  }
}

function createConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7f8488';
    ctx.fillRect(0, 0, 512, 512);
    const plankHeight = 32;
    for (let y = 0; y < 512; y += plankHeight) {
      const shade = 118 + ((y * 7) % 18);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
      ctx.fillRect(0, y, 512, plankHeight - 1);
      ctx.fillStyle = 'rgba(20, 24, 28, 0.22)';
      ctx.fillRect(0, y + plankHeight - 1, 512, 1.5);
    }
    for (let i = 0; i < 1600; i++) {
      const x = (i * 197) % 512;
      const y = (i * 353) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = 'rgba(24, 28, 32, 0.35)';
    for (let y = 16; y < 512; y += 64) {
      for (let x = 48; x < 512; x += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 24, 128, 128, 124);
    grad.addColorStop(0, 'rgba(6, 9, 12, 0.72)');
    grad.addColorStop(0.55, 'rgba(6, 9, 12, 0.32)');
    grad.addColorStop(1, 'rgba(6, 9, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTwilightSkyDome(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = new THREE.SphereGeometry(96, 32, 20);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: { value: new THREE.Color('#060a14') },
      uMidColor: { value: new THREE.Color('#0f1d34') },
      uHorizonColor: { value: new THREE.Color('#1d3a54') },
      uGroundColor: { value: new THREE.Color('#0a101d') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = mix(uGroundColor, uHorizonColor, smoothstep(-0.18, 0.04, h));
        col = mix(col, uMidColor, smoothstep(0.03, 0.28, h));
        col = mix(col, uZenithColor, smoothstep(0.24, 0.78, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = -10;
  return { mesh, material };
}

function createHumanScaleReference(): { group: THREE.Group; materials: THREE.Material[] } {
  // Architectural 1:1 human scale wireframe silhouette (1.75m total height, 1.60m eye line)
  const group = new THREE.Group();
  const wireMat = new THREE.LineBasicMaterial({
    color: '#00e5ff',
    transparent: true,
    opacity: 0.72,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#00e5ff',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });

  const addWirePart = (geo: THREE.BufferGeometry, y: number, x = 0) => {
    const edges = new THREE.EdgesGeometry(geo, 16);
    const lines = new THREE.LineSegments(edges, wireMat);
    lines.position.set(x, y, 0);
    group.add(lines);

    const ghost = new THREE.Mesh(geo, coreMat);
    ghost.position.set(x, y, 0);
    group.add(ghost);
  };

  // Footplate scale ring (0.0m)
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.42, 32), ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.01;
  group.add(baseRing);

  // Legs (0.0m -> 0.88m)
  addWirePart(new THREE.CylinderGeometry(0.065, 0.055, 0.88, 8), 0.44, -0.11);
  addWirePart(new THREE.CylinderGeometry(0.065, 0.055, 0.88, 8), 0.44, 0.11);

  // Torso (0.88m -> 1.46m)
  addWirePart(new THREE.CylinderGeometry(0.19, 0.14, 0.58, 10), 1.17, 0);

  // Head (center 1.62m -> 1.75m crown, eye line 1.60m)
  addWirePart(new THREE.IcosahedronGeometry(0.115, 1), 1.62, 0);

  // 1.60m eye-level calibration halo & vertical height rod (1.75m)
  const eyeHalo = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.285, 32), ringMat);
  eyeHalo.rotation.x = -Math.PI / 2;
  eyeHalo.position.y = 1.6;
  group.add(eyeHalo);

  const rodPts = [
    new THREE.Vector3(0.45, 0, 0),
    new THREE.Vector3(0.45, 1.75, 0),
    new THREE.Vector3(0.36, 1.75, 0),
    new THREE.Vector3(0.54, 1.75, 0),
    new THREE.Vector3(0.45, 1.6, 0),
    new THREE.Vector3(0.35, 1.6, 0),
  ];
  const rodGeo = new THREE.BufferGeometry().setFromPoints(rodPts);
  const rodLines = new THREE.LineSegments(rodGeo, wireMat);
  group.add(rodLines);

  group.position.set(2.9, 0.45, 2.35);
  return { group, materials: [wireMat, ringMat, coreMat] };
}

const ArchitecturalSpatialCanvas = forwardRef<SpatialViewportHandle, ArchitecturalSpatialCanvasProps>(
  function ArchitecturalSpatialCanvas(
    {
      className = '',
      compact = false,
      initialMode = 'twilight',
      renderMode = 'architectural',
      arScaleMode = 'tabletop',
      vrNavMode = 'teleport',
      vrEyeLevel = 'standing',
      vrLayerMode = 'geometry-3d',
      activeTourNodeId = 'salon',
      panoramaUrl = '/images/viztr/xr-virtual-tour.jpg',
      gyroEnabled = false,
      showOrbitLines = false,
      fov = 42,
      splatBudget = 200000,
      splatScale = 1.0,
      pointCloudMode = false,
      splatAntialiasing = 0.35,
      hideInternalDock = false,
      interactive = true,
      fallbackImage = '/images/viztr/hero-pavilion.jpg',
      title = 'Nordic Cliffside Pavilion · Real-Time WebGL',
      onTelemetry,
      onWaypointChange,
      onLightingCycle,
      onFinishChange,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [lightingMode, setLightingMode] = useState<SpatialLightingMode>(initialMode);
    const [activePreset, setActivePreset] = useState<CameraPresetKey>('hero');
    const [dockCollapsed, setDockCollapsed] = useState(false);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const onTelemetryRef = useRef(onTelemetry);
    onTelemetryRef.current = onTelemetry;
    const onWaypointChangeRef = useRef(onWaypointChange);
    onWaypointChangeRef.current = onWaypointChange;
    const onLightingCycleRef = useRef(onLightingCycle);
    onLightingCycleRef.current = onLightingCycle;
    const onFinishChangeRef = useRef(onFinishChange);
    onFinishChangeRef.current = onFinishChange;

    const controlsApiRef = useRef<{
      setMode: (mode: SpatialLightingMode) => void;
      setFinishVariant: (variant: ArchitecturalFinishVariant) => void;
      setRenderMode: (mode: SpatialRenderMode, force?: boolean) => void;
      setVrNavMode: (mode: VRNavMode) => void;
      setVrEyeLevel: (level: VREyeLevel) => void;
      setVrLayerMode: (mode: VRSceneLayerMode) => void;
      setArScaleMode: (mode: ARScaleMode) => void;
      setGyroEnabled: (enabled: boolean) => void;
      setInteractive: (enabled: boolean) => void;
      loadModelUrl: (url: string, label?: string) => Promise<{ ok: boolean; triangles: number; error?: string }>;
      resetToProceduralModel: () => void;
      loadSplatUrl: (
        url: string,
        label?: string
      ) => Promise<{ ok: boolean; splatCount: number; format: string; error?: string }>;
      resetSplatScene: () => Promise<void>;
      loadPanoramaUrl: (url: string) => void;
      loadSphrSpace: (
        config: SphrSpaceConfig
      ) => Promise<{ ok: boolean; loadedLayers: string[]; error?: string }>;
      setOrbitVisible: (visible: boolean) => void;
      goToPreset: (preset: CameraPresetKey) => void;
      teleportToWaypoint: (waypointId: string) => void;
      launchWebXRSession: () => Promise<'started' | 'unsupported' | 'error'>;
      endWebXRSession: () => Promise<void>;
      launchWebXRARSession: (overlayRoot?: HTMLElement | null) => Promise<'started' | 'unsupported' | 'error'>;
      endWebXRARSession: () => Promise<void>;
      setSplatBudget: (budget: number) => void;
      setSplatScale: (scale: number) => void;
      setPointCloudMode: (enabled: boolean) => void;
      setSplatAntialiasing: (aa: number) => void;
      setHybridSplatMesh: (enabled: boolean) => void;
      triggerSplatFlyIn: () => void;
      pairColliderMeshUrl: (url: string) => Promise<{ ok: boolean; meshCount: number }>;
      resetSceneAll: () => void;
      zoomBy: (factor: number) => void;
      setFov: (nextFov: number) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      setLightingMode: (mode) => {
        setLightingMode(mode);
        controlsApiRef.current?.setMode(mode);
      },
      setFinishVariant: (variant) => {
        controlsApiRef.current?.setFinishVariant(variant);
      },
      goToPreset: (preset) => {
        setActivePreset(preset);
        controlsApiRef.current?.goToPreset(preset);
      },
      teleportToWaypoint: (waypointId) => {
        controlsApiRef.current?.teleportToWaypoint(waypointId);
      },
      setVrNavMode: (mode) => {
        controlsApiRef.current?.setVrNavMode(mode);
      },
      setVrEyeLevel: (level) => {
        controlsApiRef.current?.setVrEyeLevel(level);
      },
      setVrLayerMode: (mode) => {
        controlsApiRef.current?.setVrLayerMode(mode);
      },
      setArScaleMode: (mode) => {
        controlsApiRef.current?.setArScaleMode(mode);
      },
      loadModelUrl: async (url, label) => {
        if (!controlsApiRef.current) return { ok: false, triangles: 0, error: 'WebGL runtime not mounted' };
        return controlsApiRef.current.loadModelUrl(url, label);
      },
      resetToProceduralModel: () => {
        controlsApiRef.current?.resetToProceduralModel();
      },
      loadSplatUrl: async (url, label) => {
        if (!controlsApiRef.current) {
          return { ok: false, splatCount: 0, format: 'splat', error: 'WebGL runtime not mounted' };
        }
        return controlsApiRef.current.loadSplatUrl(url, label);
      },
      resetSplatScene: async () => {
        await controlsApiRef.current?.resetSplatScene();
      },
      loadPanoramaUrl: (url) => {
        controlsApiRef.current?.loadPanoramaUrl(url);
      },
      loadSphrSpace: async (sphrConfig) => {
        if (!controlsApiRef.current) return { ok: false, loadedLayers: [], error: 'WebGL runtime not mounted' };
        return controlsApiRef.current.loadSphrSpace(sphrConfig);
      },
      launchWebXRSession: async () => {
        if (!controlsApiRef.current) return 'unsupported';
        return controlsApiRef.current.launchWebXRSession();
      },
      endWebXRSession: async () => {
        await controlsApiRef.current?.endWebXRSession();
      },
      launchWebXRARSession: async (overlayRoot?: HTMLElement | null) => {
        if (!controlsApiRef.current) return 'unsupported';
        return controlsApiRef.current.launchWebXRARSession(overlayRoot);
      },
      endWebXRARSession: async () => {
        await controlsApiRef.current?.endWebXRARSession();
      },
      setSplatBudget: (budget) => {
        controlsApiRef.current?.setSplatBudget(budget);
      },
      setSplatScale: (scale) => {
        controlsApiRef.current?.setSplatScale(scale);
      },
      setPointCloudMode: (enabled) => {
        controlsApiRef.current?.setPointCloudMode(enabled);
      },
      setSplatAntialiasing: (aa) => {
        controlsApiRef.current?.setSplatAntialiasing(aa);
      },
      setHybridSplatMesh: (enabled) => {
        controlsApiRef.current?.setHybridSplatMesh(enabled);
      },
      triggerSplatFlyIn: () => {
        controlsApiRef.current?.triggerSplatFlyIn();
      },
      pairColliderMeshUrl: async (url) => {
        if (!controlsApiRef.current) return { ok: false, meshCount: 0 };
        return controlsApiRef.current.pairColliderMeshUrl(url);
      },
      resetSceneAll: () => {
        controlsApiRef.current?.resetSceneAll();
      },
      zoomBy: (factor) => {
        controlsApiRef.current?.zoomBy(factor);
      },
      setFov: (nextFov) => {
        controlsApiRef.current?.setFov(nextFov);
      },
      recenter: () => {
        setActivePreset('hero');
        controlsApiRef.current?.goToPreset('hero');
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const { isSoftwareGl, webgl2, webgpuSupported } = detectWebGLInfo();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: true,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setClearColor('#090D16', 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(pixelRatio);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const width = Math.max(container.clientWidth, 320);
      const height = Math.max(container.clientHeight, 240);
      renderer.setSize(width, height);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = interactive ? 'none' : 'pan-y';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const bgTwilight = new THREE.Color('#090D16');
      const bgGolden = new THREE.Color('#161920');
      const bgClay = new THREE.Color('#141922');
      scene.background = bgTwilight.clone();
      scene.fog = new THREE.FogExp2('#0c1424', 0.012);

      // Subtle Twilight HDRI Sky Dome + Synchronized 360° Equirectangular VR Photo Sphere
      const skyDome = createTwilightSkyDome();
      scene.add(skyDome.mesh);

      const vrPanoramaGeo = new THREE.SphereGeometry(48, 48, 32);
      vrPanoramaGeo.scale(-1, 1, 1);
      const vrPanoramaMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        side: THREE.FrontSide,
        depthWrite: false,
      });
      const vrPanoramaSphere = new THREE.Mesh(vrPanoramaGeo, vrPanoramaMat);
      vrPanoramaSphere.visible = false;
      vrPanoramaSphere.renderOrder = -6;
      scene.add(vrPanoramaSphere);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // WebXR Camera Rig (keeps OrbitControls in world coords on desktop, enables 6DOF teleport & snap-turn in VR)
      const cameraRig = new THREE.Group();
      scene.add(cameraRig);

      const camera = new THREE.PerspectiveCamera(fov, width / height, 0.12, 220);
      camera.position.set(...CAMERA_PRESETS.hero.pos);
      // SensAI camera-clone stabilization: prevents SparkJS driveLod() from crashing on HUD/XR children
      // and provides an isolated camera clone dedicated to UI, reticle, and collider raycasting.
      patchCameraCloneForSparkLod(camera);
      const raycastCamera = createDecoupledRaycastCamera(camera);
      cameraRig.add(camera);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS.hero.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.065;
      controls.enabled = interactive;
      controls.enableZoom = interactive;
      controls.enableRotate = interactive;
      controls.enablePan = interactive;
      controls.minDistance = 5.5;
      controls.maxDistance = 30;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.minPolarAngle = 0.18;
      controls.update();

      // Three-Point Architectural Lighting Rig + Interior Ceiling Downlight Fill
      const hemiLight = new THREE.HemisphereLight('#86BBD8', '#1C222D', 0.78);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#FFE4C4', 1.9);
      keyLight.position.set(16, 18, 12);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 15;
      keyLight.shadow.camera.bottom = -15;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#00e5ff', 0.82);
      rimLight.position.set(-14, 9, -12);
      scene.add(rimLight);

      const interiorWarmLight = new THREE.PointLight('#FFB973', 20, 20, 1.7);
      interiorWarmLight.position.set(0.4, 3.6, 0.2);
      scene.add(interiorWarmLight);

      const salonFillLight = new THREE.PointLight('#FFD7A8', 11, 16, 1.8);
      salonFillLight.position.set(-2.6, 3.6, -0.6);
      scene.add(salonFillLight);

      // Procedural Textures & PBR Materials
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const concreteTex = createConcreteTexture(maxAniso);
      const contactTex = createContactShadowTexture();

      const concreteMat = new THREE.MeshStandardMaterial({
        color: '#C6C2B9',
        map: concreteTex,
        roughness: 0.84,
        metalness: 0.05,
      });
      const darkStoneMat = new THREE.MeshStandardMaterial({
        color: '#2B313A',
        roughness: 0.76,
        metalness: 0.1,
      });
      const bronzeMat = new THREE.MeshStandardMaterial({
        color: '#3B3632',
        roughness: 0.25,
        metalness: 0.88,
      });
      const timberMat = new THREE.MeshStandardMaterial({
        color: '#8C6A4A',
        roughness: 0.64,
        metalness: 0.04,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#9FD4DF',
        roughness: 0.08,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        ior: 1.5,
        transmission: isSoftwareGl ? 0 : 0.72,
        transparent: true,
        opacity: isSoftwareGl ? 0.34 : 0.92,
        depthWrite: false,
      });
      const waterMat = new THREE.MeshStandardMaterial({
        color: '#132833',
        roughness: 0.09,
        metalness: 0.75,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#FFE8C2',
        emissive: '#FFAF56',
        emissiveIntensity: 2.1,
        roughness: 0.3,
        metalness: 0,
      });
      const downlightTrimMat = new THREE.MeshStandardMaterial({
        color: '#1b222c',
        roughness: 0.4,
        metalness: 0.75,
      });
      const foliageMat = new THREE.MeshStandardMaterial({
        color: '#2A3F38',
        roughness: 0.88,
        metalness: 0.02,
      });

      const claySolidMat = new THREE.MeshStandardMaterial({
        color: '#D7D4CE',
        roughness: 0.88,
        metalness: 0.02,
      });
      const clayGlassMat = new THREE.MeshStandardMaterial({
        color: '#8E99A2',
        roughness: 0.35,
        metalness: 0.1,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const wireframeMat = new THREE.LineBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.52,
      });
      const hybridGhostMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      });

      // Infinite Dark Grid Floor (#0e1422 with #00e5ff cyan accents)
      const siteGroup = new THREE.Group();
      scene.add(siteGroup);

      const groundGeo = new THREE.CircleGeometry(82, 56);
      const groundMat = new THREE.MeshStandardMaterial({
        color: '#0e1422',
        roughness: 0.92,
        metalness: 0.06,
      });
      const groundMesh = new THREE.Mesh(groundGeo, groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = 0;
      groundMesh.receiveShadow = true;
      siteGroup.add(groundMesh);

      const gridHelper = new THREE.GridHelper(72, 72, '#00e5ff', '#162840');
      gridHelper.position.y = 0.02;
      const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
      gridMats.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.46;
      });
      siteGroup.add(gridHelper);

      const contactGeo = new THREE.PlaneGeometry(18, 14);
      const contactMat = new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
      });
      const contactPlane = new THREE.Mesh(contactGeo, contactMat);
      contactPlane.rotation.x = -Math.PI / 2;
      contactPlane.position.y = 0.04;
      siteGroup.add(contactPlane);

      // Orbit Trajectory Ring & Waypoint Markers
      const orbitOverlay = new THREE.Group();
      orbitOverlay.visible = showOrbitLines;
      scene.add(orbitOverlay);

      const ringGeo = new THREE.RingGeometry(10.8, 10.94, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.08;
      orbitOverlay.add(ringMesh);

      const outerRingGeo = new THREE.RingGeometry(14.5, 14.58, 72);
      const outerRingMat = new THREE.MeshBasicMaterial({
        color: '#63D7E8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.25,
      });
      const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRingMesh.rotation.x = -Math.PI / 2;
      outerRingMesh.position.y = 0.07;
      orbitOverlay.add(outerRingMesh);

      // AR Tabletop Reticle & Scale Anchor (shown ONLY when SIMULATE AR / WebAR is active)
      const arOverlay = new THREE.Group();
      arOverlay.visible = renderMode === 'ar-sim';
      scene.add(arOverlay);

      const arRingGeo = new THREE.RingGeometry(8.5, 8.85, 64);
      const arRingMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const arRing = new THREE.Mesh(arRingGeo, arRingMat);
      arRing.rotation.x = -Math.PI / 2;
      arRing.position.y = 0.09;
      arOverlay.add(arRing);

      const arCornerGeo = new THREE.BoxGeometry(1.1, 0.06, 0.14);
      const arCornerMat = new THREE.MeshBasicMaterial({ color: '#63D7E8' });
      [
        [-7.5, -5.5],
        [7.5, -5.5],
        [-7.5, 5.5],
        [7.5, 5.5],
      ].forEach(([cx, cz]) => {
        const cornerA = new THREE.Mesh(arCornerGeo, arCornerMat);
        cornerA.position.set(cx, 0.1, cz);
        arOverlay.add(cornerA);
        const cornerB = new THREE.Mesh(arCornerGeo, arCornerMat);
        cornerB.rotation.y = Math.PI / 2;
        cornerB.position.set(cx, 0.1, cz);
        arOverlay.add(cornerB);
      });

      // Real-world WebXR immersive-ar hit-test placement reticle (18cm radius cyan surface ring)
      const arHitReticle = new THREE.Group();
      arHitReticle.matrixAutoUpdate = false;
      arHitReticle.visible = false;
      const arHitRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 40), arRingMat);
      arHitRing.rotation.x = -Math.PI / 2;
      arHitReticle.add(arHitRing);
      const arHitDot = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), arCornerMat);
      arHitDot.rotation.x = -Math.PI / 2;
      arHitDot.position.y = 0.002;
      arHitReticle.add(arHitDot);
      applySpatialOverlayAlwaysOnTop(arHitReticle, SPATIAL_UI_RENDER_ORDER);
      scene.add(arHitReticle);

      // VR 1:1 Teleport Waypoints + Human 1:1 Scale Wireframe + Live Parabolic Teleport Arc
      const vrWaypointOverlay = new THREE.Group();
      vrWaypointOverlay.visible = renderMode === 'vr';
      scene.add(vrWaypointOverlay);

      const humanScaleRef = createHumanScaleReference();
      vrWaypointOverlay.add(humanScaleRef.group);

      const vrHitTargets: THREE.Mesh[] = [];
      const vrOuterRingGeo = new THREE.RingGeometry(0.58, 0.72, 40);
      const vrInnerDiscGeo = new THREE.CircleGeometry(0.3, 32);
      const vrBeaconGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.45, 12);
      const vrRingMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const vrDiscMat = new THREE.MeshBasicMaterial({
        color: '#63D7E8',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.25,
      });
      const vrBeaconMat = new THREE.MeshBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.52,
      });
      const vrHitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const vrHitGeo = new THREE.CircleGeometry(1.0, 24);

      VR_WAYPOINTS.forEach((wp) => {
        const wpGroup = new THREE.Group();
        wpGroup.position.set(wp.pos[0], wp.floorY + 0.09, wp.pos[2]);

        const ring = new THREE.Mesh(vrOuterRingGeo, vrRingMat);
        ring.rotation.x = -Math.PI / 2;
        wpGroup.add(ring);

        const disc = new THREE.Mesh(vrInnerDiscGeo, vrDiscMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.01;
        wpGroup.add(disc);

        const beacon = new THREE.Mesh(vrBeaconGeo, vrBeaconMat);
        beacon.position.y = 0.23;
        wpGroup.add(beacon);

        const hitMesh = new THREE.Mesh(vrHitGeo, vrHitMat);
        hitMesh.rotation.x = -Math.PI / 2;
        hitMesh.position.y = 0.04;
        hitMesh.userData.waypointId = wp.id;
        wpGroup.add(hitMesh);
        vrHitTargets.push(hitMesh);

        vrWaypointOverlay.add(wpGroup);
      });
      // SensAI AlwaysDepth + high renderOrder stabilization for VR waypoint rings over splats
      applySpatialOverlayAlwaysOnTop(vrWaypointOverlay, SPATIAL_UI_RENDER_ORDER);

      // Dynamic Parabolic Teleport Arc + Live Floor Cursor Reticle
      const ARC_SEGMENTS = 24;
      const arcPositions = new Float32Array((ARC_SEGMENTS + 1) * 3);
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
      const arcMat = new THREE.LineBasicMaterial({
        color: '#00e5ff',
        transparent: true,
        opacity: 0.88,
      });
      const teleportArcLine = new THREE.Line(arcGeo, arcMat);
      teleportArcLine.visible = false;
      teleportArcLine.frustumCulled = false;
      applySpatialOverlayAlwaysOnTop(teleportArcLine, SPATIAL_UI_RENDER_ORDER + 1);
      scene.add(teleportArcLine);

      const cursorReticleGroup = new THREE.Group();
      cursorReticleGroup.visible = false;
      const cursorRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 32), vrRingMat);
      cursorRing.rotation.x = -Math.PI / 2;
      cursorReticleGroup.add(cursorRing);
      const cursorDot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), vrRingMat);
      cursorDot.rotation.x = -Math.PI / 2;
      cursorDot.position.y = 0.01;
      cursorReticleGroup.add(cursorDot);
      applySpatialOverlayAlwaysOnTop(cursorReticleGroup, SPATIAL_UI_RENDER_ORDER + 2);
      scene.add(cursorReticleGroup);

      // Composite Multi-Part Architectural Pavilion (Procedural Built-In + Multi-Format Imported GLB/GLTF Group)
      const pavilion = new THREE.Group();
      scene.add(pavilion);

      const proceduralPavilionGroup = new THREE.Group();
      pavilion.add(proceduralPavilionGroup);

      const importedModelGroup = new THREE.Group();
      importedModelGroup.visible = false;
      pavilion.add(importedModelGroup);

      const originalMaterials = new Map<THREE.Mesh, THREE.Material>();
      const wireframeOverlays: THREE.LineSegments[] = [];
      const importedOriginalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      const importedWireframeOverlays: THREE.LineSegments[] = [];
      const baseTeleportableFloors: THREE.Object3D[] = [groundMesh];
      const teleportableFloors: THREE.Object3D[] = [groundMesh];

      const addPart = (
        geometry: THREE.BufferGeometry,
        material: THREE.Material,
        pos: [number, number, number],
        options?: { cast?: boolean; receive?: boolean; isGlass?: boolean; addWire?: boolean; walkableFloor?: boolean }
      ) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.castShadow = options?.cast ?? true;
        mesh.receiveShadow = options?.receive ?? true;
        if (options?.isGlass) {
          mesh.renderOrder = 4;
        }
        proceduralPavilionGroup.add(mesh);
        originalMaterials.set(mesh, material);
        if (options?.walkableFloor) {
          baseTeleportableFloors.push(mesh);
          teleportableFloors.push(mesh);
        }

        if (options?.addWire !== false) {
          const edges = new THREE.EdgesGeometry(geometry, 24);
          const line = new THREE.LineSegments(edges, wireframeMat);
          line.position.copy(mesh.position);
          line.visible = false;
          proceduralPavilionGroup.add(line);
          wireframeOverlays.push(line);
        }
        return mesh;
      };

      // 1. Stepped basalt podium & terrace slabs (walkable in VR teleport!)
      addPart(new THREE.BoxGeometry(13.6, 0.45, 9.6), darkStoneMat, [0, 0.225, 0], { walkableFloor: true });
      addPart(new THREE.BoxGeometry(10.8, 0.35, 7.6), concreteMat, [-0.5, 0.625, -0.3], { walkableFloor: true });

      // 2. Infinity reflecting basin
      addPart(new THREE.BoxGeometry(8.6, 0.24, 2.7), darkStoneMat, [1.8, 0.56, 3.1]);
      addPart(new THREE.BoxGeometry(8.2, 0.06, 2.3), waterMat, [1.8, 0.7, 3.1], { cast: false, addWire: false });

      // 3. Monolithic rear shear wall & stair core
      addPart(new THREE.BoxGeometry(8.4, 3.6, 0.55), concreteMat, [-1.1, 2.6, -2.95]);
      addPart(new THREE.BoxGeometry(0.55, 3.6, 4.9), concreteMat, [-5.0, 2.6, -0.75]);

      // 4. Timber baffle ceiling + interior lounge plinth + linear cove + 6 Ceiling Recessed Downlights
      addPart(new THREE.BoxGeometry(7.8, 0.16, 4.4), timberMat, [-0.6, 4.18, -0.45], { cast: false });
      addPart(new THREE.BoxGeometry(2.6, 0.42, 1.35), concreteMat, [0.4, 1.01, -0.8]);
      addPart(new THREE.BoxGeometry(7.2, 0.08, 0.18), glowMat, [-0.6, 4.08, -2.45], { cast: false, addWire: false });

      const downlightCoords: Array<[number, number]> = [
        [-3.0, -1.3],
        [-0.6, -1.3],
        [1.8, -1.3],
        [-3.0, 0.6],
        [-0.6, 0.6],
        [1.8, 0.6],
      ];
      downlightCoords.forEach(([dx, dz]) => {
        addPart(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 16), downlightTrimMat, [dx, 4.09, dz], {
          cast: false,
          addWire: false,
        });
        const emitter = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), glowMat);
        emitter.rotation.x = Math.PI / 2;
        emitter.position.set(dx, 4.06, dz);
        proceduralPavilionGroup.add(emitter);
      });

      // 5. Monumental cantilevered upper gallery
      addPart(new THREE.BoxGeometry(12.2, 0.42, 6.2), concreteMat, [0.9, 4.45, -0.15]);
      addPart(new THREE.BoxGeometry(7.8, 2.55, 4.4), concreteMat, [2.1, 5.9, -0.5]);
      addPart(new THREE.BoxGeometry(9.2, 0.32, 5.4), darkStoneMat, [1.8, 7.32, -0.3]);

      // 6. Dark anodized bronze structural fascia & mullions
      addPart(new THREE.BoxGeometry(12.28, 0.12, 6.28), bronzeMat, [0.9, 4.66, -0.15]);
      for (let i = -3.4; i <= 3.6; i += 1.75) {
        addPart(new THREE.BoxGeometry(0.09, 3.45, 0.12), bronzeMat, [i, 2.52, 1.78], { addWire: false });
      }
      for (let i = -1.2; i <= 5.4; i += 2.2) {
        addPart(new THREE.BoxGeometry(0.09, 2.48, 0.12), bronzeMat, [i, 5.9, 1.72], { addWire: false });
      }

      // 7. Floor-to-ceiling low-iron glazing
      addPart(new THREE.BoxGeometry(7.5, 3.4, 0.08), glassMat, [0.1, 2.52, 1.76], {
        cast: false,
        receive: false,
        isGlass: true,
      });
      addPart(new THREE.BoxGeometry(0.08, 3.4, 4.6), glassMat, [3.85, 2.52, -0.52], {
        cast: false,
        receive: false,
        isGlass: true,
      });
      addPart(new THREE.BoxGeometry(7.1, 2.42, 0.08), glassMat, [2.1, 5.9, 1.71], {
        cast: false,
        receive: false,
        isGlass: true,
      });

      // 8. Architectural landscape cypress clusters
      const treePositions: Array<[number, number, number]> = [
        [-7.4, 0, -2.2],
        [-6.8, 0, 1.8],
        [7.6, 0, -2.6],
        [8.2, 0, 0.4],
      ];
      treePositions.forEach(([x, y, z], idx) => {
        const h = 3.2 + (idx % 2) * 0.9;
        addPart(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 8), darkStoneMat, [x, y + 0.45, z], { addWire: false });
        addPart(new THREE.ConeGeometry(0.68, h, 7), foliageMat, [x, y + 0.9 + h * 0.5, z], { addWire: false });
      });

      // WebXR 6DOF Motion Controllers (Quest Touch / Generic Profile), Laser Rays & Hand Tracking
      const xrRayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -8),
      ]);
      const xrRayMat = new THREE.LineBasicMaterial({ color: '#00e5ff' });
      const xrTipMat = new THREE.MeshBasicMaterial({ color: '#63D7E8' });
      const xrTipGeo = new THREE.SphereGeometry(0.014, 12, 12);

      const controllerModelFactory = new XRControllerModelFactory();
      const handModelFactory = new XRHandModelFactory();

      const xrControllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
      const xrControllerGrips = [renderer.xr.getControllerGrip(0), renderer.xr.getControllerGrip(1)];
      const xrHands = [renderer.xr.getHand(0), renderer.xr.getHand(1)];

      xrControllers.forEach((ctrl) => {
        const ray = new THREE.Line(xrRayGeo, xrRayMat);
        ray.name = 'xr-pointer-ray';
        ctrl.add(ray);
        const tip = new THREE.Mesh(xrTipGeo, xrTipMat);
        tip.position.set(0, 0, -0.02);
        ctrl.add(tip);
        // Ensure XR controller rays & tips render cleanly above Gaussian Splats with AlwaysDepth
        applySpatialOverlayAlwaysOnTop(ctrl, SPATIAL_UI_RENDER_ORDER + 5);
        cameraRig.add(ctrl);
      });

      xrControllerGrips.forEach((grip) => {
        try {
          grip.add(controllerModelFactory.createControllerModel(grip));
        } catch {
          // Graceful fallback if controller profile assets are offline
        }
        cameraRig.add(grip);
      });

      xrHands.forEach((hand) => {
        try {
          hand.add(handModelFactory.createHandModel(hand, 'mesh'));
        } catch {
          // Graceful fallback if hand-tracking mesh profile unavailable
        }
        cameraRig.add(hand);
      });

      // Multi-Format Ingestion Loaders (.glb/.gltf/.usdz/.obj/.fbx + 360° TextureLoader + SparkJS 2.0 VizSplatEngine)
      const multiModelLoader = new MultiFormatSpatialModelLoader(renderer);
      const textureLoader = new THREE.TextureLoader();
      textureLoader.setCrossOrigin('anonymous');
      let vrPanoramaTex: THREE.Texture | null = null;
      let loadedPanoramaUrl = '';
      let panoramaReady = false;
      let importedModelLabel: string | null = null;
      let importedSplatLabel: string | null = null;
      let assetLoadProgress: number | null = null;
      let currentFinishVariant: ArchitecturalFinishVariant = 'travertine';

      // Invisible metric floor collider fallback + SensAI Invisible .glb Floor/Wall Collision Mesh Pairing
      const invisibleFloorColliderGeo = new THREE.PlaneGeometry(40, 40);
      const invisibleFloorColliderMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        colorWrite: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const invisibleFloorCollider = new THREE.Mesh(invisibleFloorColliderGeo, invisibleFloorColliderMat);
      invisibleFloorCollider.rotation.x = -Math.PI / 2;
      invisibleFloorCollider.position.y = 0.005;
      invisibleFloorCollider.name = 'viztr-invisible-floor-collider';
      scene.add(invisibleFloorCollider);
      baseTeleportableFloors.push(invisibleFloorCollider);
      teleportableFloors.push(invisibleFloorCollider);

      // Paired invisible .glb collision group (floor & wall colliders beneath active Gaussian Splats)
      const splatColliderGroup = new THREE.Group();
      splatColliderGroup.name = 'sensai-invisible-glb-colliders';
      scene.add(splatColliderGroup);
      const splatColliderMeshes: THREE.Mesh[] = [];
      let colliderPaired = false;
      let pairedColliderUrl: string | null = null;
      let hybridSplatMesh = false;

      const disposeSplatColliders = () => {
        splatColliderGroup.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
          }
        });
        splatColliderGroup.clear();
        splatColliderMeshes.length = 0;
        colliderPaired = false;
        pairedColliderUrl = null;
      };

      const pairInvisibleColliderMesh = async (
        colliderUrl: string
      ): Promise<{ ok: boolean; meshCount: number }> => {
        if (!colliderUrl) return { ok: false, meshCount: 0 };
        if (pairedColliderUrl === colliderUrl && splatColliderMeshes.length > 0) {
          return { ok: true, meshCount: splatColliderMeshes.length };
        }
        try {
          const { root } = await multiModelLoader.load(colliderUrl, 'Collider GLB');
          if (!hardwareProbeMounted) {
            root.traverse((obj) => {
              if (obj instanceof THREE.Mesh) obj.geometry.dispose();
            });
            return { ok: false, meshCount: 0 };
          }
          disposeSplatColliders();
          root.updateMatrixWorld(true);

          // Normalize unit scale & align physical floor base to y = 0 beneath splats
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 250) {
            root.scale.multiplyScalar(maxDim > 2500 ? 0.001 : 0.01);
          } else if (maxDim > 0.001 && maxDim < 2.2) {
            root.scale.multiplyScalar(12 / maxDim);
          }
          root.updateMatrixWorld(true);
          const alignedBox = new THREE.Box3().setFromObject(root);
          const center = alignedBox.getCenter(new THREE.Vector3());
          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= alignedBox.min.y;
          root.updateMatrixWorld(true);

          root.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              // Strip visual materials and bind zero-write invisible collision material
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => m?.dispose?.());
              obj.material = invisibleFloorColliderMat;
              obj.castShadow = false;
              obj.receiveShadow = false;
              obj.userData.isPhysicalCollider = true;
              splatColliderMeshes.push(obj);
            }
          });
          splatColliderGroup.add(root);
          colliderPaired = splatColliderMeshes.length > 0;
          pairedColliderUrl = colliderUrl;
          emitTelemetry(isSoftwareGl ? 30 : 60);
          requestRender();
          return { ok: colliderPaired, meshCount: splatColliderMeshes.length };
        } catch {
          return { ok: false, meshCount: 0 };
        }
      };

      // True 3D Gaussian Splatting Engine (SparkJS 2.0 LoD + SensAI foveation + covariance fallback)
      const splatEngine = new VizSplatEngine(renderer, isSoftwareGl, {
        onDirty: () => requestRender(),
        onProgress: (pct) => {
          assetLoadProgress = pct >= 100 ? null : pct;
          emitTelemetry(isSoftwareGl ? 30 : 60);
        },
        onLodTierChange: () => {
          emitTelemetry(isSoftwareGl ? 30 : 60);
        },
      });
      scene.add(splatEngine.rootGroup);

      // IWSDK Grabbable Architectural Interior Props (Lounge Chair, Travertine Coffee Table, Lighting Probe Sphere)
      const grabbableManager = new SpatialGrabbableManager(() => requestRender());
      pavilion.add(grabbableManager.propsGroup);

      let currentRenderMode: SpatialRenderMode = renderMode;
      let currentArScaleMode: ARScaleMode = arScaleMode;
      let currentLightingMode: SpatialLightingMode = initialMode;
      let currentVrNavMode: VRNavMode = vrNavMode;
      let currentVrEyeLevel: VREyeLevel = vrEyeLevel;
      let currentVrLayerMode: VRSceneLayerMode = vrLayerMode;
      let currentGyroEnabled = gyroEnabled;
      let currentInteractive = interactive;
      let currentFloorY = 0.0;
      let activeSplatCount = splatBudget;
      let currentSplatScale = splatScale;
      let currentPointCloudMode = pointCloudMode;
      let currentSplatAntialiasing = splatAntialiasing;
      let vrHeadsetSupported = false;
      let vrSessionActive = false;
      let arSupported = false;
      let arSessionActive = false;
      let arSurfaceDetected = false;
      let arModelPlaced = false;
      let activeXrSession: XRSession | null = null;
      let arHitTestSource: WebXRHitTestSourceLike | null = null;

      const getEyeHeightOffset = () => (currentVrEyeLevel === 'standing' ? 1.6 : 1.15);

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let transitionActive = false;
      let lastTime = performance.now();
      let fpsSamples = 0;
      let fpsWindowStart = performance.now();
      let lastFrameMs = isSoftwareGl ? 33.3 : 16.6;
      let lastTouchTapTime = 0;
      let lastTouchTapPos = { x: 0, y: 0 };

      const pressedKeys = new Set<string>();
      const raycaster = new THREE.Raycaster();
      let pointerDownPos = { x: 0, y: 0 };

      const computeCameraYawDeg = () => {
        camera.getWorldDirection(_yawDir);
        const rad = Math.atan2(_yawDir.x, -_yawDir.z);
        return Math.round((((rad * 180) / Math.PI) % 360 + 360) % 360);
      };

      const emitTelemetry = (fpsVal: number) => {
        const engineCount = splatEngine.splatCount;
        const lod = splatEngine.getLodTelemetry();
        onTelemetryRef.current?.({
          fps: fpsVal,
          frameTimeMs: Number(lastFrameMs.toFixed(1)),
          webgl2,
          webgpuSupported,
          isSoftwareGl,
          activeSplatCount: engineCount > 0 ? engineCount : activeSplatCount,
          assetsLoaded: assetLoadProgress === null,
          assetLoadProgress,
          vrHeadsetSupported,
          vrSessionActive,
          vrLayerMode: currentVrLayerMode,
          finishVariant: currentFinishVariant,
          cameraYawDeg: computeCameraYawDeg(),
          importedModelLabel,
          importedSplatLabel,
          panoramaReady,
          arSupported,
          arSessionActive,
          arSurfaceDetected,
          arModelPlaced,
          splatLodTier: lod.tier,
          splatLodRenderScale: lod.lodRenderScale,
          splatCacheHit: lod.cacheHit,
          colliderPaired,
          colliderMeshCount: splatColliderMeshes.length,
          hybridSplatMesh,
          cameraCloneActive: true,
        });
      };

      const applyFinishVariant = (variant: ArchitecturalFinishVariant) => {
        currentFinishVariant = variant;
        grabbableManager.switchFinish(variant);
        if (variant === 'travertine') {
          concreteMat.color.set('#C6C2B9');
          timberMat.color.set('#8C6A4A');
          timberMat.roughness = 0.64;
        } else {
          concreteMat.color.set('#9E9689');
          timberMat.color.set('#442818');
          timberMat.roughness = 0.44;
        }
        spatialHud.setState({ finishVariant: variant });
        onFinishChangeRef.current?.(variant);
        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
      };

      const spatialHud = new SpatialArchitecturalHud(renderer, {
        onToggleLighting: () => {
          const nextLight: SpatialLightingMode =
            currentLightingMode === 'twilight'
              ? 'golden'
              : currentLightingMode === 'golden'
              ? 'clay'
              : 'twilight';
          applyLightingMode(nextLight);
          onLightingCycleRef.current?.(nextLight);
        },
        onSwitchFinish: () => {
          applyFinishVariant(currentFinishVariant === 'travertine' ? 'walnut' : 'travertine');
        },
        onResetScene: () => {
          resetSceneAll();
        },
        onRequestRender: () => requestRender(),
      });
      scene.add(spatialHud.group);

      // Load and cleanly swap 360° equirectangular panorama texture onto VR Photo Sphere
      const loadPanoramaUrl = (url: string) => {
        if (!url || url === loadedPanoramaUrl) return;
        loadedPanoramaUrl = url;
        textureLoader.load(
          url,
          (tex) => {
            if (!hardwareProbeMounted) {
              tex.dispose();
              return;
            }
            const safeTex = clampTextureToMaxGpuSize(tex, renderer);
            safeTex.colorSpace = THREE.SRGBColorSpace;
            safeTex.minFilter = THREE.LinearFilter;
            safeTex.magFilter = THREE.LinearFilter;
            const prev = vrPanoramaTex;
            vrPanoramaTex = safeTex;
            vrPanoramaMat.map = safeTex;
            vrPanoramaMat.needsUpdate = true;
            if (prev) prev.dispose();
            panoramaReady = true;
            emitTelemetry(isSoftwareGl ? 30 : 60);
            requestRender();
          },
          undefined,
          () => {
            panoramaReady = false;
          }
        );
      };

      // Dispose any previously imported .glb/.gltf/.usdz/.obj/.fbx model cleanly to prevent WebGL leaks
      const disposeImportedModel = () => {
        importedModelGroup.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
            obj.geometry.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (!m || m === claySolidMat || m === clayGlassMat || m === wireframeMat || m === hybridGhostMat) {
                return;
              }
              const std = m as THREE.MeshStandardMaterial;
              std.map?.dispose();
              std.normalMap?.dispose();
              std.roughnessMap?.dispose();
              std.metalnessMap?.dispose();
              std.emissiveMap?.dispose();
              std.aoMap?.dispose();
              m.dispose();
            });
          }
        });
        importedModelGroup.clear();
        importedOriginalMaterials.clear();
        importedWireframeOverlays.length = 0;
        teleportableFloors.length = 0;
        baseTeleportableFloors.forEach((f) => teleportableFloors.push(f));
      };

      const loadModelUrl = async (
        url: string,
        label?: string
      ): Promise<{ ok: boolean; triangles: number; error?: string }> => {
        try {
          assetLoadProgress = 5;
          emitTelemetry(isSoftwareGl ? 30 : 60);
          const { root } = await multiModelLoader.load(url, label, (pct) => {
            assetLoadProgress = pct >= 100 ? null : pct;
            emitTelemetry(isSoftwareGl ? 30 : 60);
          });
          if (!hardwareProbeMounted) return { ok: false, triangles: 0, error: 'Unmounted' };

          disposeImportedModel();
          root.updateMatrixWorld(true);

          // Enforce strict 1:1 metric scale (1 unit = 1 meter); only normalize obvious mm/cm exports (>250m)
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          if (maxDim > 250) {
            const unitFactor = maxDim > 2500 ? 0.001 : 0.01;
            root.scale.multiplyScalar(unitFactor);
            root.updateMatrixWorld(true);
            box.setFromObject(root);
          }

          // Center horizontally on X/Z and seat lowest geometry cleanly on metric floor (y = 0)
          const center = box.getCenter(new THREE.Vector3());
          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= box.min.y;
          root.updateMatrixWorld(true);

          let triangles = 0;
          root.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = !isSoftwareGl;
              child.receiveShadow = true;
              importedOriginalMaterials.set(child, child.material);

              const geom = child.geometry as THREE.BufferGeometry;
              if (geom.index) {
                triangles += Math.round(geom.index.count / 3);
              } else if (geom.attributes.position) {
                triangles += Math.round(geom.attributes.position.count / 3);
              }

              // Register walkable horizontal floor slabs for VR teleportation
              const meshBox = new THREE.Box3().setFromObject(child);
              const meshSize = meshBox.getSize(new THREE.Vector3());
              if (meshSize.x >= 2.0 && meshSize.z >= 2.0 && meshSize.y <= 1.2) {
                teleportableFloors.push(child);
              }

              // Wireframe edge overlay for Clay & Hybrid VR modes
              const edges = new THREE.EdgesGeometry(geom, 24);
              const wire = new THREE.LineSegments(edges, wireframeMat);
              wire.visible =
                currentLightingMode === 'clay' ||
                (currentRenderMode === 'vr' && currentVrLayerMode === 'hybrid-overlay');
              child.add(wire);
              importedWireframeOverlays.push(wire);
            }
          });

          importedModelGroup.add(root);
          importedModelGroup.visible = true;
          proceduralPavilionGroup.visible = false;
          grabbableManager.propsGroup.visible = false;
          importedModelLabel = label || 'Imported 1:1 Metric 3D Asset';
          assetLoadProgress = null;
          applyLightingMode(currentLightingMode);
          if (currentRenderMode === 'vr') {
            applyVrLayerMode(currentVrLayerMode);
          }
          emitTelemetry(isSoftwareGl ? 30 : 60);
          requestRender();
          return { ok: true, triangles };
        } catch (err) {
          assetLoadProgress = null;
          emitTelemetry(isSoftwareGl ? 30 : 60);
          return {
            ok: false,
            triangles: 0,
            error: err instanceof Error ? err.message : 'Failed to parse 3D model',
          };
        }
      };

      const resetToProceduralModel = () => {
        disposeImportedModel();
        importedModelGroup.visible = false;
        proceduralPavilionGroup.visible = true;
        grabbableManager.propsGroup.visible = true;
        importedModelLabel = null;
        applyLightingMode(currentLightingMode);
        if (currentRenderMode === 'vr') {
          applyVrLayerMode(currentVrLayerMode);
        }
        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
      };

      const loadSplatUrl = async (
        url: string,
        label?: string
      ): Promise<{ ok: boolean; splatCount: number; format: string; error?: string }> => {
        await splatEngine.setVisible(true);
        const res = await splatEngine.loadSplatUrl(url, label);
        if (res.ok) {
          importedSplatLabel = label || url;
          activeSplatCount = res.splatCount;
          splatEngine.applyTuning({
            splatScale: currentSplatScale,
            pointCloudMode: currentPointCloudMode,
            antialiasing: currentSplatAntialiasing,
            budget: activeSplatCount,
          });

          // Auto-center the camera on the loaded splat's bounding sphere so the
          // capture is framed on first load regardless of its world-space origin.
          try {
            const mesh = splatEngine.splatMesh;
            if (mesh && typeof mesh.getBoundingBox === 'function') {
              const box = mesh.getBoundingBox(true);
              const size = box.getSize(new THREE.Vector3());
              if (size.lengthSq() > 0.001) {
                const center = box.getCenter(new THREE.Vector3());
                controls.target.copy(center);
                camera.position.set(center.x + 8, center.y + 4, center.z + 12);
                controls.update();
              }
            }
          } catch {
            // Bounds may compute lazily for streaming LoD splats; skip recentering.
          }
        }
        assetLoadProgress = null;
        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
        return res;
      };

      const resetSplatScene = async () => {
        await splatEngine.mountBuiltInArchitecturalSplat();
        importedSplatLabel = null;
        activeSplatCount = splatEngine.splatCount || splatBudget;
        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
      };

      // Asynchronous WebXR VR & AR Hardware Detection (never throws or blocks canvas)
      let hardwareProbeMounted = true;
      const navXr = (navigator as Navigator & {
        xr?: {
          isSessionSupported?: (mode: string) => Promise<boolean>;
          requestSession?: (mode: string, init?: WebXRSessionInitLike) => Promise<XRSession>;
        };
      }).xr;
      if (navXr?.isSessionSupported) {
        navXr
          .isSessionSupported('immersive-vr')
          .then((supported) => {
            if (!hardwareProbeMounted) return;
            vrHeadsetSupported = Boolean(supported);
            emitTelemetry(isSoftwareGl ? 30 : 60);
          })
          .catch(() => {
            if (!hardwareProbeMounted) return;
            vrHeadsetSupported = false;
          });

        navXr
          .isSessionSupported('immersive-ar')
          .then((supported) => {
            if (!hardwareProbeMounted) return;
            arSupported = Boolean(supported);
            emitTelemetry(isSoftwareGl ? 30 : 60);
          })
          .catch(() => {
            if (!hardwareProbeMounted) return;
            arSupported = false;
          });
      }

      const applyLightingMode = (mode: SpatialLightingMode) => {
        currentLightingMode = mode;
        const isClay = mode === 'clay';
        const isHybridOverlay = currentRenderMode === 'vr' && currentVrLayerMode === 'hybrid-overlay';
        wireframeOverlays.forEach((line) => {
          line.visible = isClay || isHybridOverlay;
        });
        importedWireframeOverlays.forEach((line) => {
          line.visible = isClay || isHybridOverlay;
        });
        originalMaterials.forEach((origMat, mesh) => {
          mesh.material = isHybridOverlay
            ? hybridGhostMat
            : isClay
            ? origMat === glassMat
              ? clayGlassMat
              : claySolidMat
            : origMat;
        });
        importedOriginalMaterials.forEach((origMat, mesh) => {
          mesh.material = isHybridOverlay ? hybridGhostMat : isClay ? claySolidMat : origMat;
        });

        if (mode === 'twilight') {
          scene.background = bgTwilight.clone();
          (scene.fog as THREE.FogExp2).color.set('#0c1424');
          skyDome.material.uniforms.uZenithColor.value.set('#060a14');
          skyDome.material.uniforms.uMidColor.value.set('#0f1d34');
          skyDome.material.uniforms.uHorizonColor.value.set('#1d3a54');
          hemiLight.color.set('#7BB6D9');
          hemiLight.groundColor.set('#1B2026');
          hemiLight.intensity = 0.78;
          keyLight.color.set('#DCEBFF');
          keyLight.intensity = 1.48;
          keyLight.position.set(14, 17, 13);
          rimLight.color.set('#00e5ff');
          rimLight.intensity = 0.85;
          interiorWarmLight.intensity = 20;
          salonFillLight.intensity = 11;
          renderer.toneMappingExposure = 1.15;
        } else if (mode === 'golden') {
          scene.background = bgGolden.clone();
          (scene.fog as THREE.FogExp2).color.copy(bgGolden);
          skyDome.material.uniforms.uZenithColor.value.set('#131926');
          skyDome.material.uniforms.uMidColor.value.set('#2c2a35');
          skyDome.material.uniforms.uHorizonColor.value.set('#5a4337');
          hemiLight.color.set('#FFE3B8');
          hemiLight.groundColor.set('#2C2520');
          hemiLight.intensity = 0.82;
          keyLight.color.set('#FFBA73');
          keyLight.intensity = 2.45;
          keyLight.position.set(19, 10, 14);
          rimLight.color.set('#8AC6DE');
          rimLight.intensity = 0.52;
          interiorWarmLight.intensity = 9;
          salonFillLight.intensity = 6;
          renderer.toneMappingExposure = 1.16;
        } else {
          scene.background = bgClay.clone();
          (scene.fog as THREE.FogExp2).color.copy(bgClay);
          skyDome.material.uniforms.uZenithColor.value.set('#10151e');
          skyDome.material.uniforms.uMidColor.value.set('#1b222e');
          skyDome.material.uniforms.uHorizonColor.value.set('#26303d');
          hemiLight.color.set('#E6ECF2');
          hemiLight.groundColor.set('#24292E');
          hemiLight.intensity = 0.95;
          keyLight.color.set('#FFFFFF');
          keyLight.intensity = 1.65;
          keyLight.position.set(15, 20, 15);
          rimLight.color.set('#00e5ff');
          rimLight.intensity = 0.58;
          interiorWarmLight.intensity = 0;
          salonFillLight.intensity = 0;
          renderer.toneMappingExposure = 1.05;
        }
        spatialHud.setState({ lightingMode: mode });
        requestRender();
      };

      const anchorSpatialHud = () => {
        if (vrSessionActive) {
          cameraRig.getWorldDirection(_moveForward);
          spatialHud.anchorInFrontOf(cameraRig.position, _moveForward, currentFloorY);
        } else {
          camera.getWorldDirection(_moveForward);
          spatialHud.anchorInFrontOf(camera.position, _moveForward, currentFloorY);
        }
      };

      const resetSceneAll = () => {
        applyLightingMode('twilight');
        onLightingCycleRef.current?.('twilight');
        applyFinishVariant('travertine');
        grabbableManager.resetAll();
        if (importedModelLabel) {
          resetToProceduralModel();
        }
        if (currentRenderMode === 'vr') {
          teleportToWaypoint('salon');
        } else {
          _targetPos.set(...CAMERA_PRESETS.hero.pos);
          _targetLook.set(...CAMERA_PRESETS.hero.target);
          transitionActive = !isSoftwareGl;
          if (isSoftwareGl) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
          }
        }
        requestRender();
      };

      const teleportToPoint = (x: number, floorY: number, z: number, lookAt?: [number, number, number]) => {
        currentFloorY = floorY;
        const eyeY = floorY + getEyeHeightOffset();
        const clampedX = THREE.MathUtils.clamp(x, -16, 16);
        const clampedZ = THREE.MathUtils.clamp(z, -14, 16);

        _targetPos.set(clampedX, eyeY, clampedZ);
        if (lookAt) {
          _moveForward
            .set(lookAt[0] - clampedX, lookAt[1] - eyeY, lookAt[2] - clampedZ)
            .normalize()
            .multiplyScalar(2.4);
        } else {
          camera.getWorldDirection(_moveForward);
          _moveForward.y = 0;
          if (_moveForward.lengthSq() < 0.001) {
            _moveForward.set(0, 0, -1);
          } else {
            _moveForward.normalize();
          }
          _moveForward.multiplyScalar(2.4);
        }
        _targetLook.copy(_targetPos).add(_moveForward);

        if (isSoftwareGl) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          transitionActive = false;
        } else {
          transitionActive = true;
        }
        if (currentRenderMode === 'splat' || hybridSplatMesh) {
          splatEngine.notifyTeleportRefinement();
        }
        lastTime = performance.now();
        requestRender();
      };

      const teleportToWaypoint = (waypointId: string, notifyParent = true) => {
        const wp = VR_WAYPOINTS.find((w) => w.id === waypointId) || VR_WAYPOINTS[0];
        if (wp.panoramaUrl) {
          loadPanoramaUrl(wp.panoramaUrl);
        }
        if (vrSessionActive) {
          currentFloorY = wp.floorY;
          cameraRig.position.set(wp.pos[0], wp.floorY, wp.pos[2]);
          if (notifyParent) onWaypointChangeRef.current?.(wp.id);
          emitTelemetry(90);
          return;
        }
        teleportToPoint(wp.pos[0], wp.floorY, wp.pos[2], wp.lookAt);
        if (notifyParent) onWaypointChangeRef.current?.(wp.id);
      };

      const applyVrLayerMode = (layerMode: VRSceneLayerMode) => {
        currentVrLayerMode = layerMode;
        if (currentRenderMode !== 'vr') {
          vrPanoramaSphere.visible = false;
          groundMesh.visible = true;
          contactPlane.visible = true;
          return;
        }

        if (layerMode === 'geometry-3d') {
          vrPanoramaSphere.visible = false;
          skyDome.mesh.visible = true;
          siteGroup.visible = true;
          groundMesh.visible = true;
          contactPlane.visible = true;
          gridHelper.visible = true;
          pavilion.visible = true;
        } else if (layerMode === 'panorama-360') {
          if (!loadedPanoramaUrl) {
            loadPanoramaUrl(panoramaUrl);
          }
          vrPanoramaSphere.visible = true;
          skyDome.mesh.visible = false;
          siteGroup.visible = false;
          pavilion.visible = false;
        } else {
          // hybrid-overlay: 360° equirectangular photo sphere + aligned 1:1 3D architectural wireframe & grid
          if (!loadedPanoramaUrl) {
            loadPanoramaUrl(panoramaUrl);
          }
          vrPanoramaSphere.visible = true;
          skyDome.mesh.visible = false;
          siteGroup.visible = true;
          groundMesh.visible = false;
          contactPlane.visible = false;
          gridHelper.visible = true;
          pavilion.visible = true;
        }

        applyLightingMode(currentLightingMode);
        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
      };

      const applyArScaleMode = (scaleMode: ARScaleMode, animateCamera = true) => {
        currentArScaleMode = scaleMode;

        // Live WebXR immersive-ar session: update pavilion matrix scale directly in real-world meters
        if (arSessionActive) {
          if (scaleMode === 'tabletop') {
            pavilion.scale.set(0.02, 0.02, 0.02);
          } else {
            pavilion.scale.set(1.0, 1.0, 1.0);
          }
          return;
        }

        if (currentRenderMode !== 'ar-sim') {
          pavilion.scale.set(1.0, 1.0, 1.0);
          arOverlay.scale.set(1.0, 1.0, 1.0);
          contactPlane.scale.set(1.0, 1.0, 1.0);
          gridHelper.scale.set(1.0, 1.0, 1.0);
          camera.near = 0.12;
          camera.updateProjectionMatrix();
          return;
        }

        if (scaleMode === 'tabletop') {
          // 1:50 Tabletop Scale (0.02 matrix -> ~0.27m pavilion inside 0.60m tabletop reticle)
          pavilion.scale.set(0.02, 0.02, 0.02);
          arOverlay.scale.set(0.034, 0.034, 0.034);
          contactPlane.scale.set(0.024, 0.024, 0.024);
          gridHelper.scale.set(0.06, 1.0, 0.06);
          camera.near = 0.01;
          camera.updateProjectionMatrix();
          controls.minDistance = 0.16;
          controls.maxDistance = 1.6;
          controls.maxPolarAngle = Math.PI * 0.485;
          controls.minPolarAngle = 0.15;

          if (animateCamera) {
            _targetPos.set(0.36, 0.24, 0.42);
            _targetLook.set(0, 0.055, 0);
            if (isSoftwareGl) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
              transitionActive = false;
            } else {
              transitionActive = true;
            }
          }
        } else {
          // 1:1 Full Architecture Scale (1.0 matrix + 1.6m human eye-level camera)
          pavilion.scale.set(1.0, 1.0, 1.0);
          arOverlay.scale.set(1.0, 1.0, 1.0);
          contactPlane.scale.set(1.0, 1.0, 1.0);
          gridHelper.scale.set(1.0, 1.0, 1.0);
          camera.near = 0.12;
          camera.updateProjectionMatrix();
          controls.minDistance = 0.35;
          controls.maxDistance = 30;
          controls.maxPolarAngle = Math.PI * 0.62;
          controls.minPolarAngle = 0.14;

          if (animateCamera) {
            _targetPos.set(0.4, 1.6, 9.6);
            _targetLook.set(0.4, 2.0, 0.5);
            if (isSoftwareGl) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
              transitionActive = false;
            } else {
              transitionActive = true;
            }
          }
        }

        lastTime = performance.now();
        requestRender();
      };

      const applyRenderMode = (nextMode: SpatialRenderMode, force = false) => {
        const prevMode = currentRenderMode;
        currentRenderMode = nextMode;
        const isSplat = nextMode === 'splat';
        const isAr = nextMode === 'ar-sim';
        const isVr = nextMode === 'vr';

        // When entering VizSplat mode with no imported splat yet, load the local .spz
        // and pair the invisible .glb floor/wall collision mesh beneath it.
        if (isSplat && !importedSplatLabel) {
          void loadSplatUrl(DEFAULT_SPLAT_URL, 'Pavilion Site (.spz)');
        }
        if ((isSplat || hybridSplatMesh) && !colliderPaired) {
          void pairInvisibleColliderMesh(DEFAULT_COLLIDER_GLB_URL);
        }

        const showSplatLayer = isSplat || hybridSplatMesh;
        pavilion.visible = !isSplat || hybridSplatMesh;
        arOverlay.visible = isAr && !arSessionActive;
        vrWaypointOverlay.visible = isVr;
        spatialHud.group.visible = isVr || vrSessionActive;
        orbitOverlay.visible = showOrbitLines && !isVr && !isAr;
        if (!isVr && !isSplat) {
          teleportArcLine.visible = false;
          cursorReticleGroup.visible = false;
        }

        void splatEngine.setVisible(showSplatLayer).then(() => {
          if (showSplatLayer) {
            splatEngine.applyTuning({
              splatScale: currentSplatScale,
              pointCloudMode: currentPointCloudMode,
              antialiasing: currentSplatAntialiasing,
              budget: activeSplatCount,
            });
            emitTelemetry(isSoftwareGl ? 30 : 60);
            requestRender();
          }
        });

        if (isAr) {
          applyArScaleMode(currentArScaleMode, prevMode !== 'ar-sim' || force);
        } else {
          // Restore 1:1 pavilion scale and full-scene projection whenever leaving AR mode
          pavilion.scale.set(1.0, 1.0, 1.0);
          arOverlay.scale.set(1.0, 1.0, 1.0);
          contactPlane.scale.set(1.0, 1.0, 1.0);
          gridHelper.scale.set(1.0, 1.0, 1.0);
          camera.near = 0.12;
          camera.updateProjectionMatrix();

          if (isVr) {
            controls.minDistance = 0.25;
            controls.maxDistance = currentVrNavMode === 'free-fly' ? 24 : 8;
            controls.maxPolarAngle = Math.PI * 0.78;
            controls.minPolarAngle = 0.12;
            applyVrLayerMode(currentVrLayerMode);
            if (prevMode !== 'vr' || force) {
              const targetNode = VR_WAYPOINTS.some((w) => w.id === activeTourNodeId)
                ? activeTourNodeId
                : 'salon';
              teleportToWaypoint(targetNode);
            }
            window.setTimeout(() => anchorSpatialHud(), 40);
          } else {
            vrPanoramaSphere.visible = false;
            skyDome.mesh.visible = true;
            siteGroup.visible = true;
            groundMesh.visible = true;
            contactPlane.visible = true;
            applyLightingMode(currentLightingMode);
            controls.minDistance = 5.5;
            controls.maxDistance = 30;
            controls.maxPolarAngle = Math.PI * 0.485;
            controls.minPolarAngle = 0.18;
            if (prevMode === 'vr' || prevMode === 'ar-sim') {
              _targetPos.set(...CAMERA_PRESETS.hero.pos);
              _targetLook.set(...CAMERA_PRESETS.hero.target);
              if (isSoftwareGl) {
                camera.position.copy(_targetPos);
                controls.target.copy(_targetLook);
              } else {
                transitionActive = true;
              }
            }
          }
        }

        emitTelemetry(isSoftwareGl ? 30 : 60);
        requestRender();
      };

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      }

      function requestRender() {
        if (vrSessionActive || arSessionActive) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (vrSessionActive || arSessionActive) {
            renderBusy = false;
            return;
          }
          renderDirty = false;
          const drawStart = performance.now();
          const dt = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;

          // Desktop 6DOF VR Simulator Movement (Teleport Walking vs Free Fly Camera)
          if (currentRenderMode === 'vr' && pressedKeys.size > 0) {
            transitionActive = false;
            const forwardAxis =
              (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) -
              (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
            const strafeAxis =
              (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0) -
              (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0);
            const verticalAxis =
              currentVrNavMode === 'free-fly'
                ? (pressedKeys.has('KeyE') || pressedKeys.has('Space') ? 1 : 0) -
                  (pressedKeys.has('KeyQ') || pressedKeys.has('ShiftLeft') ? 1 : 0)
                : 0;

            if (forwardAxis !== 0 || strafeAxis !== 0 || verticalAxis !== 0) {
              camera.getWorldDirection(_moveForward);
              if (currentVrNavMode !== 'free-fly') {
                _moveForward.y = 0;
              }
              if (_moveForward.lengthSq() > 0.0001) {
                _moveForward.normalize();
              } else {
                _moveForward.set(0, 0, -1);
              }
              _moveRight.crossVectors(_moveForward, _worldUp).normalize();

              const speed = (currentVrNavMode === 'free-fly' ? 6.8 : 4.8) * dt;
              _moveDelta
                .set(0, 0, 0)
                .addScaledVector(_moveForward, forwardAxis * speed)
                .addScaledVector(_moveRight, strafeAxis * speed);
              if (verticalAxis !== 0) {
                _moveDelta.y += verticalAxis * speed * 0.85;
              }

              camera.position.add(_moveDelta);
              controls.target.add(_moveDelta);

              camera.position.x = THREE.MathUtils.clamp(camera.position.x, -18, 18);
              camera.position.z = THREE.MathUtils.clamp(camera.position.z, -16, 18);
              if (currentVrNavMode === 'free-fly') {
                camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.8, 16);
              } else {
                const lockedY = currentFloorY + getEyeHeightOffset();
                const dy = lockedY - camera.position.y;
                camera.position.y = lockedY;
                controls.target.y += dy;
              }
              renderDirty = true;
            }
          }

          if (transitionActive) {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, dt);

            if (
              camera.position.distanceToSquared(_targetPos) < 0.002 &&
              controls.target.distanceToSquared(_targetLook) < 0.002
            ) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
              transitionActive = false;
            } else {
              renderDirty = true;
            }
          }

          const dampingChanged = controls.update();
          if (dampingChanged && !isSoftwareGl) {
            renderDirty = true;
          }

          if (vrPanoramaSphere.visible) {
            vrPanoramaSphere.position.copy(camera.position);
          }

          if (grabbableManager.tick(dt)) {
            renderDirty = true;
          }

          if (spatialHud.group.visible) {
            spatialHud.tick(dt * 1000);
          }

          if (currentRenderMode === 'splat' || hybridSplatMesh) {
            if (splatEngine.tick(camera, false)) {
              renderDirty = true;
            }
          }

          renderer.render(scene, camera);
          lastFrameMs = Math.max(0.8, performance.now() - drawStart);

          fpsSamples++;
          const elapsedWindow = now - fpsWindowStart;
          if (elapsedWindow >= 650 && fpsSamples > 2) {
            const measured = Math.min(60, Math.max(24, Math.round((fpsSamples * 1000) / elapsedWindow)));
            emitTelemetry(measured);
            fpsSamples = 0;
            fpsWindowStart = now;
          }

          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      // Keyboard WASD / Arrows / Q / E handler for VR Desktop 6DOF Simulation
      const isMoveKey = (code: string) =>
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyQ' ||
        code === 'KeyE' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight';

      const handleKeyDown = (e: KeyboardEvent) => {
        if (!currentInteractive || currentRenderMode !== 'vr' || !isMoveKey(e.code)) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        if (!pressedKeys.has(e.code)) {
          pressedKeys.add(e.code);
          lastTime = performance.now();
          requestRender();
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        if (pressedKeys.has(e.code)) {
          pressedKeys.delete(e.code);
        }
      };

      const handleWindowBlur = () => {
        pressedKeys.clear();
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('blur', handleWindowBlur);

      // Parabolic Teleport Arc Preview on Pointer Hover + Click-Anywhere Floor Teleport
      const updateTeleportArc = (hitPoint: THREE.Vector3) => {
        camera.getWorldDirection(_moveForward);
        _arcStart.copy(camera.position).addScaledVector(_moveForward, 0.65);
        _arcStart.y -= 0.55;

        const dist = _arcStart.distanceTo(hitPoint);
        _arcMid.addVectors(_arcStart, hitPoint).multiplyScalar(0.5);
        _arcMid.y = Math.max(_arcStart.y, hitPoint.y) + Math.min(2.6, dist * 0.24);

        const attr = arcGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i <= ARC_SEGMENTS; i++) {
          const t = i / ARC_SEGMENTS;
          const inv = 1 - t;
          _arcPoint.set(
            inv * inv * _arcStart.x + 2 * inv * t * _arcMid.x + t * t * hitPoint.x,
            inv * inv * _arcStart.y + 2 * inv * t * _arcMid.y + t * t * hitPoint.y,
            inv * inv * _arcStart.z + 2 * inv * t * _arcMid.z + t * t * hitPoint.z
          );
          attr.setXYZ(i, _arcPoint.x, _arcPoint.y, _arcPoint.z);
        }
        attr.needsUpdate = true;
        teleportArcLine.visible = true;
        cursorReticleGroup.position.set(hitPoint.x, hitPoint.y + 0.06, hitPoint.z);
        cursorReticleGroup.visible = true;
      };

      const updatePointerRay = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        // Decouple UI & collider raycasting from SparkJS splat camera state via cloned raycast camera
        syncDecoupledRaycastCamera(raycastCamera, camera);
        raycaster.setFromCamera(_pointerNdc, raycastCamera);
      };

      /**
       * SensAI Physical Collider Hit-Test:
       * Raycasts paired invisible `.glb` floor/wall colliders beneath active Gaussian Splats
       * (plus architectural floor slabs). Classifies hits by world-space surface normal:
       *  - normal.y > 0.65 -> walkable physical floor target (grounded teleport allowed)
       *  - normal.y <= 0.65 -> vertical wall blocker (prevents ray from piercing walls)
       */
      const raycastPhysicalFloorCollider = (
        maxDistance: number
      ): { valid: boolean; blockedByWall: boolean; point: THREE.Vector3 } | null => {
        const targets: THREE.Object3D[] =
          splatColliderMeshes.length > 0
            ? [...splatColliderMeshes, ...teleportableFloors]
            : teleportableFloors;
        const hits = raycaster.intersectObjects(targets, false);
        for (let i = 0; i < hits.length; i++) {
          const hit = hits[i];
          if (hit.distance > maxDistance) break;
          if (hit.face) {
            _colliderNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
            _colliderWorldNormal
              .copy(hit.face.normal)
              .applyMatrix3(_colliderNormalMatrix)
              .normalize();
            // Horizontal walkable floor normal check (rejects vertical wall meshes)
            if (Math.abs(_colliderWorldNormal.y) > 0.65) {
              return { valid: true, blockedByWall: false, point: hit.point };
            }
            // Hit a physical .glb wall collider before reaching any floor -> block teleport ray
            if (hit.object.userData.isPhysicalCollider) {
              return { valid: false, blockedByWall: true, point: hit.point };
            }
          } else {
            return { valid: true, blockedByWall: false, point: hit.point };
          }
        }
        return null;
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (!currentInteractive) return;
        updatePointerRay(e);

        // Active desktop Grabbable drag on constrained horizontal floor slab
        if (grabbableManager.isGrabbing()) {
          grabbableManager.updateGrab(raycaster);
          requestRender();
          return;
        }

        if (e.buttons === 0) {
          // Hover feedback on IWSDK 3D Spatial HUD buttons
          const hudTargets = spatialHud.getRaycastTargets();
          if (hudTargets.length > 0) {
            const hudHits = raycaster.intersectObjects(hudTargets, false);
            if (hudHits.length > 0) {
              const actionId = hudHits[0].object.userData.hudActionId as
                | 'toggle-lighting'
                | 'switch-finish'
                | 'reset-scene'
                | undefined;
              spatialHud.setHoveredAction(actionId ?? null);
            } else {
              spatialHud.setHoveredAction(null);
            }
          } else {
            spatialHud.setHoveredAction(null);
          }

          // Hover feedback on IWSDK Grabbable architectural props (cyan bounding wireframe)
          if (pavilion.visible && proceduralPavilionGroup.visible) {
            grabbableManager.updateHoverFromRaycaster(raycaster);
          } else {
            grabbableManager.clearHover();
          }
        }

        const allowDesktopTeleport =
          (currentRenderMode === 'vr' || (currentRenderMode === 'splat' && colliderPaired)) &&
          currentVrNavMode === 'teleport' &&
          e.buttons === 0;

        if (!allowDesktopTeleport) {
          if (teleportArcLine.visible || cursorReticleGroup.visible) {
            teleportArcLine.visible = false;
            cursorReticleGroup.visible = false;
            requestRender();
          }
          return;
        }
        const colliderHit = raycastPhysicalFloorCollider(24);
        if (colliderHit && colliderHit.valid) {
          arcMat.color.set('#00e5ff');
          vrRingMat.color.set('#00e5ff');
          updateTeleportArc(colliderHit.point);
          requestRender();
        } else if (colliderHit && colliderHit.blockedByWall) {
          arcMat.color.set('#f59e0b');
          vrRingMat.color.set('#f59e0b');
          updateTeleportArc(colliderHit.point);
          requestRender();
        } else if (teleportArcLine.visible) {
          teleportArcLine.visible = false;
          cursorReticleGroup.visible = false;
          requestRender();
        }
      };

      const handlePointerLeave = () => {
        spatialHud.setHoveredAction(null);
        grabbableManager.clearHover();
        if (grabbableManager.isGrabbing()) {
          grabbableManager.endGrab();
          controls.enabled = true;
        }
        if (teleportArcLine.visible || cursorReticleGroup.visible) {
          teleportArcLine.visible = false;
          cursorReticleGroup.visible = false;
          requestRender();
        }
      };

      const handlePointerDown = (e: PointerEvent) => {
        if (!currentInteractive) return;
        pointerDownPos = { x: e.clientX, y: e.clientY };
        if (e.button !== 0 || vrSessionActive || arSessionActive) return;

        updatePointerRay(e);

        // Priority 1: In-world IWSDK Spatial HUD buttons
        const hudTargets = spatialHud.getRaycastTargets();
        if (hudTargets.length > 0) {
          const hudHits = raycaster.intersectObjects(hudTargets, false);
          if (hudHits.length > 0 && spatialHud.handleHit(hudHits[0].object)) {
            return;
          }
        }

        // Priority 2: Desktop fallback grab on IWSDK Grabbable props (left-click + drag on floor plane)
        if (pavilion.visible && proceduralPavilionGroup.visible) {
          if (grabbableManager.beginGrab(raycaster)) {
            controls.enabled = false;
            transitionActive = false;
            requestRender();
          }
        }
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (!currentInteractive) return;
        if (grabbableManager.isGrabbing()) {
          grabbableManager.endGrab();
          controls.enabled = currentInteractive;
          requestRender();
          return;
        }
        if (currentRenderMode !== 'vr' && !(currentRenderMode === 'splat' && colliderPaired)) return;
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 8) return;

        updatePointerRay(e);

        // Priority 1: Named spatial tour node / landmark teleport rings (single click or tap)
        if (currentRenderMode === 'vr') {
          const wpHits = raycaster.intersectObjects(vrHitTargets, false);
          if (wpHits.length > 0) {
            const wpId = wpHits[0].object.userData.waypointId as string | undefined;
            if (wpId) {
              teleportToWaypoint(wpId);
              return;
            }
          }
        }

        // Priority 2: Physical .glb Floor Collider teleportation (blocks walls, never snaps to splats)
        if (currentVrNavMode === 'teleport') {
          if (e.pointerType === 'touch') {
            const now = performance.now();
            const tapDelta = now - lastTouchTapTime;
            const tapDist = Math.hypot(e.clientX - lastTouchTapPos.x, e.clientY - lastTouchTapPos.y);
            lastTouchTapTime = now;
            lastTouchTapPos = { x: e.clientX, y: e.clientY };
            if (tapDelta > 340 || tapDist > 36) return;
          }

          const colliderHit = raycastPhysicalFloorCollider(26);
          if (colliderHit && colliderHit.valid) {
            teleportToPoint(colliderHit.point.x, colliderHit.point.y, colliderHit.point.z);
          }
        }
      };

      // Gyroscope / DeviceOrientation 360° look handler for Mobile & Tablet VR / 360° inspection
      let gyroBaseAlpha: number | null = null;
      let gyroBaseBeta: number | null = null;
      const handleDeviceOrientation = (ev: DeviceOrientationEvent) => {
        if (!currentGyroEnabled || vrSessionActive || arSessionActive) return;
        if (ev.alpha === null || ev.beta === null) return;
        if (gyroBaseAlpha === null) gyroBaseAlpha = ev.alpha;
        if (gyroBaseBeta === null) gyroBaseBeta = ev.beta;

        const yaw = THREE.MathUtils.degToRad(ev.alpha - gyroBaseAlpha);
        const pitch = THREE.MathUtils.clamp(THREE.MathUtils.degToRad(ev.beta - gyroBaseBeta), -1.05, 1.05);
        const lookDist = Math.max(0.8, camera.position.distanceTo(controls.target));
        const cosP = Math.cos(pitch);
        controls.target.set(
          camera.position.x - Math.sin(yaw) * cosP * lookDist,
          camera.position.y + Math.sin(pitch) * lookDist,
          camera.position.z - Math.cos(yaw) * cosP * lookDist
        );
        transitionActive = false;
        requestRender();
      };
      window.addEventListener('deviceorientation', handleDeviceOrientation);

      renderer.domElement.addEventListener('pointermove', handlePointerMove);
      renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);

      const handleControlStart = () => {
        transitionActive = false;
      };
      const handleControlChange = () => {
        requestRender();
      };
      controls.addEventListener('start', handleControlStart);
      controls.addEventListener('change', handleControlChange);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      };
      const onContextRestored = () => {
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const resizeObserver = new ResizeObserver(() => {
        if (!mountRef.current || vrSessionActive || arSessionActive) return;
        const w = Math.max(mountRef.current.clientWidth, 240);
        const h = Math.max(mountRef.current.clientHeight, 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      const launchWebXRSession = async (): Promise<'started' | 'unsupported' | 'error'> => {
        if (!navXr?.requestSession) return 'unsupported';
        try {
          const supported = navXr.isSessionSupported ? await navXr.isSessionSupported('immersive-vr') : false;
          if (!supported) return 'unsupported';

          const session = await navXr.requestSession('immersive-vr', {
            requiredFeatures: ['local-floor'],
            optionalFeatures: ['bounded-floor', 'hand-tracking'],
          });
          activeXrSession = session;
          renderer.xr.enabled = true;
          renderer.xr.setReferenceSpaceType('local-floor');
          await renderer.xr.setSession(session);
          vrSessionActive = true;

          // Position WebXR cameraRig at current 1:1 floor point; local-floor headset provides 1:1 eye height
          const savedDesktopCamPos = camera.position.clone();
          const savedDesktopTarget = controls.target.clone();
          cameraRig.position.set(savedDesktopCamPos.x, currentFloorY, savedDesktopCamPos.z);
          cameraRig.rotation.set(0, 0, 0);
          camera.position.set(0, 0, 0);

          let xrTeleportAiming = false;
          let xrHasTeleportHit = false;
          let snapTurnLatched = false;
          let activeGrabController: THREE.Object3D | null = null;
          let xrLastLoopTime = performance.now();

          spatialHud.group.visible = true;
          anchorSpatialHud();

          const castControllerRay = (ctrl: THREE.Object3D) => {
            _xrTempMatrix.identity().extractRotation(ctrl.matrixWorld);
            _xrRayOrigin.setFromMatrixPosition(ctrl.matrixWorld);
            _xrRayDir.set(0, 0, -1).applyMatrix4(_xrTempMatrix).normalize();
            raycaster.set(_xrRayOrigin, _xrRayDir);
          };

          const getControllerYaw = (ctrl: THREE.Object3D) => {
            _hitEuler.setFromQuaternion(ctrl.getWorldQuaternion(_hitQuat), 'YXZ');
            return _hitEuler.y;
          };

          // Trigger pull or Vision Pro / Quest Hand-Tracking Pinch -> HUD, Grabbable pinch-drag, tour pins, or teleport
          const handleControllerSelect = (event: { target: THREE.Object3D; data?: XRInputSource }) => {
            castControllerRay(event.target);

            // 1. In-world IWSDK Spatial HUD buttons
            const hudTargets = spatialHud.getRaycastTargets();
            if (hudTargets.length > 0) {
              const hudHits = raycaster.intersectObjects(hudTargets, false);
              if (hudHits.length > 0 && spatialHud.handleHit(hudHits[0].object)) {
                return;
              }
            }

            // 2. Vision Pro / Quest Hand Tracking direct pinch-and-drag via transient-pointer raycast
            const isHandPinch = Boolean(event.data?.hand || event.data?.targetRayMode === 'transient-pointer');
            if (isHandPinch && pavilion.visible && proceduralPavilionGroup.visible) {
              if (grabbableManager.beginGrab(raycaster, getControllerYaw(event.target))) {
                activeGrabController = event.target;
                return;
              }
            }

            // 3. Tour POI waypoint rings
            const wpHits = raycaster.intersectObjects(vrHitTargets, false);
            if (wpHits.length > 0) {
              const wpId = wpHits[0].object.userData.waypointId as string | undefined;
              if (wpId) {
                teleportToWaypoint(wpId);
                return;
              }
            }

            // 4. Physical .glb Floor Collider teleportation (grounded to floor normals; blocks walls)
            const colliderHit = raycastPhysicalFloorCollider(24);
            if (colliderHit && colliderHit.valid) {
              const pt = colliderHit.point;
              currentFloorY = pt.y;
              cameraRig.position.set(pt.x, pt.y, pt.z);
              if (currentRenderMode === 'splat' || hybridSplatMesh) {
                splatEngine.notifyTeleportRefinement();
              }
              anchorSpatialHud();
            }
          };

          const handleControllerSelectEnd = (event: { target: THREE.Object3D }) => {
            if (activeGrabController === event.target && grabbableManager.isGrabbing()) {
              grabbableManager.endGrab();
              activeGrabController = null;
            }
          };

          // VR Controller Squeeze Grip -> Grab & reposition architectural props, or cycle lighting if empty
          const handleControllerSqueeze = (event: { target: THREE.Object3D }) => {
            castControllerRay(event.target);
            if (pavilion.visible && proceduralPavilionGroup.visible) {
              if (grabbableManager.beginGrab(raycaster, getControllerYaw(event.target))) {
                activeGrabController = event.target;
                return;
              }
            }
            const nextLight: SpatialLightingMode =
              currentLightingMode === 'twilight'
                ? 'golden'
                : currentLightingMode === 'golden'
                ? 'clay'
                : 'twilight';
            applyLightingMode(nextLight);
            onLightingCycleRef.current?.(nextLight);
          };

          const handleControllerSqueezeEnd = (event: { target: THREE.Object3D }) => {
            if (activeGrabController === event.target && grabbableManager.isGrabbing()) {
              grabbableManager.endGrab();
              activeGrabController = null;
            }
          };

          xrControllers.forEach((ctrl) => {
            ctrl.addEventListener('selectstart', handleControllerSelect as unknown as () => void);
            ctrl.addEventListener('selectend', handleControllerSelectEnd as unknown as () => void);
            ctrl.addEventListener('squeezestart', handleControllerSqueeze as unknown as () => void);
            ctrl.addEventListener('squeezeend', handleControllerSqueezeEnd as unknown as () => void);
          });

          emitTelemetry(90);

          renderer.setAnimationLoop(() => {
            const now = performance.now();
            const dt = Math.min((now - xrLastLoopTime) / 1000, 0.05);
            xrLastLoopTime = now;

            if (activeGrabController && grabbableManager.isGrabbing()) {
              castControllerRay(activeGrabController);
              grabbableManager.updateGrab(raycaster, getControllerYaw(activeGrabController));
            } else if (xrControllers[0]) {
              castControllerRay(xrControllers[0]);
              const hudTargets = spatialHud.getRaycastTargets();
              const hudHits = hudTargets.length > 0 ? raycaster.intersectObjects(hudTargets, false) : [];
              if (hudHits.length > 0) {
                const actionId = hudHits[0].object.userData.hudActionId as
                  | 'toggle-lighting'
                  | 'switch-finish'
                  | 'reset-scene'
                  | undefined;
                spatialHud.setHoveredAction(actionId ?? null);
              } else {
                spatialHud.setHoveredAction(null);
              }
              if (pavilion.visible && proceduralPavilionGroup.visible) {
                grabbableManager.updateHoverFromRaycaster(raycaster);
              }
            }

            grabbableManager.tick(dt);
            spatialHud.tick(dt * 1000);
            if (currentRenderMode === 'splat' || hybridSplatMesh) {
              splatEngine.tick(camera, true);
            }

            const xrSession = renderer.xr.getSession();
            if (xrSession) {
              let stickForward = 0;
              let stickHorizontal = 0;
              let activeCtrlIndex = 0;

              let sourceIdx = 0;
              for (const src of xrSession.inputSources) {
                const gp = src.gamepad;
                if (gp && gp.axes && gp.axes.length >= 4) {
                  const axX = gp.axes[2] || 0;
                  const axY = gp.axes[3] || 0;
                  if (Math.abs(axY) > Math.abs(stickForward)) {
                    stickForward = axY;
                    activeCtrlIndex = Math.min(1, sourceIdx);
                  }
                  if (Math.abs(axX) > Math.abs(stickHorizontal)) {
                    stickHorizontal = axX;
                  }
                }
                sourceIdx++;
              }

              // Horizontal thumbstick flick -> 45° Snap Turn with hysteresis latch
              if (!snapTurnLatched && Math.abs(stickHorizontal) > 0.65) {
                cameraRig.rotation.y -= Math.sign(stickHorizontal) * (Math.PI / 4);
                snapTurnLatched = true;
              } else if (snapTurnLatched && Math.abs(stickHorizontal) < 0.25) {
                snapTurnLatched = false;
              }

              // Deflect thumbstick forward -> cast parabolic bezier teleport arc onto physical .glb floor colliders
              if (stickForward < -0.55) {
                xrTeleportAiming = true;
                const aimCtrl = xrControllers[activeCtrlIndex] || xrControllers[0];
                castControllerRay(aimCtrl);
                const colliderHit = raycastPhysicalFloorCollider(22);
                if (colliderHit && colliderHit.valid) {
                  arcMat.color.set('#00e5ff');
                  vrRingMat.color.set('#00e5ff');
                  _xrTeleportTarget.copy(colliderHit.point);
                  xrHasTeleportHit = true;

                  // Draw parabolic bezier arc from controller tip to floor landing reticle
                  _arcStart.copy(_xrRayOrigin);
                  _arcMid.addVectors(_arcStart, _xrTeleportTarget).multiplyScalar(0.5);
                  _arcMid.y = Math.max(_arcStart.y, _xrTeleportTarget.y) + 1.4;
                  const attr = arcGeo.getAttribute('position') as THREE.BufferAttribute;
                  for (let i = 0; i <= ARC_SEGMENTS; i++) {
                    const t = i / ARC_SEGMENTS;
                    const inv = 1 - t;
                    _arcPoint.set(
                      inv * inv * _arcStart.x + 2 * inv * t * _arcMid.x + t * t * _xrTeleportTarget.x,
                      inv * inv * _arcStart.y + 2 * inv * t * _arcMid.y + t * t * _xrTeleportTarget.y,
                      inv * inv * _arcStart.z + 2 * inv * t * _arcMid.z + t * t * _xrTeleportTarget.z
                    );
                    attr.setXYZ(i, _arcPoint.x, _arcPoint.y, _arcPoint.z);
                  }
                  attr.needsUpdate = true;
                  teleportArcLine.visible = true;
                  cursorReticleGroup.position.set(
                    _xrTeleportTarget.x,
                    _xrTeleportTarget.y + 0.05,
                    _xrTeleportTarget.z
                  );
                  cursorReticleGroup.visible = true;
                } else {
                  xrHasTeleportHit = false;
                  teleportArcLine.visible = false;
                  cursorReticleGroup.visible = false;
                }
              } else if (xrTeleportAiming && stickForward > -0.25) {
                if (xrHasTeleportHit) {
                  currentFloorY = _xrTeleportTarget.y;
                  cameraRig.position.set(_xrTeleportTarget.x, _xrTeleportTarget.y, _xrTeleportTarget.z);
                  if (currentRenderMode === 'splat' || hybridSplatMesh) {
                    splatEngine.notifyTeleportRefinement();
                  }
                  anchorSpatialHud();
                }
                xrTeleportAiming = false;
                xrHasTeleportHit = false;
                teleportArcLine.visible = false;
                cursorReticleGroup.visible = false;
              }
            }

            if (vrPanoramaSphere.visible) {
              vrPanoramaSphere.position.copy(cameraRig.position);
            }
            renderer.render(scene, camera);
          });

          session.addEventListener('end', () => {
            xrControllers.forEach((ctrl) => {
              ctrl.removeEventListener('selectstart', handleControllerSelect as unknown as () => void);
              ctrl.removeEventListener('selectend', handleControllerSelectEnd as unknown as () => void);
              ctrl.removeEventListener('squeezestart', handleControllerSqueeze as unknown as () => void);
              ctrl.removeEventListener('squeezeend', handleControllerSqueezeEnd as unknown as () => void);
            });
            if (grabbableManager.isGrabbing()) {
              grabbableManager.endGrab();
            }
            activeGrabController = null;
            teleportArcLine.visible = false;
            cursorReticleGroup.visible = false;
            spatialHud.group.visible = currentRenderMode === 'vr';
            renderer.setAnimationLoop(null);
            renderer.xr.enabled = false;
            activeXrSession = null;
            vrSessionActive = false;

            // Restore desktop OrbitControls coordinates cleanly
            cameraRig.position.set(0, 0, 0);
            cameraRig.rotation.set(0, 0, 0);
            camera.position.copy(savedDesktopCamPos);
            controls.target.copy(savedDesktopTarget);
            controls.update();

            emitTelemetry(isSoftwareGl ? 30 : 60);
            requestRender();
          });

          return 'started';
        } catch {
          return 'unsupported';
        }
      };

      const launchWebXRARSession = async (
        overlayRoot?: HTMLElement | null
      ): Promise<'started' | 'unsupported' | 'error'> => {
        if (!navXr?.requestSession) return 'unsupported';
        try {
          // Call requestSession immediately on click without awaiting isSessionSupported first
          // so Chrome/Android preserves the user-gesture activation token for camera permission.
          const optionalFeatures = ['hit-test', 'local-floor', 'local'];
          const sessionInit: WebXRSessionInitLike = {
            optionalFeatures,
            ...(overlayRoot ? { domOverlay: { root: overlayRoot } } : {}),
          };
          if (overlayRoot) {
            optionalFeatures.push('dom-overlay');
          }

          let session: XRSession;
          try {
            session = await navXr.requestSession('immersive-ar', sessionInit);
          } catch {
            session = await navXr.requestSession('immersive-ar', {
              optionalFeatures: ['local-floor', 'local'],
            });
          }
          activeXrSession = session;
          renderer.xr.enabled = true;
          renderer.xr.setReferenceSpaceType('local-floor');
          await renderer.xr.setSession(session);

          // Transparent camera passthrough environment
          arSessionActive = true;
          arSurfaceDetected = false;
          arModelPlaced = false;
          scene.background = null;
          scene.fog = null;
          renderer.setClearAlpha(0);
          skyDome.mesh.visible = false;
          siteGroup.visible = false;
          orbitOverlay.visible = false;
          vrWaypointOverlay.visible = false;
          arOverlay.visible = false;
          pavilion.visible = false;
          arHitReticle.visible = false;

          const activeScale = currentArScaleMode === 'tabletop' ? 0.02 : 1.0;
          pavilion.scale.set(activeScale, activeScale, activeScale);

          // Initialize WebXR hit-test source anchored to viewer space
          try {
            const viewerSpace = await session.requestReferenceSpace('viewer');
            const hitTestSession = session as unknown as {
              requestHitTestSource?: (opts: { space: XRReferenceSpace }) => Promise<WebXRHitTestSourceLike>;
            };
            if (hitTestSession.requestHitTestSource) {
              arHitTestSource = await hitTestSession.requestHitTestSource({ space: viewerSpace });
            }
          } catch {
            arHitTestSource = null;
          }

          // Tap / select on detected physical surface anchors the 3D pavilion at reticle pose
          const handleSelect = () => {
            if (!arHitReticle.visible) return;
            arHitReticle.matrix.decompose(_hitPos, _hitQuat, _hitScale);
            _hitEuler.setFromQuaternion(_hitQuat, 'YXZ');
            pavilion.position.copy(_hitPos);
            pavilion.rotation.set(0, _hitEuler.y, 0);
            const s = currentArScaleMode === 'tabletop' ? 0.02 : 1.0;
            pavilion.scale.set(s, s, s);
            pavilion.visible = true;
            arModelPlaced = true;
            emitTelemetry(60);
          };
          session.addEventListener('select', handleSelect);

          emitTelemetry(60);

          renderer.setAnimationLoop((_timestamp, xrFrame) => {
            const frame = xrFrame as unknown as WebXRFrameLike | undefined;
            if (frame && arHitTestSource && frame.getHitTestResults) {
              const refSpace = renderer.xr.getReferenceSpace();
              if (refSpace) {
                const hits = frame.getHitTestResults(arHitTestSource);
                if (hits.length > 0) {
                  const pose = hits[0].getPose(refSpace);
                  if (pose) {
                    arHitReticle.visible = true;
                    arHitReticle.matrix.fromArray(pose.transform.matrix);
                    if (!arSurfaceDetected) {
                      arSurfaceDetected = true;
                      emitTelemetry(60);
                    }
                  }
                } else {
                  arHitReticle.visible = false;
                  if (arSurfaceDetected) {
                    arSurfaceDetected = false;
                    emitTelemetry(60);
                  }
                }
              }
            }
            renderer.render(scene, camera);
          });

          session.addEventListener('end', () => {
            session.removeEventListener('select', handleSelect);
            if (arHitTestSource?.cancel) {
              try {
                arHitTestSource.cancel();
              } catch {
                // Ignore hit-test cancel error
              }
            }
            arHitTestSource = null;
            arHitReticle.visible = false;
            renderer.setAnimationLoop(null);
            renderer.xr.enabled = false;
            activeXrSession = null;
            arSessionActive = false;
            arSurfaceDetected = false;
            arModelPlaced = false;

            // Restore opaque architectural canvas environment
            renderer.setClearColor('#090D16', 1);
            renderer.setClearAlpha(1);
            scene.fog = new THREE.FogExp2('#0c1424', 0.012);
            skyDome.mesh.visible = true;
            siteGroup.visible = true;
            pavilion.position.set(0, 0, 0);
            pavilion.rotation.set(0, 0, 0);
            pavilion.visible = currentRenderMode !== 'splat';

            applyLightingMode(currentLightingMode);
            applyRenderMode(currentRenderMode, true);
            emitTelemetry(isSoftwareGl ? 30 : 60);
            requestRender();
          });

          return 'started';
        } catch {
          return 'unsupported';
        }
      };

      const endWebXRSession = async () => {
        if (activeXrSession) {
          try {
            await activeXrSession.end();
          } catch {
            // Ignore cleanup errors
          }
        }
      };

      controlsApiRef.current = {
        setMode: applyLightingMode,
        setFinishVariant: applyFinishVariant,
        setRenderMode: applyRenderMode,
        setArScaleMode: (nextScale: ARScaleMode) => {
          applyArScaleMode(nextScale, true);
        },
        setVrLayerMode: applyVrLayerMode,
        setGyroEnabled: (enabled: boolean) => {
          currentGyroEnabled = enabled;
          gyroBaseAlpha = null;
          gyroBaseBeta = null;
        },
        setInteractive: (enabled: boolean) => {
          currentInteractive = enabled;
          controls.enabled = enabled && !grabbableManager.isGrabbing();
          controls.enableZoom = enabled;
          controls.enableRotate = enabled;
          controls.enablePan = enabled;
          renderer.domElement.style.touchAction = enabled ? 'none' : 'pan-y';
          if (!enabled) {
            if (grabbableManager.isGrabbing()) {
              grabbableManager.endGrab();
            }
            pressedKeys.clear();
            teleportArcLine.visible = false;
            cursorReticleGroup.visible = false;
            requestRender();
          }
        },
        loadModelUrl,
        resetToProceduralModel,
        loadSplatUrl,
        resetSplatScene,
        loadPanoramaUrl,
        loadSphrSpace: async (sphrConfig: SphrSpaceConfig) => {
          const layers = extractSphrDisciplineLayers(sphrConfig);
          const loadedLayers: string[] = [];

          if (layers.webxr.meshUrl) {
            const res = await loadModelUrl(layers.webxr.meshUrl, sphrConfig.space.title);
            if (res.ok) loadedLayers.push('model');
            // Pair invisible floor/wall collision geometry from the space's .glb
            const colRes = await pairInvisibleColliderMesh(layers.webxr.meshUrl);
            if (colRes.ok) loadedLayers.push('collider');
          }

          if (layers.vizsplat.primarySplatUrl) {
            const res = await loadSplatUrl(layers.vizsplat.primarySplatUrl, sphrConfig.space.title);
            if (res.ok) loadedLayers.push('splat');
            if (layers.webxr.meshUrl && res.ok) {
              hybridSplatMesh = true;
              pavilion.visible = true;
            }
          }

          if (layers.virtualTour.entryPanoramaUrl) {
            loadPanoramaUrl(layers.virtualTour.entryPanoramaUrl);
            loadedLayers.push('panorama');
          }

          if (sphrConfig.space?.space_data?.initialPosition) {
            const pos = sphrConfig.space.space_data.initialPosition;
            camera.position.set(pos.x, pos.y, pos.z);
            controls.target.set(0, pos.y, 0);
            controls.update();
          }

          if (layers.tags.length > 0) {
            loadedLayers.push('tags');
          }

          emitTelemetry(isSoftwareGl ? 30 : 60);
          requestRender();
          return { ok: loadedLayers.length > 0, loadedLayers };
        },
        setVrNavMode: (nextNav: VRNavMode) => {
          currentVrNavMode = nextNav;
          if (nextNav === 'free-fly') {
            teleportArcLine.visible = false;
            cursorReticleGroup.visible = false;
            controls.maxDistance = 24;
          } else {
            controls.maxDistance = 8;
            const lockedY = currentFloorY + getEyeHeightOffset();
            _targetPos.set(camera.position.x, lockedY, camera.position.z);
            _targetLook.set(controls.target.x, lockedY, controls.target.z);
            transitionActive = !isSoftwareGl;
            if (isSoftwareGl) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
            }
          }
          requestRender();
        },
        setVrEyeLevel: (nextLevel: VREyeLevel) => {
          currentVrEyeLevel = nextLevel;
          if (currentRenderMode === 'vr') {
            const nextEyeY = currentFloorY + getEyeHeightOffset();
            const dy = nextEyeY - camera.position.y;
            _targetPos.set(camera.position.x, nextEyeY, camera.position.z);
            _targetLook.set(controls.target.x, controls.target.y + dy, controls.target.z);
            if (isSoftwareGl) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
            } else {
              transitionActive = true;
            }
            lastTime = performance.now();
            requestRender();
          }
        },
        setOrbitVisible: (vis: boolean) => {
          orbitOverlay.visible = vis && currentRenderMode !== 'vr' && currentRenderMode !== 'ar-sim';
          requestRender();
        },
        goToPreset: (presetKey: CameraPresetKey) => {
          const preset = CAMERA_PRESETS[presetKey];
          const s = currentRenderMode === 'ar-sim' && currentArScaleMode === 'tabletop' ? 0.025 : 1.0;
          _targetPos.set(preset.pos[0] * s, preset.pos[1] * s, preset.pos[2] * s);
          _targetLook.set(preset.target[0] * s, preset.target[1] * s, preset.target[2] * s);
          if (isSoftwareGl) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            transitionActive = false;
          } else {
            transitionActive = true;
          }
          lastTime = performance.now();
          requestRender();
        },
        teleportToWaypoint: (waypointId: string) => {
          teleportToWaypoint(waypointId, false);
        },
        launchWebXRSession,
        endWebXRSession,
        launchWebXRARSession,
        endWebXRARSession: endWebXRSession,
        setSplatBudget: (budget: number) => {
          activeSplatCount = budget;
          splatEngine.applyTuning({ budget });
          emitTelemetry(isSoftwareGl ? 30 : 60);
        },
        setSplatScale: (scale: number) => {
          currentSplatScale = scale;
          splatEngine.applyTuning({ splatScale: scale });
        },
        setPointCloudMode: (enabled: boolean) => {
          currentPointCloudMode = enabled;
          splatEngine.applyTuning({ pointCloudMode: enabled });
        },
        setSplatAntialiasing: (aa: number) => {
          currentSplatAntialiasing = aa;
          splatEngine.applyTuning({ antialiasing: aa });
        },
        setHybridSplatMesh: (enabled: boolean) => {
          hybridSplatMesh = enabled;
          const showSplats = currentRenderMode === 'splat' || hybridSplatMesh;
          pavilion.visible = currentRenderMode !== 'splat' || hybridSplatMesh;
          if (enabled && !colliderPaired) {
            void pairInvisibleColliderMesh(DEFAULT_COLLIDER_GLB_URL);
          }
          if (enabled && !importedSplatLabel) {
            void loadSplatUrl(DEFAULT_SPLAT_URL, 'Pavilion Site (.spz)');
          }
          void splatEngine.setVisible(showSplats).then(() => {
            if (showSplats) {
              splatEngine.applyTuning({
                splatScale: currentSplatScale,
                pointCloudMode: currentPointCloudMode,
                antialiasing: currentSplatAntialiasing,
                budget: activeSplatCount,
              });
            }
            emitTelemetry(isSoftwareGl ? 30 : 60);
            requestRender();
          });
        },
        triggerSplatFlyIn: () => {
          splatEngine.triggerFlyIn();
          requestRender();
        },
        pairColliderMeshUrl: pairInvisibleColliderMesh,
        resetSceneAll,
        zoomBy: (factor: number) => {
          transitionActive = false;
          _zoomDir.copy(camera.position).sub(controls.target);
          const nextDist = THREE.MathUtils.clamp(_zoomDir.length() * factor, controls.minDistance, controls.maxDistance);
          _zoomDir.setLength(nextDist);
          camera.position.copy(controls.target).add(_zoomDir);
          controls.update();
          requestRender();
        },
        setFov: (nextFov: number) => {
          camera.fov = THREE.MathUtils.clamp(nextFov, 26, 76);
          camera.updateProjectionMatrix();
          requestRender();
        },
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      if (panoramaUrl) {
        loadPanoramaUrl(panoramaUrl);
      }
      applyLightingMode(initialMode);
      applyRenderMode(renderMode, true);
      emitTelemetry(isSoftwareGl ? 30 : 60);

      return () => {
        hardwareProbeMounted = false;
        controlsApiRef.current = null;
        pressedKeys.clear();
        if (activeXrSession) {
          activeXrSession.end().catch(() => {});
        }
        renderer.setAnimationLoop(null);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('deviceorientation', handleDeviceOrientation);
        renderer.domElement.removeEventListener('pointermove', handlePointerMove);
        renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        controls.removeEventListener('start', handleControlStart);
        controls.removeEventListener('change', handleControlChange);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        disposeImportedModel();
        disposeSplatColliders();
        multiModelLoader.dispose();
        splatEngine.dispose();
        spatialHud.dispose();
        grabbableManager.dispose();
        invisibleFloorColliderGeo.dispose();
        invisibleFloorColliderMat.dispose();
        vrPanoramaTex?.dispose();

        scene.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh ||
            obj instanceof THREE.LineSegments ||
            obj instanceof THREE.Line ||
            obj instanceof THREE.Points
          ) {
            obj.geometry.dispose();
          }
        });
        [
          concreteMat,
          darkStoneMat,
          bronzeMat,
          timberMat,
          glassMat,
          waterMat,
          glowMat,
          downlightTrimMat,
          foliageMat,
          claySolidMat,
          clayGlassMat,
          wireframeMat,
          hybridGhostMat,
          vrPanoramaMat,
          groundMat,
          contactMat,
          ringMat,
          outerRingMat,
          arRingMat,
          arCornerMat,
          vrRingMat,
          vrDiscMat,
          vrBeaconMat,
          vrHitMat,
          arcMat,
          xrRayMat,
          xrTipMat,
          skyDome.material,
          ...humanScaleRef.materials,
        ].forEach((m) => m.dispose());
        concreteTex.dispose();
        contactTex.dispose();
        envTex.dispose();
        renderer.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      controlsApiRef.current?.setRenderMode(renderMode);
    }, [renderMode]);

    useEffect(() => {
      controlsApiRef.current?.setArScaleMode(arScaleMode);
    }, [arScaleMode]);

    useEffect(() => {
      controlsApiRef.current?.setVrNavMode(vrNavMode);
    }, [vrNavMode]);

    useEffect(() => {
      controlsApiRef.current?.setVrEyeLevel(vrEyeLevel);
    }, [vrEyeLevel]);

    useEffect(() => {
      controlsApiRef.current?.setVrLayerMode(vrLayerMode);
    }, [vrLayerMode]);

    useEffect(() => {
      if (panoramaUrl) {
        controlsApiRef.current?.loadPanoramaUrl(panoramaUrl);
      }
    }, [panoramaUrl]);

    useEffect(() => {
      controlsApiRef.current?.setGyroEnabled(gyroEnabled);
    }, [gyroEnabled]);

    useEffect(() => {
      controlsApiRef.current?.setOrbitVisible(showOrbitLines);
    }, [showOrbitLines]);

    useEffect(() => {
      controlsApiRef.current?.setFov(fov);
    }, [fov]);

    useEffect(() => {
      controlsApiRef.current?.setSplatBudget(splatBudget);
    }, [splatBudget]);

    useEffect(() => {
      controlsApiRef.current?.setSplatScale(splatScale);
    }, [splatScale]);

    useEffect(() => {
      controlsApiRef.current?.setPointCloudMode(pointCloudMode);
    }, [pointCloudMode]);

    useEffect(() => {
      controlsApiRef.current?.setSplatAntialiasing(splatAntialiasing);
    }, [splatAntialiasing]);

    useEffect(() => {
      controlsApiRef.current?.setInteractive(interactive);
    }, [interactive]);

    const handleModeChange = (mode: SpatialLightingMode) => {
      setLightingMode(mode);
      controlsApiRef.current?.setMode(mode);
    };

    const handlePresetChange = (preset: CameraPresetKey) => {
      setActivePreset(preset);
      controlsApiRef.current?.goToPreset(preset);
    };

    if (webglUnavailable) {
      return (
        <div className={`relative w-full h-full overflow-hidden bg-[#090D16] ${className}`}>
          <Image
            src={fallbackImage}
            alt={title}
            fill
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090D16]/85 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-xs text-[#D6DADF] flex items-center justify-between">
            <span>Interactive 3D preview requires hardware graphics acceleration</span>
            <span className="font-mono text-[#63D7E8]">Static Preview</span>
          </div>
        </div>
      );
    }

    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#090D16] select-none ${className}`}>
        <div
          ref={mountRef}
          className={`w-full h-full ${interactive ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        />

        {!hideInternalDock && (
          <>
            <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090D16]/92 border border-[#303941] text-[11px] font-mono text-[#D6DADF]">
              <Move3d className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
              <span className="truncate max-w-[230px] sm:max-w-none">{title}</span>
              {!compact && (
                <>
                  <span className="text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#929BA4] hidden sm:inline">Drag to Orbit · Scroll to Zoom</span>
                </>
              )}
            </div>

            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94%]">
              <button
                type="button"
                onClick={() => setDockCollapsed((v) => !v)}
                className="mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#090D16]/92 border border-[#303941] text-[11px] font-medium text-[#929BA4] hover:text-[#F3F0E9] transition-colors cursor-pointer whitespace-nowrap"
                aria-expanded={!dockCollapsed}
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Show Controls</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Hide Controls</span>
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 py-2 rounded-xl bg-[#090D16]/94 border border-[#303941]">
                  <div className="inline-flex items-center gap-1">
                    {[
                      { id: 'twilight' as const, label: 'Twilight', icon: Moon },
                      { id: 'golden' as const, label: 'Golden', icon: Sun },
                      { id: 'clay' as const, label: 'Clay', icon: Layers },
                    ].map((m) => {
                      const Icon = m.icon;
                      const active = lightingMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleModeChange(m.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active ? 'bg-[#63D7E8] text-[#101316]' : 'text-[#D6DADF] hover:bg-[#1B2025]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {!compact && (
                    <>
                      <span className="h-4 w-px bg-[#303941] hidden sm:block" aria-hidden="true" />
                      <div className="hidden sm:inline-flex items-center gap-1">
                        {(['hero', 'cantilever', 'aerial'] as CameraPresetKey[]).map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handlePresetChange(key)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              activePreset === key
                                ? 'bg-[#232A31] text-[#63D7E8] border border-[#63D7E8]/40'
                                : 'text-[#929BA4] hover:text-[#F3F0E9]'
                            }`}
                          >
                            {CAMERA_PRESETS[key].label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handlePresetChange('hero')}
                    aria-label="Reset 3D camera"
                    title="Reset camera"
                    className="p-1.5 rounded-lg text-[#929BA4] hover:text-[#F3F0E9] hover:bg-[#1B2025] transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }
);

export default ArchitecturalSpatialCanvas;
