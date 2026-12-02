'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { motion } from 'motion/react';
import {
  Box,
  Smartphone,
  Glasses,
  Compass,
  Sparkles,
  Film,
  Maximize2,
  Minimize2,
  RotateCcw,
  Plus,
  Minus,
  Layers,
  Orbit,
  ChevronDown,
  QrCode,
  ArrowUpRight,
  SlidersHorizontal,
  MapPin,
  MoveHorizontal,
  Play,
  Pause,
  CheckCircle2,
  X,
  Navigation,
  User,
  Move3d,
  Scan,
  Maximize,
  ExternalLink,
  Upload,
  Globe,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type {
  ARScaleMode,
  ArchitecturalFinishVariant,
  CameraPresetKey,
  SpatialLightingMode,
  SpatialRenderMode,
  SpatialRuntimeTelemetry,
  SpatialViewportHandle,
  VREyeLevel,
  VRNavMode,
  VRSceneLayerMode,
} from '@/components/landing/ArchitecturalSpatialCanvas';
import { CAMERA_PRESETS, VR_WAYPOINTS } from '@/components/landing/ArchitecturalSpatialCanvas';
import type {
  LandingTourHandle,
  LandingTourViewMetrics,
} from '@/components/landing/LandingMarzipanoViewport';
import { LANDING_TOUR_ROOMS } from '@/components/landing/LandingMarzipanoViewport';
import type { SpatialQRTarget } from '@/components/landing/SpatialQRPopover';
import type { UnifiedServiceMode } from '@/components/landing/ServiceTickerStrip';
import CoordinatedServiceNavigator from '@/components/landing/CoordinatedServiceNavigator';
import UniversalSpatialImportModal from '@/components/landing/UniversalSpatialImportModal';
import {
  ANDROID_SCENE_VIEWER_INTENT_URL,
  NORDIC_PAVILION_GLB_PATH,
  NORDIC_PAVILION_USDZ_PATH,
  detectARPlatform,
  type ARPlatformCapabilities,
} from '@/lib/webar';
import {
  UNIFIED_SPATIAL_NODES,
  classifySpatialFile,
  parseVirtualTourXmlManifest,
  requestGyroscopePermission,
  type SpatialDisciplineKey,
} from '@/lib/spatial-assets';
import {
  parseSphrBootstrapJson,
  extractSphrDisciplineLayers,
  resolvePrimaryDisciplineFromSphr,
  buildSphrBootstrapConfig,
  type SphrSpaceConfig,
} from '@/lib/xr/bootstrap';
import { decodeHdrOrExrToDataUrl } from '@/lib/xr/spatial-model-loader';

const ArchitecturalSpatialCanvas = dynamic(
  () => import('@/components/landing/ArchitecturalSpatialCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#090d16] flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#929BA4]">
        <Box className="w-5 h-5 text-cyan-400" />
        <span>Mounting WebGL2 spatial runtime…</span>
      </div>
    ),
  }
);

const LandingMarzipanoViewport = dynamic(
  () => import('@/components/landing/LandingMarzipanoViewport'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#090d16] flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#929BA4]">
        <Compass className="w-5 h-5 text-cyan-400" />
        <span>Mounting Three.js SPHR 16K 360° engine…</span>
      </div>
    ),
  }
);

interface XRServiceTabConfig {
  id: 'webxr' | 'webar' | 'virtual-reality' | 'virtual-tour' | 'vizsplat';
  code: string;
  label: string;
  shortSpec: string;
  hudBadge: string;
  experiencePath: string;
  servicePageHref: string;
  icon: React.ComponentType<{ className?: string }>;
}

const XR_TABS: XRServiceTabConfig[] = [
  {
    id: 'webxr',
    code: 'XR 01',
    label: 'WebXR',
    shortSpec: 'Interactive 3D Spatial Architecture',
    hudBadge: 'Interactive WebXR Architecture Preview · IWSDK · AR orbit preview',
    experiencePath: '/experience/nordic-pavilion-webxr',
    servicePageHref: '/xr-world/webxr',
    icon: Box,
  },
  {
    id: 'webar',
    code: 'XR 02',
    label: 'WebAR',
    shortSpec: 'Tabletop Scale AR · iOS Quick Look & QR',
    hudBadge: 'Interactive WebAR Scale Preview · USDZ / GLB · Tabletop anchor reticle',
    experiencePath: '/experience/monolith-facade-webar',
    servicePageHref: '/xr-world/webar',
    icon: Smartphone,
  },
  {
    id: 'virtual-reality',
    code: 'XR 03',
    label: 'Virtual Reality',
    shortSpec: '1:1 Headset-Ready WebXR VR',
    hudBadge: 'Headset-Ready 1:1 WebXR VR · Quest 3 & Vision Pro · 90 FPS target',
    experiencePath: '/experience/alpine-gallery-vr',
    servicePageHref: '/xr-world/virtual-reality',
    icon: Glasses,
  },
  {
    id: 'virtual-tour',
    code: 'XR 04',
    label: 'Virtual Tour',
    shortSpec: '16K Three.js SPHR + 60fps Radar',
    hudBadge: '16K Three.js SPHR + 60fps Radar · Multi-room navigation & floorplan minimap',
    experiencePath: '/virtual-tour/obsidian-pavilion-tour',
    servicePageHref: '/xr-world/virtual-tour',
    icon: Compass,
  },
  {
    id: 'vizsplat',
    code: 'XR 05',
    label: 'VizSplat',
    shortSpec: '3D Gaussian Splatting Capture',
    hudBadge: 'VizSplat 3D Gaussian Splatting · Depth-sorted WebGL2 splats · 50k–500k budget',
    experiencePath: '/experience/heritage-conservatory-vizsplat',
    servicePageHref: '/xr-world/vizsplat',
    icon: Sparkles,
  },
];

const STUDIO_STILL_PLATES = [
  {
    id: 'pavilion-twilight',
    label: 'Nordic Pavilion · 8K Blue Hour',
    image: '/images/viztr/hero-pavilion.jpg',
  },
  {
    id: 'solarium-interior',
    label: 'Solarium Penthouse · 8K Daylight',
    image: '/images/viztr/studio-interior.jpg',
  },
];

const REEL_CHAPTERS = [
  {
    id: 'ch-01',
    code: '00:00',
    title: 'Twilight Coastal Arrival',
    camera: 'Aerial Crane · 24mm Anamorphic',
    image: '/images/viztr/studio-animation.jpg',
  },
  {
    id: 'ch-02',
    code: '00:18',
    title: 'Limestone Atrium Steadicam',
    camera: 'Eye-Level Glide · 35mm Prime',
    image: '/images/viztr/studio-walkthrough.jpg',
  },
  {
    id: 'ch-03',
    code: '00:36',
    title: 'Cantilevered Pavilion Sweep',
    camera: 'Low-Angle Dolly · 60fps',
    image: '/images/viztr/hero-pavilion.jpg',
  },
  {
    id: 'ch-04',
    code: '00:52',
    title: 'Double-Height Salon Dusk',
    camera: 'Interior Pan · Spectral Grade',
    image: '/images/viztr/studio-interior.jpg',
  },
];

interface LiveXRWorldDashboardProps {
  activeService: UnifiedServiceMode;
  onSelectService: (service: UnifiedServiceMode) => void;
  onOpenQR: (target: SpatialQRTarget) => void;
}

export default function LiveXRWorldDashboard({
  activeService,
  onSelectService,
  onOpenQR,
}: LiveXRWorldDashboardProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const viewportShellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<SpatialViewportHandle | null>(null);
  const tourRef = useRef<LandingTourHandle | null>(null);
  const arDomOverlayRef = useRef<HTMLDivElement | null>(null);
  const stillCompareRef = useRef<HTMLDivElement | null>(null);
  const stillDraggingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const createdObjectUrlsRef = useRef<string[]>([]);
  const pendingModelLoadRef = useRef<{ url: string; label: string; kind: 'model' | 'splat' } | null>(null);

  const [inViewport, setInViewport] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState(100);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('hero');
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [lightingMode, setLightingMode] = useState<SpatialLightingMode>('twilight');
  const [showOrbitLines, setShowOrbitLines] = useState(true);
  const [simulateAr, setSimulateAr] = useState(false);
  const [arScaleMode, setArScaleMode] = useState<ARScaleMode>('tabletop');
  const [arStatusNotice, setArStatusNotice] = useState<string | null>(null);
  const [arPlatform, setArPlatform] = useState<ARPlatformCapabilities>({
    isIOS: false,
    supportsQuickLook: false,
    isAndroid: false,
    isMobile: false,
  });
  const [fov, setFov] = useState(42);
  const [tourFov, setTourFov] = useState(80);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [activeTourRoomId, setActiveTourRoomId] = useState<string>('salon');
  const [tourMetrics, setTourMetrics] = useState<LandingTourViewMetrics>({
    yawRad: 0,
    pitchRad: 0,
    fovDeg: 80,
    ready: false,
  });
  const [activeVrWaypoint, setActiveVrWaypoint] = useState<string>('salon');
  const [vrNavMode, setVrNavMode] = useState<VRNavMode>('teleport');
  const [vrEyeLevel, setVrEyeLevel] = useState<VREyeLevel>('standing');
  const [vrLayerMode, setVrLayerMode] = useState<VRSceneLayerMode>('geometry-3d');
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [customPanoramaUrl, setCustomPanoramaUrl] = useState<string | null>(null);
  const [customUsdzUrl, setCustomUsdzUrl] = useState<string | null>(null);
  const [ingestedAssetNotice, setIngestedAssetNotice] = useState<string | null>(null);
  const [isLoadingAsset, setIsLoadingAsset] = useState(false);
  const [vrGuideModalOpen, setVrGuideModalOpen] = useState(false);
  const [vrStatus, setVrStatus] = useState<string | null>(null);
  const [splatBudget, setSplatBudget] = useState<number>(200000);
  const [splatScale, setSplatScale] = useState<number>(1.0);
  const [pointCloudMode, setPointCloudMode] = useState<boolean>(false);
  const [splatAntialiasing, setSplatAntialiasing] = useState<number>(0.35);
  const [finishVariant, setFinishVariant] = useState<ArchitecturalFinishVariant>('travertine');
  const [customStillPlate, setCustomStillPlate] = useState<{ label: string; image: string } | null>(null);
  const [customAnimationVideo, setCustomAnimationVideo] = useState<{ label: string; url: string } | null>(null);
  const [telemetry, setTelemetry] = useState<SpatialRuntimeTelemetry>({
    fps: 60,
    frameTimeMs: 16.4,
    webgl2: true,
    webgpuSupported: false,
    isSoftwareGl: false,
    activeSplatCount: 200000,
    assetsLoaded: true,
    assetLoadProgress: null,
    vrHeadsetSupported: false,
    vrSessionActive: false,
    vrLayerMode: 'geometry-3d',
    finishVariant: 'travertine',
    cameraYawDeg: 0,
    importedModelLabel: null,
    importedSplatLabel: null,
    panoramaReady: false,
    arSupported: false,
    arSessionActive: false,
    arSurfaceDetected: false,
    arModelPlaced: false,
  });

  // Studio -> Still interactive Clay vs 8K lighting slider state
  const [stillPlateIdx, setStillPlateIdx] = useState(0);
  const [stillSplit, setStillSplit] = useState(46);

  // Studio -> Animation interactive 4K reel player state
  const [reelChapterIdx, setReelChapterIdx] = useState(0);
  const [reelPlaying, setReelPlaying] = useState(true);
  const [reelProgress, setReelProgress] = useState(0);

  // IntersectionObserver lazy hydration for sub-2s First Contentful Paint
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || inViewport) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inViewport]);

  // Sync Fullscreen API state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Detect iOS Quick Look / Android Scene Viewer platform capabilities once on mount
  useEffect(() => {
    setArPlatform(detectARPlatform());
  }, []);

  // Revoke any browser-created Object URLs on unmount to prevent memory leaks
  useEffect(() => {
    const urlsRef = createdObjectUrlsRef;
    return () => {
      urlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      urlsRef.current = [];
    };
  }, []);

  // Automatically sync mode-specific flags when switching services
  useEffect(() => {
    if (activeService === 'webar') {
      setSimulateAr(true);
    } else if (activeService === 'webxr' || activeService === 'vizsplat' || activeService === 'virtual-reality') {
      setSimulateAr(false);
    }
    setVrStatus(null);
    setVrGuideModalOpen(false);
    setArStatusNotice(null);
  }, [activeService]);

  // Flush any queued 3D model or Gaussian Splat import once the spatial canvas mounts
  useEffect(() => {
    if (
      activeService === 'virtual-tour' ||
      activeService === 'still-renders' ||
      activeService === 'walkthrough-animation'
    ) {
      return;
    }
    const pending = pendingModelLoadRef.current;
    if (!pending) return;
    const timer = window.setTimeout(async () => {
      if (!canvasRef.current || !pendingModelLoadRef.current) return;
      const item = pendingModelLoadRef.current;
      pendingModelLoadRef.current = null;
      setIsLoadingAsset(true);
      setImportProgress(20);
      if (item.kind === 'splat') {
        const res = await canvasRef.current.loadSplatUrl(item.url, item.label);
        setIsLoadingAsset(false);
        setImportProgress(100);
        if (res.ok) {
          setIngestedAssetNotice(
            `Loaded ${item.label} · ${res.format.toUpperCase()} (${res.splatCount.toLocaleString()} splats)`
          );
          setImportError(null);
        } else {
          setImportError(res.error || `Failed to decode ${item.label}`);
          setIngestedAssetNotice(`Could not parse ${item.label}: ${res.error || 'Invalid splat'}`);
        }
      } else {
        const res = await canvasRef.current.loadModelUrl(item.url, item.label);
        setIsLoadingAsset(false);
        setImportProgress(100);
        if (res.ok) {
          setIngestedAssetNotice(
            `Loaded ${item.label} · 1:1 Metric Scale (${res.triangles.toLocaleString()} tris)`
          );
          setImportError(null);
        } else {
          setImportError(res.error || `Failed to parse ${item.label}`);
          setIngestedAssetNotice(`Could not parse ${item.label}: ${res.error || 'Invalid 3D mesh'}`);
        }
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeService, inViewport]);

  // Advance 4K cinema reel timeline smoothly when Studio -> Animation is active
  useEffect(() => {
    if (activeService !== 'walkthrough-animation' || !reelPlaying) return;
    const timer = window.setInterval(() => {
      setReelProgress((prev) => {
        if (prev >= 100) {
          setReelChapterIdx((idx) => (idx + 1) % REEL_CHAPTERS.length);
          return 0;
        }
        return prev + 2.5;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [activeService, reelPlaying]);

  const isStudioStill = activeService === 'still-renders';
  const isStudioAnimation = activeService === 'walkthrough-animation';
  const isStudioPreview = isStudioStill || isStudioAnimation;
  const isVRMode = activeService === 'virtual-reality';
  const isARActive =
    !isStudioPreview &&
    !isVRMode &&
    activeService !== 'virtual-tour' &&
    (activeService === 'webar' || simulateAr);
  const isIOSNativeAR = arPlatform.supportsQuickLook || arPlatform.isIOS;
  const activeXRConfig = XR_TABS.find((t) => t.id === activeService) || XR_TABS[0];

  const resolvedRenderMode: SpatialRenderMode = useMemo(() => {
    if (activeService === 'vizsplat') return 'splat';
    if (activeService === 'virtual-reality') return 'vr';
    if (simulateAr || activeService === 'webar') return 'ar-sim';
    return 'architectural';
  }, [activeService, simulateAr]);

  const activeTourRoom = useMemo(
    () => LANDING_TOUR_ROOMS.find((r) => r.id === activeTourRoomId) || LANDING_TOUR_ROOMS[0],
    [activeTourRoomId]
  );

  const activeVrPanoramaUrl = customPanoramaUrl || activeTourRoom.url;
  const activeUsdzPath = customUsdzUrl || NORDIC_PAVILION_USDZ_PATH;

  // Sync React state when the 3D canvas/WebXR controller selects a waypoint (no back-call into canvas)
  const handleCanvasWaypointSync = useCallback((nodeId: string) => {
    setActiveVrWaypoint(nodeId);
    if (UNIFIED_SPATIAL_NODES.some((n) => n.id === nodeId)) {
      setActiveTourRoomId(nodeId);
    }
  }, []);

  // Synchronize Virtual Tour nodes and 1:1 VR waypoints simultaneously from UI controls
  const handleSelectUnifiedNode = useCallback(
    (nodeId: string) => {
      setActiveVrWaypoint(nodeId);
      if (UNIFIED_SPATIAL_NODES.some((n) => n.id === nodeId)) {
        setActiveTourRoomId(nodeId);
      }
      if (activeService === 'virtual-reality') {
        canvasRef.current?.teleportToWaypoint(nodeId);
      }
    },
    [activeService]
  );

  const handleToggleGyro = useCallback(async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      setIngestedAssetNotice('Gyroscope 360° look disabled.');
      return;
    }
    const status = await requestGyroscopePermission();
    if (status === 'granted') {
      setGyroEnabled(true);
      setIngestedAssetNotice('Gyroscope 360° look enabled — tilt or pan device to inspect.');
    } else if (status === 'denied') {
      setIngestedAssetNotice('Motion sensor permission denied by browser — using touch/drag look.');
    } else {
      setIngestedAssetNotice('Gyroscope unavailable on this device — using drag/mouse look.');
    }
  }, [gyroEnabled]);

  const handleLoadSampleGlb = useCallback(async () => {
    setIsLoadingAsset(true);
    setIngestedAssetNotice('Loading Nordic Pavilion (.glb) via GLTFLoader + Draco…');
    const res = await canvasRef.current?.loadModelUrl(
      NORDIC_PAVILION_GLB_PATH,
      'nordic-pavilion.glb'
    );
    setIsLoadingAsset(false);
    if (res?.ok) {
      setIngestedAssetNotice(
        `Loaded nordic-pavilion.glb · 1:1 Metric Scale (${res.triangles.toLocaleString()} tris)`
      );
    } else {
      setIngestedAssetNotice(
        `Unable to load sample GLB: ${res?.error || 'Runtime not ready'}`
      );
    }
  }, []);

  const handleResetImportedModel = useCallback(() => {
    canvasRef.current?.resetToProceduralModel();
    void canvasRef.current?.resetSplatScene();
    setCustomPanoramaUrl(null);
    setCustomUsdzUrl(null);
    setCustomStillPlate(null);
    setCustomAnimationVideo(null);
    setImportError(null);
    setIngestedAssetNotice('Restored default 1:1 Nordic Pavilion architecture, splat & 360° tour nodes.');
  }, []);

  const ingestSpatialSource = useCallback(
    async (
      sourceUrl: string,
      label: string,
      options?: { isLocalFile?: boolean; targetService?: SpatialDisciplineKey; rawFile?: File }
    ) => {
      const targetDiscipline = options?.targetService ?? (activeService as SpatialDisciplineKey);
      const kind = classifySpatialFile(label, targetDiscipline);
      if (!kind) {
        const msg =
          'Unsupported format. Choose .spz/.splat/.ply/.sog/.ksplat, .glb/.gltf/.usdz/.obj/.fbx, 360°/.xml, .exr/.hdr/.png/.jpg, or .mp4/.webm.';
        setImportError(msg);
        setIngestedAssetNotice(msg);
        return;
      }

      setImportError(null);
      setImportProgress(12);

      const sanitizedUrl = sourceUrl.trim();

      // 1. Gaussian Splats (.spz, .splat, .ply, .sog, .ksplat)
      if (kind === 'spz' || kind === 'splat' || kind === 'ply' || kind === 'sog' || kind === 'ksplat') {
        if (!canvasRef.current || activeService !== 'vizsplat' || !inViewport) {
          pendingModelLoadRef.current = { url: sanitizedUrl, label, kind: 'splat' };
          setInViewport(true);
          onSelectService('vizsplat');
          setIngestedAssetNotice(`Streaming ${label} into SparkJS 2.0 VizSplat engine…`);
          setImportModalOpen(false);
          return;
        }
        setIsLoadingAsset(true);
        const res = await canvasRef.current.loadSplatUrl(sanitizedUrl, label);
        setIsLoadingAsset(false);
        setImportProgress(100);
        if (res.ok) {
          setIngestedAssetNotice(
            `Loaded ${label} · ${res.format.toUpperCase()} (${res.splatCount.toLocaleString()} splats)`
          );
          setImportModalOpen(false);
        } else {
          setImportError(res.error || `Failed to decode ${label}`);
        }
        return;
      }

      // 2. 3D Meshes (.glb, .gltf, .obj, .fbx, .usdz)
      if (kind === 'glb' || kind === 'gltf' || kind === 'obj' || kind === 'fbx' || kind === 'usdz') {
        if (kind === 'usdz') {
          setCustomUsdzUrl(sanitizedUrl);
        }
        const canMountDirectly =
          canvasRef.current &&
          inViewport &&
          activeService !== 'virtual-tour' &&
          activeService !== 'vizsplat' &&
          !isStudioPreview;
        if (!canMountDirectly) {
          pendingModelLoadRef.current = { url: sourceUrl, label, kind: 'model' };
          setInViewport(true);
          onSelectService(options?.targetService || (kind === 'usdz' ? 'webar' : 'webxr'));
          setIngestedAssetNotice(`Mounting ${label} with 1:1 floor collider…`);
          setImportModalOpen(false);
          return;
        }
        setIsLoadingAsset(true);
        const res = await canvasRef.current.loadModelUrl(sanitizedUrl, label);
        setIsLoadingAsset(false);
        setImportProgress(100);
        if (res.ok) {
          setIngestedAssetNotice(
            `Imported ${label} · 1:1 Metric Scale (${res.triangles.toLocaleString()} tris)`
          );
          setImportModalOpen(false);
        } else if (kind === 'usdz') {
          setIngestedAssetNotice(`Registered ${label} for Apple iOS AR Quick Look (.usdz).`);
          setImportModalOpen(false);
        } else {
          setImportError(res.error || `Failed to parse ${label}`);
        }
        return;
      }

      // 3. Virtual Tour XML Package Manifest (.xml)
      if (kind === 'xml-manifest') {
        try {
          setIsLoadingAsset(true);
          setImportProgress(40);
          const xmlText = options?.rawFile
            ? await options.rawFile.text()
            : await fetch(sanitizedUrl).then((r) => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.text();
              });
          const parsed = parseVirtualTourXmlManifest(
            xmlText,
            options?.isLocalFile ? undefined : sanitizedUrl
          );
          setIsLoadingAsset(false);
          setImportProgress(100);
          if (parsed.scenes.length > 0) {
            const firstScene = parsed.scenes[0];
            setCustomPanoramaUrl(firstScene.panoramaUrl);
            canvasRef.current?.loadPanoramaUrl(firstScene.panoramaUrl);
            setInViewport(true);
            onSelectService('virtual-tour');
            setIngestedAssetNotice(
              `Parsed XML tour manifest (${parsed.scenes.length} scene${parsed.scenes.length > 1 ? 's' : ''}) · Mounted "${firstScene.title}"`
            );
            setImportModalOpen(false);
          } else {
            setImportError('XML manifest parsed, but no <scene>/<sphere url="..."> panorama nodes were found.');
          }
        } catch (err) {
          setIsLoadingAsset(false);
          setImportError(err instanceof Error ? err.message : 'Failed to parse XML tour manifest');
        }
        return;
      }

      // SPHR Unified Space Manifest (.json / bootstrap.json)
      if (kind === 'sphr-bootstrap') {
        try {
          setIsLoadingAsset(true);
          setImportProgress(30);
          const jsonText = options?.rawFile
            ? await options.rawFile.text()
            : await fetch(sanitizedUrl).then((r) => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.text();
              });
          const parsed = parseSphrBootstrapJson(jsonText);
          if (!parsed.valid || !parsed.config) {
            throw new Error(parsed.error || 'Invalid SPHR bootstrap configuration schema.');
          }
          const layers = extractSphrDisciplineLayers(parsed.config);
          const primaryDiscipline = resolvePrimaryDisciplineFromSphr(parsed.config);

          setInViewport(true);
          onSelectService(primaryDiscipline);

          if (canvasRef.current) {
            await canvasRef.current.loadSphrSpace(parsed.config);
          }
          if (layers.virtualTour.entryPanoramaUrl) {
            setCustomPanoramaUrl(layers.virtualTour.entryPanoramaUrl);
          }
          if (layers.webar.modelUrl?.endsWith('.usdz')) {
            setCustomUsdzUrl(layers.webar.modelUrl);
          }

          setIsLoadingAsset(false);
          setImportProgress(100);
          setIngestedAssetNotice(
            `Loaded SPHR Space "${parsed.config.space.title}" · Calibrated 5 disciplines (${parsed.config.space.type})`
          );
          setImportModalOpen(false);
        } catch (err: any) {
          setIsLoadingAsset(false);
          setImportError(err?.message || 'Failed to parse SPHR bootstrap JSON');
        }
        return;
      }

      // 4. Studio Still Renders (.exr, .hdr, .png, .jpg)
      if (kind === 'exr' || kind === 'hdr' || kind === 'still-image') {
        try {
          setIsLoadingAsset(true);
          setImportProgress(35);
          const resolvedImg =
            kind === 'exr' || kind === 'hdr'
              ? await decodeHdrOrExrToDataUrl(sanitizedUrl, kind)
              : sanitizedUrl;
          setIsLoadingAsset(false);
          setImportProgress(100);
          setCustomStillPlate({ label, image: resolvedImg });
          setInViewport(true);
          onSelectService('still-renders');
          setIngestedAssetNotice(`Mounted ${label} in Studio Clay vs. Final 8K Still viewport.`);
          setImportModalOpen(false);
        } catch (err) {
          setIsLoadingAsset(false);
          setImportError(err instanceof Error ? err.message : `Unable to decode ${label}`);
        }
        return;
      }

      // 5. Studio Animation 4K Video (.mp4, .webm)
      if (kind === 'video') {
        setImportProgress(100);
        setCustomAnimationVideo({ label, url: sanitizedUrl });
        setInViewport(true);
        onSelectService('walkthrough-animation');
        setIngestedAssetNotice(`Mounted 4K cinema video stream (${label}).`);
        setImportModalOpen(false);
        return;
      }

      // 6. 360° Equirectangular Panorama (.jpg, .webp, .png)
      setImportProgress(100);
        setCustomPanoramaUrl(sanitizedUrl);
        canvasRef.current?.loadPanoramaUrl(sanitizedUrl);
      if (options?.targetService === 'virtual-tour' || activeService !== 'virtual-reality') {
        setInViewport(true);
        onSelectService('virtual-tour');
      } else if (vrLayerMode === 'geometry-3d') {
        setVrLayerMode('panorama-360');
      }
      setIngestedAssetNotice(
        `Loaded 360° equirectangular panorama (${label}) into Virtual Tour & VR skybox.`
      );
      setImportModalOpen(false);
    },
    [activeService, inViewport, isStudioPreview, onSelectService, vrLayerMode]
  );

  const handleLocalFileImport = useCallback(
    (file: File) => {
      const objectUrl = URL.createObjectURL(file);
      createdObjectUrlsRef.current.push(objectUrl);
      void ingestSpatialSource(objectUrl, file.name, { isLocalFile: true, rawFile: file });
    },
    [ingestSpatialSource]
  );

  const handleRemoteUrlStream = useCallback(
    (url: string, label?: string, targetService?: SpatialDisciplineKey) => {
      const cleanUrl = url.trim();
      const cleanLabel = label || cleanUrl.split('/').pop()?.split('?')[0] || 'Remote Stream';
      void ingestSpatialSource(cleanUrl, cleanLabel, { isLocalFile: false, targetService });
    },
    [ingestSpatialSource]
  );

  const handleAssetFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      handleLocalFileImport(file);
    },
    [handleLocalFileImport]
  );

  const updateStillSplitFromClientX = useCallback((clientX: number) => {
    const rect = stillCompareRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setStillSplit(Math.max(5, Math.min(95, pct)));
  }, []);

  const handleSelectPreset = (preset: CameraPresetKey) => {
    setCameraPreset(preset);
    setPresetMenuOpen(false);
    if (preset === 'aerial') {
      setLightingMode('twilight');
      canvasRef.current?.setLightingMode('twilight');
    }
    canvasRef.current?.goToPreset(preset);
  };

  const handleToggleClay = () => {
    const next: SpatialLightingMode = lightingMode === 'clay' ? 'twilight' : 'clay';
    setLightingMode(next);
    canvasRef.current?.setLightingMode(next);
  };

  const handleToggleTwilightGolden = () => {
    const next: SpatialLightingMode = lightingMode === 'golden' ? 'twilight' : 'golden';
    setLightingMode(next);
    canvasRef.current?.setLightingMode(next);
  };

  const handleZoomIn = () => {
    if (activeService === 'virtual-tour') {
      tourRef.current?.zoomBy(0.84);
      setTourFov((v) => Math.max(44, Math.round(v * 0.86)));
    } else {
      canvasRef.current?.zoomBy(0.84);
    }
  };

  const handleZoomOut = () => {
    if (activeService === 'virtual-tour') {
      tourRef.current?.zoomBy(1.18);
      setTourFov((v) => Math.min(108, Math.round(v * 1.15)));
    } else {
      canvasRef.current?.zoomBy(1.18);
    }
  };

  const handleRecenter = () => {
    if (activeService === 'virtual-tour') {
      setTourFov(80);
      tourRef.current?.recenter();
      return;
    }
    if (activeService === 'virtual-reality') {
      handleSelectUnifiedNode('salon');
      setFov(52);
      canvasRef.current?.setFov(52);
      return;
    }
    if (isARActive) {
      setFov(42);
      canvasRef.current?.setFov(42);
      canvasRef.current?.setArScaleMode(arScaleMode);
      return;
    }
    setCameraPreset('hero');
    setFov(42);
    canvasRef.current?.setFov(42);
    canvasRef.current?.recenter();
  };

  const handleToggleFullscreen = useCallback(async () => {
    const target = viewportShellRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in nested iframes; ignore cleanly
    }
  }, []);

  const handleRequestVRSession = async () => {
    if (telemetry.vrSessionActive) {
      await canvasRef.current?.endWebXRSession();
      setVrStatus(null);
      return;
    }
    const result = await canvasRef.current?.launchWebXRSession();
    if (result === 'started') {
      setVrStatus('WebXR immersive-vr stereo session active (local-floor + controllers/hands).');
      setVrGuideModalOpen(false);
      return;
    }
    setVrStatus('No VR headset detected — running desktop 6DOF simulation mode.');
    setVrGuideModalOpen(true);
  };

  const handleRequestWebXRARSession = async () => {
    if (telemetry.arSessionActive) {
      await canvasRef.current?.endWebXRARSession();
      setArStatusNotice(null);
      return;
    }
    const result = await canvasRef.current?.launchWebXRARSession(arDomOverlayRef.current);
    if (result === 'started') {
      setArStatusNotice('WebXR AR hit-test active — point camera at a flat surface and tap to anchor.');
      return;
    }
    setArStatusNotice('Direct WebXR AR requires an ARCore/WebXR browser — opening Mobile QR & USDZ launcher.');
    openActiveQR(true);
  };

  const handleTourViewMetrics = useCallback((metrics: LandingTourViewMetrics) => {
    setTourMetrics(metrics);
    if (metrics.fovDeg >= 40 && metrics.fovDeg <= 115) {
      setTourFov(metrics.fovDeg);
    }
  }, []);

  const openActiveQR = (forceWebAR = false) => {
    const useWebAR = forceWebAR || activeService === 'webar' || simulateAr;
    onOpenQR({
      title: useWebAR
        ? 'Nordic Pavilion — Native Mobile WebAR'
        : `${activeXRConfig.label} — Mobile AR / XR Launch`,
      subtitle: useWebAR
        ? 'Scan with your iPhone or Android camera to immediately place the Nordic Pavilion on your table via Apple Quick Look (.usdz) or Google Scene Viewer (.glb).'
        : 'Scan on iOS Safari or Android Chrome to project and orbit the architectural model with zero app install.',
      experiencePath: useWebAR ? '/ar-launch' : activeXRConfig.experiencePath,
      formatLabel: useWebAR ? 'WebAR · iOS Quick Look & Scene Viewer' : `${activeXRConfig.label} · Quick Look`,
      isWebAR: useWebAR,
      usdzPath: activeUsdzPath,
      androidIntentUrl: ANDROID_SCENE_VIEWER_INTENT_URL,
    });
  };

  const activeStillPlate = customStillPlate
    ? { id: 'custom-still', label: customStillPlate.label, image: customStillPlate.image }
    : STUDIO_STILL_PLATES[stillPlateIdx];
  const activeReelChapter = REEL_CHAPTERS[reelChapterIdx];

  return (
    <section
      id="xr-world-dashboard"
      ref={sectionRef}
      aria-label="Integrated Live XR World Dashboard"
      className="relative py-12 sm:py-16 bg-[var(--vz-bg-canvas)] border-b border-[var(--vz-border)] scroll-mt-20"
    >
      {/* Hidden Multi-Format Spatial Asset Ingestion Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".spz,.splat,.ply,.sog,.ksplat,.glb,.gltf,.usdz,.obj,.fbx,.jpg,.jpeg,.webp,.png,.xml,.exr,.hdr,.mp4,.webm"
        onChange={handleAssetFileUpload}
        className="hidden"
        aria-label="Import 3D asset, Gaussian splat, panorama, still render, or video"
      />
      <div className="vz-container space-y-6">
        {/* Section Intro + Direct Full Hub Link */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[var(--vz-accent)] font-semibold">
              <span>Live Spatial &amp; Studio Runtime</span>
              <span aria-hidden="true">·</span>
              <span>2 Studio + 5 Browser-Native XR World Disciplines</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Test Every VizTR Format Directly Inside Your Browser
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openActiveQR(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-semibold text-[var(--vz-text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              <span>Launch WebAR via QR / QuickLook</span>
            </button>
            <Link
              href="/xr-world"
              prefetch={false}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Full XR World Hub</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Obsidian Glassmorphic Full-Width Dashboard Viewport Container */}
        <motion.div
          ref={viewportShellRef}
          layout
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className={`bg-[#090d16] border border-white/10 shadow-2xl overflow-hidden flex flex-col text-[#F3F0E9] ${
            isFullscreen ? 'rounded-none h-screen w-screen' : 'rounded-2xl'
          }`}
        >
          {/* Interactive 5-Service XR Switcher Bar */}
          <div className="px-3 sm:px-4 py-3 border-b border-white/10 bg-[#0c1220] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Switch live XR World discipline"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 xl:pb-0"
            >
              {XR_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeService === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setInViewport(true);
                      onSelectService(tab.id);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-cyan-400 bg-cyan-950/45 text-cyan-300'
                        : 'border-white/10 bg-[#101829]/70 text-[#D6DADF] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-300' : 'text-[#63D7E8]/70'}`} />
                    <span className="text-[10px] opacity-65">{tab.code}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Top Action Bar: Camera Presets + Reset + Fullscreen + Real Telemetry */}
            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2">
              {activeService !== 'virtual-tour' && !isStudioPreview && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPresetMenuOpen((o) => !o)}
                    aria-expanded={presetMenuOpen}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-mono text-[#F3F0E9] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>CAMERA PRESETS: {CAMERA_PRESETS[cameraPreset].label}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-cyan-300" />
                  </button>

                  {presetMenuOpen && (
                    <div className="absolute left-0 xl:left-auto xl:right-0 mt-1.5 w-56 rounded-xl border border-white/15 bg-[#0c1220] shadow-2xl z-40 py-1.5">
                      {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleSelectPreset(key)}
                          className={`w-full px-3.5 py-2 text-left text-xs font-mono transition-colors cursor-pointer flex items-center justify-between ${
                            cameraPreset === key
                              ? 'bg-cyan-950/50 text-cyan-300 font-semibold'
                              : 'text-[#D6DADF] hover:bg-white/5'
                          }`}
                        >
                          <span>{CAMERA_PRESETS[key].label}</span>
                          {cameraPreset === key && <span className="text-[10px]">Active</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    setImportModalOpen(true);
                  }}
                  title="Import local file or stream remote asset URL"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-400/55 bg-cyan-950/55 hover:bg-cyan-900/65 hover:border-[#00e5ff] text-xs font-mono font-semibold text-cyan-200 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_-6px_rgba(0,229,255,0.65)]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#00e5ff]" />
                  <span>Import / Load File ⇪</span>
                </button>

                {!isStudioPreview && (
                  <button
                    type="button"
                    onClick={handleRecenter}
                    title="Reset View / Recenter"
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-mono text-[#D6DADF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title="Toggle Full-Screen Mode"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-mono text-[#D6DADF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full-Screen'}</span>
                </button>
              </div>

              <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-[#090d16] text-[11px] font-mono text-[#929BA4] tabular-nums whitespace-nowrap">
                {isVRMode ? (
                  <>
                    <span className="text-amber-300 font-semibold">Mode: 1:1 Scale Virtual Reality</span>
                    <span className="text-white/25" aria-hidden="true">|</span>
                    <span className="text-cyan-300 font-semibold">
                      {telemetry.vrSessionActive
                        ? 'WebXR Headset Active'
                        : telemetry.vrHeadsetSupported
                        ? 'WebXR Headset Ready'
                        : 'Desktop 6DOF Active'}
                    </span>
                    <span className="text-white/25" aria-hidden="true">|</span>
                    <span className="text-emerald-300 font-semibold">{telemetry.fps} FPS</span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>
                        Status:{' '}
                        {activeService === 'virtual-tour' && !tourMetrics.ready
                          ? 'Loading 360°…'
                          : telemetry.assetsLoaded
                          ? 'Assets Loaded ✓'
                          : 'Preparing…'}
                      </span>
                    </span>
                    <span className="text-white/25" aria-hidden="true">|</span>
                    <span className="text-cyan-300 font-semibold">
                      {isStudioStill ? '8K UHD' : isStudioAnimation ? '4K 60FPS' : `${telemetry.fps} FPS`}
                    </span>
                    <span className="text-white/25" aria-hidden="true">|</span>
                    <span>Zero-Install</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Main Interactive Viewport Area */}
          <div
            className={`relative w-full bg-[#090d16] overflow-hidden ${
              isFullscreen ? 'flex-1' : 'aspect-[16/10] sm:aspect-[16/9] min-h-[430px] lg:min-h-[540px]'
            }`}
          >
            {!inViewport ? (
              <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center">
                <Image
                  src="/images/viztr/xr-webxr.jpg"
                  alt="VizTR XR World Interactive Viewport Preview"
                  fill
                  sizes="100vw"
                  referrerPolicy="no-referrer"
                  className="object-cover opacity-35"
                />
                <div className="relative z-10 space-y-3">
                  <div className="text-xs font-mono text-cyan-300">Lazy-Hydrated Spatial Viewport</div>
                  <button
                    type="button"
                    onClick={() => setInViewport(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#63D7E8] text-[#090d16] font-display font-bold text-sm cursor-pointer"
                  >
                    <Box className="w-4 h-4" />
                    <span>Activate Live 3D Runtime</span>
                  </button>
                </div>
              </div>
            ) : isStudioStill ? (
              /* STUDIO -> STILL: Interactive 3D Clay vs Final 8K Lighting Slider inside Dashboard */
              <div
                ref={stillCompareRef}
                role="slider"
                tabIndex={0}
                aria-label="Compare 3D Clay pass and final 8K ray-traced still"
                aria-valuemin={5}
                aria-valuemax={95}
                aria-valuenow={Math.round(stillSplit)}
                onPointerDown={(e) => {
                  stillDraggingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateStillSplitFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!stillDraggingRef.current) return;
                  updateStillSplitFromClientX(e.clientX);
                }}
                onPointerUp={(e) => {
                  stillDraggingRef.current = false;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') setStillSplit((v) => Math.max(5, v - 4));
                  if (e.key === 'ArrowRight') setStillSplit((v) => Math.min(95, v + 4));
                }}
                style={{ touchAction: 'pan-y' }}
                className="relative w-full h-full select-none touch-pan-y cursor-ew-resize overflow-hidden"
              >
                {/* Right: Final 8K Ray-Traced Master */}
                <Image
                  src={activeStillPlate.image}
                  alt={activeStillPlate.label}
                  fill
                  sizes="100vw"
                  referrerPolicy="no-referrer"
                  className="object-cover object-center pointer-events-none"
                />
                {/* Left: 3D Clay / Wireframe Study */}
                <div
                  className="absolute inset-0 overflow-hidden pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - stillSplit}% 0 0)` }}
                >
                  <Image
                    src={activeStillPlate.image}
                    alt=""
                    fill
                    sizes="100vw"
                    referrerPolicy="no-referrer"
                    className="object-cover object-center grayscale contrast-[1.12] brightness-[1.26]"
                  />
                  <div className="absolute inset-0 bg-[#D8D6D0]/26 mix-blend-screen" aria-hidden="true" />
                  <div
                    className="absolute inset-0 opacity-45"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(34,211,238,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.28) 1px, transparent 1px)',
                      backgroundSize: '42px 42px',
                    }}
                    aria-hidden="true"
                  />
                </div>

                {/* Divider Handle */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-cyan-400"
                  style={{ left: `${stillSplit}%`, transform: 'translateX(-50%)' }}
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#090d16] border-2 border-cyan-400 text-cyan-300 flex items-center justify-center shadow-lg">
                    <MoveHorizontal className="w-4 h-4" />
                  </div>
                </div>

                {/* Top Plate Selector + Labels */}
                <div
                  className="absolute top-4 inset-x-4 z-20 flex flex-wrap items-center justify-between gap-2"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span className="px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-white/15 text-[11px] font-mono text-[#F3F0E9]">
                    01. 3D Clay &amp; Wireframe
                  </span>

                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#090d16]/90 border border-white/15">
                    {STUDIO_STILL_PLATES.map((plate, idx) => (
                      <button
                        key={plate.id}
                        type="button"
                        onClick={() => setStillPlateIdx(idx)}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer transition-colors whitespace-nowrap ${
                          stillPlateIdx === idx
                            ? 'bg-cyan-400 text-[#090d16] font-semibold'
                            : 'text-[#D6DADF] hover:text-white'
                        }`}
                      >
                        {plate.label}
                      </button>
                    ))}
                  </div>

                  <span className="px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-cyan-400/45 text-[11px] font-mono text-cyan-300">
                    02. Final 8K Ray-Traced Master
                  </span>
                </div>
              </div>
            ) : isStudioAnimation ? (
              /* STUDIO -> ANIMATION: 4K 60fps Cinema Walkthrough Reel Preview or Imported Video */
              <div className="relative w-full h-full overflow-hidden bg-[#060910]">
                {customAnimationVideo ? (
                  <>
                    <video
                      key={customAnimationVideo.url}
                      src={customAnimationVideo.url}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between gap-2 text-[11px] font-mono pointer-events-none">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-cyan-400/40 text-cyan-300 pointer-events-auto">
                        <Film className="w-3.5 h-3.5" />
                        <span>4K 60fps Stream · {customAnimationVideo.label}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomAnimationVideo(null)}
                        className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-white/15 hover:border-cyan-400 text-[#F3F0E9] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore Built-in Reel</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <motion.div
                      key={activeReelChapter.id}
                      initial={{ opacity: 0.45, scale: 1.07 }}
                      animate={{ opacity: 1, scale: reelPlaying ? 1.0 : 1.04 }}
                      transition={{ duration: 4.5, ease: 'linear' }}
                      className="absolute inset-0"
                    >
                      <Image
                        src={activeReelChapter.image}
                        alt={activeReelChapter.title}
                        fill
                        sizes="100vw"
                        referrerPolicy="no-referrer"
                        className="object-cover object-center"
                      />
                    </motion.div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/92 via-[#090d16]/20 to-[#090d16]/45" />

                    {/* Top Cinema Spec Bar */}
                    <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-cyan-400/40 text-cyan-300">
                        <Film className="w-3.5 h-3.5" />
                        <span>4K 60fps Architectural Cinema Reel</span>
                      </span>
                      <span className="px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-white/15 text-[#D6DADF] tabular-nums">
                        {activeReelChapter.camera} · {activeReelChapter.code} / 01:10
                      </span>
                    </div>

                    {/* Chapter Timeline & Playback Controls */}
                    <div className="absolute bottom-20 inset-x-4 sm:inset-x-6 z-20 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-mono text-cyan-300">
                            Chapter 0{reelChapterIdx + 1} / 0{REEL_CHAPTERS.length}
                          </div>
                          <h3 className="font-display text-lg sm:text-2xl font-bold text-[#F3F0E9]">
                            {activeReelChapter.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => setReelPlaying((p) => !p)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {reelPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{reelPlaying ? 'Pause Reel' : 'Play Reel'}</span>
                        </button>
                      </div>

                      {/* Interactive 4-Chapter Scrub Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {REEL_CHAPTERS.map((ch, idx) => {
                          const active = idx === reelChapterIdx;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => {
                                setReelChapterIdx(idx);
                                setReelProgress(0);
                              }}
                              className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#0c1424]/95 border-cyan-400/60 text-[#F3F0E9]'
                                  : 'bg-[#090d16]/85 border-white/10 text-[#929BA4] hover:text-white'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span className={active ? 'text-cyan-300 font-semibold' : ''}>{ch.code}</span>
                                <span>0{idx + 1}</span>
                              </div>
                              <div className="text-xs font-semibold truncate mt-0.5">{ch.title}</div>
                              <div className="mt-1.5 h-1 rounded-full bg-white/15 overflow-hidden">
                                <div
                                  className="h-full bg-cyan-400 transition-all duration-150"
                                  style={{ width: active ? `${reelProgress}%` : idx < reelChapterIdx ? '100%' : '0%' }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : activeService === 'virtual-tour' ? (
              /* XR 04 · Live 3-Node Marzipano 360° Virtual Tour + Interactive Floorplan Radar Minimap */
              <div className="relative w-full h-full">
                <LandingMarzipanoViewport
                  ref={tourRef}
                  activeRoomId={activeTourRoomId}
                  onSelectRoom={handleSelectUnifiedNode}
                  onViewMetrics={handleTourViewMetrics}
                  customPanoramaUrl={customPanoramaUrl}
                  gyroEnabled={gyroEnabled}
                />

                {/* Interactive Architectural Floorplan Minimap Radar with Live Gaze Orientation Cone */}
                <div className="absolute top-4 right-4 z-20 w-56 sm:w-64 rounded-xl border border-white/15 bg-[#090d16]/94 p-3 space-y-2.5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-cyan-300 font-semibold">Floorplan Radar</span>
                    <span className="text-[#929BA4] tabular-nums">
                      {Math.round((((tourMetrics.yawRad * 180) / Math.PI) % 360 + 360) % 360)}° · 3 Nodes
                    </span>
                  </div>

                  <div className="relative h-28 rounded-lg border border-white/10 bg-[#0f1625] overflow-hidden">
                    {/* Architectural Blueprint Walls & Sightlines */}
                    <div className="absolute inset-3 border border-white/20 rounded-sm" aria-hidden="true" />
                    <div className="absolute top-3 bottom-3 left-[46%] w-px bg-white/15" aria-hidden="true" />
                    <div className="absolute left-3 right-3 top-[52%] h-px bg-white/15" aria-hidden="true" />
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <line
                        x1={LANDING_TOUR_ROOMS[0].floorX}
                        y1={LANDING_TOUR_ROOMS[0].floorY}
                        x2={LANDING_TOUR_ROOMS[1].floorX}
                        y2={LANDING_TOUR_ROOMS[1].floorY}
                        stroke="rgba(34,211,238,0.28)"
                        strokeWidth="0.9"
                        strokeDasharray="2 2"
                      />
                      <line
                        x1={LANDING_TOUR_ROOMS[1].floorX}
                        y1={LANDING_TOUR_ROOMS[1].floorY}
                        x2={LANDING_TOUR_ROOMS[2].floorX}
                        y2={LANDING_TOUR_ROOMS[2].floorY}
                        stroke="rgba(34,211,238,0.28)"
                        strokeWidth="0.9"
                        strokeDasharray="2 2"
                      />
                      <line
                        x1={LANDING_TOUR_ROOMS[2].floorX}
                        y1={LANDING_TOUR_ROOMS[2].floorY}
                        x2={LANDING_TOUR_ROOMS[0].floorX}
                        y2={LANDING_TOUR_ROOMS[0].floorY}
                        stroke="rgba(34,211,238,0.22)"
                        strokeWidth="0.9"
                        strokeDasharray="2 2"
                      />
                    </svg>

                    {/* Live Viewer Gaze Orientation Cone synced to Marzipano yaw */}
                    <div
                      className="absolute pointer-events-none transition-transform duration-75"
                      style={{
                        left: `${activeTourRoom.floorX}%`,
                        top: `${activeTourRoom.floorY}%`,
                        transform: `translate(-50%, -50%) rotate(${Math.round((tourMetrics.yawRad * 180) / Math.PI)}deg)`,
                      }}
                      aria-hidden="true"
                    >
                      <svg width="56" height="56" viewBox="0 0 56 56" className="overflow-visible">
                        <path
                          d="M28 28 L14 4 A28 28 0 0 1 42 4 Z"
                          fill="rgba(34, 211, 238, 0.28)"
                          stroke="rgba(34, 211, 238, 0.72)"
                          strokeWidth="1"
                        />
                      </svg>
                    </div>

                    {LANDING_TOUR_ROOMS.map((room, idx) => {
                      const active = room.id === activeTourRoom.id;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => handleSelectUnifiedNode(room.id)}
                          style={{ left: `${room.floorX}%`, top: `${room.floorY}%` }}
                          title={room.name}
                          aria-label={`Jump to Node ${idx + 1}: ${room.name}`}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border flex items-center justify-center transition-transform cursor-pointer z-10 ${
                            active
                              ? 'bg-cyan-400 border-white text-[#090d16] scale-110 shadow-[0_0_12px_rgba(34,211,238,0.9)]'
                              : 'bg-[#101829] border-cyan-400/60 text-cyan-300 hover:scale-110'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-1">
                    {LANDING_TOUR_ROOMS.map((room, idx) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => handleSelectUnifiedNode(room.id)}
                        className={`px-2 py-1 rounded text-left text-[11px] font-mono truncate transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          room.id === activeTourRoom.id
                            ? 'bg-cyan-950/60 text-cyan-300 font-semibold border border-cyan-400/35'
                            : 'text-[#929BA4] hover:text-white border border-transparent'
                        }`}
                      >
                        <span className="truncate">
                          0{idx + 1}. {room.name}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setVrLayerMode('hybrid-overlay');
                      onSelectService('virtual-reality');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/45 bg-amber-400/15 hover:bg-amber-400/25 text-[11px] font-mono font-semibold text-amber-200 transition-colors cursor-pointer"
                  >
                    <Glasses className="w-3.5 h-3.5" />
                    <span>Open Node in 1:1 WebXR VR</span>
                  </button>
                </div>

                {ingestedAssetNotice && (
                  <div
                    role="status"
                    className="absolute bottom-20 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090d16]/94 border border-cyan-400/45 text-[11px] font-mono text-cyan-200 shadow-xl"
                  >
                    <span>{ingestedAssetNotice}</span>
                    <button
                      type="button"
                      onClick={() => setIngestedAssetNotice(null)}
                      aria-label="Dismiss asset notice"
                      className="p-0.5 text-[#929BA4] hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* XR 01 WebXR, XR 02 WebAR, XR 03 VR 6DOF, XR 05 VizSplat Live WebGL2 Canvas */
              <div className="relative w-full h-full">
                <ArchitecturalSpatialCanvas
                  ref={canvasRef}
                  hideInternalDock
                  initialMode={lightingMode}
                  renderMode={resolvedRenderMode}
                  arScaleMode={arScaleMode}
                  vrNavMode={vrNavMode}
                  vrEyeLevel={vrEyeLevel}
                  vrLayerMode={vrLayerMode}
                  activeTourNodeId={activeTourRoomId}
                  panoramaUrl={activeVrPanoramaUrl}
                  gyroEnabled={gyroEnabled}
                  showOrbitLines={showOrbitLines}
                  fov={fov}
                  splatBudget={splatBudget}
                  splatScale={splatScale}
                  pointCloudMode={pointCloudMode}
                  splatAntialiasing={splatAntialiasing}
                  onTelemetry={(metrics) => {
                    setTelemetry(metrics);
                    if (typeof metrics.assetLoadProgress === 'number') {
                      setImportProgress(metrics.assetLoadProgress);
                    }
                  }}
                  onWaypointChange={handleCanvasWaypointSync}
                  onLightingCycle={setLightingMode}
                  onFinishChange={setFinishVariant}
                />

                {/* WebXR AR DOM Overlay Root (rendered over live phone camera during active immersive-ar session) */}
                <div
                  ref={arDomOverlayRef}
                  className={
                    telemetry.arSessionActive
                      ? 'fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-5'
                      : 'hidden'
                  }
                >
                  <div className="flex items-center justify-between gap-2 pointer-events-auto">
                    <span className="px-3 py-1.5 rounded-lg bg-[#090d16]/90 border border-cyan-400/50 text-xs font-mono text-cyan-200">
                      {telemetry.arModelPlaced
                        ? 'Pavilion Anchored · Tap surface to move'
                        : telemetry.arSurfaceDetected
                        ? 'Surface Detected · Tap to Place Pavilion'
                        : 'Move camera slowly to detect table or floor…'}
                    </span>
                    <button
                      type="button"
                      onClick={handleRequestWebXRARSession}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500 text-white font-mono text-xs font-bold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Exit AR</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-center pointer-events-auto pb-4">
                    <div className="inline-flex items-center p-1 rounded-xl bg-[#090d16]/92 border border-white/20 gap-1">
                      <button
                        type="button"
                        onClick={() => setArScaleMode('tabletop')}
                        className={`px-3 py-2 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                          arScaleMode === 'tabletop'
                            ? 'bg-[#63D7E8] text-[#090d16]'
                            : 'text-[#D6DADF]'
                        }`}
                      >
                        Scale: 1:50 Tabletop (0.6m)
                      </button>
                      <button
                        type="button"
                        onClick={() => setArScaleMode('full-scale')}
                        className={`px-3 py-2 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                          arScaleMode === 'full-scale'
                            ? 'bg-[#63D7E8] text-[#090d16]'
                            : 'text-[#D6DADF]'
                        }`}
                      >
                        Scale: 1:1 Full Architecture
                      </button>
                    </div>
                  </div>
                </div>

                {/* Contextual Top-Left Mode Action Controls */}
                <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                  <div className="flex flex-wrap items-center gap-2 pointer-events-auto max-w-full">
                    {isARActive && (
                      <div className="flex flex-col items-start gap-2 max-w-full">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Native iOS Safari Quick Look Direct Launcher (<a rel="ar"><img /></a>) */}
                          {isIOSNativeAR && (
                            <a
                              rel="ar"
                              href={activeUsdzPath}
                              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold cursor-pointer whitespace-nowrap shadow-[0_0_18px_-4px_rgba(99,215,232,0.85)]"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src="/images/viztr/xr-webar.jpg"
                                alt="Launch Apple AR Quick Look"
                                width={18}
                                height={18}
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded object-cover shrink-0"
                              />
                              <span>Launch iOS Quick Look (.usdz)</span>
                            </a>
                          )}

                          {/* Native Android Chrome Scene Viewer Direct Intent */}
                          {arPlatform.isAndroid && (
                            <a
                              href={ANDROID_SCENE_VIEWER_INTENT_URL}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-mono text-xs font-bold cursor-pointer whitespace-nowrap shadow-[0_0_18px_-4px_rgba(99,215,232,0.85)]"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>Open Android Scene Viewer</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}

                          {/* True WebXR immersive-ar Hit-Test Session Button (when hardware supports WebXR AR) */}
                          {telemetry.arSupported && (
                            <button
                              type="button"
                              onClick={handleRequestWebXRARSession}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#090d16] font-mono text-xs font-bold cursor-pointer whitespace-nowrap shadow-[0_0_18px_-4px_rgba(52,211,153,0.8)]"
                            >
                              <Scan className="w-3.5 h-3.5" />
                              <span>
                                {telemetry.arSessionActive
                                  ? 'Exit WebXR AR Camera'
                                  : 'Start WebXR AR (Hit-Test)'}
                              </span>
                            </button>
                          )}

                          {/* Mobile QR & USDZ Modal Trigger */}
                          <button
                            type="button"
                            onClick={() => openActiveQR(true)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-mono text-xs font-bold cursor-pointer whitespace-nowrap ${
                              isIOSNativeAR || arPlatform.isAndroid
                                ? 'bg-[#101829] border border-cyan-400/50 text-cyan-200 hover:border-cyan-300'
                                : 'bg-[#63D7E8] text-[#090d16] hover:bg-[#83E3F1]'
                            }`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>AR · Open Mobile QR &amp; USDZ</span>
                          </button>

                          <span className="px-3 py-2 rounded-lg bg-[#090d16]/94 border border-cyan-400/40 text-[11px] font-mono text-cyan-200 whitespace-nowrap">
                            {arScaleMode === 'tabletop'
                              ? '1:50 Tabletop Anchor (0.6m) · Scale 0.02×'
                              : '1:1 Full Architecture · Eye Level 1.6m'}
                          </span>
                        </div>

                        {arStatusNotice && (
                          <div
                            role="status"
                            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0c1424]/95 border border-cyan-400/45 text-[11px] font-mono text-cyan-100"
                          >
                            <span>{arStatusNotice}</span>
                            <button
                              type="button"
                              onClick={() => setArStatusNotice(null)}
                              aria-label="Dismiss AR notice"
                              className="p-0.5 text-[#929BA4] hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {isVRMode && (
                      <div className="flex flex-col items-start gap-2 max-w-[calc(100%-1rem)] sm:max-w-[calc(100%-15.5rem)]">
                        {/* Hybrid VR Skybox & 3D Geometry Layer Switcher + Multi-Format Asset Ingestion */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div
                            role="group"
                            aria-label="VR spatial layer mode"
                            className="inline-flex items-center p-0.5 rounded-lg bg-[#090d16]/95 border border-cyan-400/40"
                          >
                            {(
                              [
                                { id: 'geometry-3d', label: '3D Geometry' },
                                { id: 'panorama-360', label: '360° Panorama' },
                                { id: 'hybrid-overlay', label: 'Hybrid Overlay' },
                              ] as { id: VRSceneLayerMode; label: string }[]
                            ).map((layer) => (
                              <button
                                key={layer.id}
                                type="button"
                                onClick={() => setVrLayerMode(layer.id)}
                                aria-pressed={vrLayerMode === layer.id}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                  vrLayerMode === layer.id
                                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 font-semibold'
                                    : 'text-[#929BA4] hover:text-white border border-transparent'
                                }`}
                              >
                                {layer.label}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setImportError(null);
                              setImportModalOpen(true);
                            }}
                            disabled={isLoadingAsset}
                            title="Import .glb, .gltf, .usdz, .obj, .fbx, or 360° equirectangular panorama"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#090d16]/95 hover:border-cyan-400/70 text-[11px] font-mono text-[#F3F0E9] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Upload className="w-3 h-3 text-cyan-300" />
                            <span>{isLoadingAsset ? 'Loading…' : 'Import Mesh / 360°'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const next = finishVariant === 'travertine' ? 'walnut' : 'travertine';
                              setFinishVariant(next);
                              canvasRef.current?.setFinishVariant(next);
                            }}
                            title="Switch interior architectural finish (Travertine / Fluted Walnut)"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-[#0c1424]/95 hover:border-[#00e5ff] text-[11px] font-mono text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>Finish: {finishVariant === 'travertine' ? 'Travertine' : 'Walnut'}</span>
                          </button>

                          {telemetry.importedModelLabel ? (
                            <button
                              type="button"
                              onClick={handleResetImportedModel}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-400/45 bg-amber-950/40 hover:border-amber-300 text-[11px] font-mono text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Reset ({telemetry.importedModelLabel})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleLoadSampleGlb}
                              disabled={isLoadingAsset}
                              title="Load sample Nordic Pavilion binary .glb via GLTFLoader + Draco"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-400/35 bg-[#0c1424]/95 hover:border-cyan-300 text-[11px] font-mono text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Box className="w-3 h-3" />
                              <span>Load Sample .GLB</span>
                            </button>
                          )}
                        </div>

                        {/* Unified Spatial Node Waypoints synced to 3D ground rings, 360° Skybox & Floorplan Radar */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {VR_WAYPOINTS.map((wp) => {
                            const active = activeVrWaypoint === wp.id;
                            return (
                              <button
                                key={wp.id}
                                type="button"
                                onClick={() => handleSelectUnifiedNode(wp.id)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'bg-cyan-950/85 border-cyan-400 text-cyan-200 font-semibold'
                                    : 'bg-[#090d16]/92 border-white/15 text-[#929BA4] hover:text-white'
                                }`}
                              >
                                <Navigation className="w-3 h-3 text-cyan-300" />
                                <span>{wp.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <span className="hidden md:inline-block px-2.5 py-1 rounded-lg bg-[#090d16]/90 border border-white/10 text-[10px] font-mono text-[#929BA4]">
                          {vrNavMode === 'teleport'
                            ? 'Click / double-tap floor to teleport · WASD walk · VR thumbstick arc + 45° snap-turn · Grip cycles lighting'
                            : 'Free Fly 6DOF · WASD / Arrows + Q / E · Drag or Gyroscope to look 360°'}
                        </span>

                        {/* Multi-Format Ingestion or Hardware Detection Inline Toast */}
                        {(ingestedAssetNotice || (vrStatus && !vrGuideModalOpen)) && (
                          <div
                            role="status"
                            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0c1424]/95 border border-amber-400/45 text-[11px] font-mono text-amber-100 shadow-xl"
                          >
                            <span>{ingestedAssetNotice || vrStatus}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setIngestedAssetNotice(null);
                                setVrStatus(null);
                              }}
                              aria-label="Dismiss VR status notice"
                              className="p-0.5 rounded text-[#929BA4] hover:text-white cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {activeService === 'vizsplat' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#090d16]/94 border border-cyan-400/45 text-[11px] font-mono text-[#F3F0E9]">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                          <span className="text-cyan-300 font-semibold tabular-nums whitespace-nowrap">
                            {Math.round((telemetry.activeSplatCount || splatBudget) / 1000)}k Splats · LoD
                          </span>
                          <input
                            type="range"
                            min={50000}
                            max={500000}
                            step={25000}
                            value={splatBudget}
                            onChange={(e) => setSplatBudget(Number(e.target.value))}
                            aria-label="Gaussian Splat LoD point budget"
                            className="w-24 sm:w-28 accent-[#63D7E8] cursor-pointer"
                          />
                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090d16]/94 border border-white/15 text-[11px] font-mono text-[#D6DADF] tabular-nums">
                          <span>
                            SparkJS 2.0 ·{' '}
                            {telemetry.splatLodTier === 'high-res-patch'
                              ? 'High-Res'
                              : telemetry.splatLodTier === 'refining'
                                ? 'Refining'
                                : 'Coarse Base'}
                          </span>
                          <span className="text-white/25" aria-hidden="true">|</span>
                          <span className="text-cyan-300">{telemetry.frameTimeMs.toFixed(1)} ms</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => canvasRef.current?.setHybridSplatMesh(!telemetry.hybridSplatMesh)}
                          aria-pressed={Boolean(telemetry.hybridSplatMesh)}
                          title="Overlay 3D architectural mesh & invisible .glb floor/wall colliders with live Gaussian Splat LoD"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                            telemetry.hybridSplatMesh
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-semibold'
                              : 'bg-[#090d16]/94 border-white/15 text-[#D6DADF] hover:border-cyan-400/60'
                          }`}
                        >
                          <Box className="w-3 h-3 text-cyan-300" />
                          <span>{telemetry.hybridSplatMesh ? 'Hybrid Splat + Mesh: ON' : 'Hybrid Splat + Mesh'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => canvasRef.current?.triggerSplatFlyIn()}
                          title="Replay SensAI GPU staggered turbulence fly-in animation"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#090d16]/94 border border-white/15 hover:border-cyan-400/60 text-[11px] font-mono text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Fly-In</span>
                        </button>

                        {telemetry.importedSplatLabel && (
                          <button
                            type="button"
                            onClick={handleResetImportedModel}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-400/45 bg-amber-950/40 hover:border-amber-300 text-[11px] font-mono text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Reset ({telemetry.importedSplatLabel})</span>
                          </button>
                        )}

                        <Link
                          href="/creator/supersplat"
                          prefetch={false}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#101829] border border-white/15 hover:border-cyan-400 text-[11px] font-mono text-[#F3F0E9] whitespace-nowrap"
                        >
                          <span>SuperSplat Studio</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    )}

                    {activeService === 'webxr' && (
                      <div className="inline-flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090d16]/92 border border-white/15 text-[11px] font-mono text-[#D6DADF]">
                          <button
                            type="button"
                            onClick={handleToggleTwilightGolden}
                            className="text-cyan-300 hover:underline cursor-pointer"
                          >
                            Lighting: {lightingMode === 'golden' ? 'Golden Hour' : lightingMode === 'clay' ? 'Clay Study' : 'Twilight'}
                          </button>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = finishVariant === 'travertine' ? 'walnut' : 'travertine';
                              setFinishVariant(next);
                              canvasRef.current?.setFinishVariant(next);
                            }}
                            className="text-cyan-200 hover:underline cursor-pointer"
                          >
                            Finish: {finishVariant === 'travertine' ? 'Travertine' : 'Fluted Walnut'}
                          </button>
                          <span className="text-white/30 hidden sm:inline" aria-hidden="true">·</span>
                          <span className="text-[#929BA4] hidden sm:inline">Drag Props on Floor · Orbit</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setImportError(null);
                            setImportModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#090d16]/92 hover:border-cyan-400/60 text-[11px] font-mono text-cyan-200 cursor-pointer whitespace-nowrap"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Import .GLB / .OBJ / .FBX</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Synchronized 2D Floorplan Minimap Radar inside Virtual Reality Mode */}
                  {isVRMode && (
                    <div className="hidden sm:block pointer-events-auto w-52 rounded-xl border border-white/15 bg-[#090d16]/94 p-2.5 space-y-2 shadow-2xl shrink-0">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-cyan-300 font-semibold">VR Floorplan Radar</span>
                        <span className="text-[#929BA4] tabular-nums">
                          {((telemetry.cameraYawDeg % 360) + 360) % 360}° · 1:1m
                        </span>
                      </div>

                      <div className="relative h-24 rounded-lg border border-white/10 bg-[#0f1625] overflow-hidden">
                        <div className="absolute inset-2.5 border border-white/20 rounded-sm" aria-hidden="true" />
                        <div className="absolute top-2.5 bottom-2.5 left-[46%] w-px bg-white/15" aria-hidden="true" />
                        <div className="absolute left-2.5 right-2.5 top-[52%] h-px bg-white/15" aria-hidden="true" />

                        {/* Live VR Gaze Orientation Cone synced to 3D camera yaw */}
                        <div
                          className="absolute pointer-events-none transition-transform duration-75"
                          style={{
                            left: `${activeTourRoom.floorX}%`,
                            top: `${activeTourRoom.floorY}%`,
                            transform: `translate(-50%, -50%) rotate(${telemetry.cameraYawDeg}deg)`,
                          }}
                          aria-hidden="true"
                        >
                          <svg width="48" height="48" viewBox="0 0 56 56" className="overflow-visible">
                            <path
                              d="M28 28 L14 4 A28 28 0 0 1 42 4 Z"
                              fill="rgba(250, 204, 21, 0.25)"
                              stroke="rgba(34, 211, 238, 0.8)"
                              strokeWidth="1.2"
                            />
                          </svg>
                        </div>

                        {LANDING_TOUR_ROOMS.map((room, idx) => {
                          const active = room.id === activeTourRoom.id;
                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() => handleSelectUnifiedNode(room.id)}
                              style={{ left: `${room.floorX}%`, top: `${room.floorY}%` }}
                              title={`Teleport VR & 360° Skybox to ${room.name}`}
                              aria-label={`Teleport VR to Node ${idx + 1}: ${room.name}`}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border flex items-center justify-center transition-transform cursor-pointer z-10 ${
                                active
                                  ? 'bg-cyan-400 border-white text-[#090d16] scale-110 shadow-[0_0_10px_rgba(34,211,238,0.9)]'
                                  : 'bg-[#101829] border-cyan-400/60 text-cyan-300 hover:scale-110'
                              }`}
                            >
                              <MapPin className="w-2.5 h-2.5" />
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectService('virtual-tour')}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-2 py-1 rounded-md border border-cyan-400/35 bg-cyan-950/40 hover:bg-cyan-950/70 text-[10px] font-mono text-cyan-200 transition-colors cursor-pointer"
                      >
                        <Compass className="w-3 h-3" />
                        <span>Inspect in 360° Virtual Tour</span>
                      </button>
                    </div>
                  )}
                </div>
                {/* Headset Launch Instructions Modal (Meta Quest 3 / Apple Vision Pro) */}
                {isVRMode && vrGuideModalOpen && (
                  <div className="absolute inset-0 z-40 bg-[#050810]/78 flex items-center justify-center p-4">
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label="WebXR VR Headset Launch Instructions"
                      className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-[#0b1220] p-5 shadow-2xl space-y-4 text-[#F3F0E9]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-300 font-semibold">
                            <Glasses className="w-3.5 h-3.5" />
                            <span>Headset Not Connected · Desktop 6DOF Active</span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#F3F0E9]">
                            Launch 1:1 WebXR in Your VR Headset
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setVrGuideModalOpen(false)}
                          aria-label="Close VR headset instructions"
                          className="p-1.5 rounded-lg border border-white/15 bg-[#101829] text-[#929BA4] hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs font-mono text-cyan-200 bg-cyan-950/40 border border-cyan-400/30 rounded-lg px-3 py-2">
                        No VR headset detected — running desktop 6DOF simulation mode.
                      </p>

                      <div className="space-y-2.5 text-xs text-[#D6DADF]">
                        <div className="rounded-lg border border-white/10 bg-[#101829]/80 p-3">
                          <div className="font-display font-bold text-[#F3F0E9]">Meta Quest 3 / Quest Pro</div>
                          <p className="text-[#929BA4] mt-1 leading-relaxed">
                            Open this VizTR URL inside the built-in Meta Quest Browser and tap{' '}
                            <span className="text-amber-300 font-semibold">Enter VR (WebXR)</span> for 90 FPS stereo tracking.
                          </p>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#101829]/80 p-3">
                          <div className="font-display font-bold text-[#F3F0E9]">Apple Vision Pro</div>
                          <p className="text-[#929BA4] mt-1 leading-relaxed">
                            Open in Safari (visionOS 2+), enable WebXR in Safari Advanced Settings, and tap{' '}
                            <span className="text-amber-300 font-semibold">Enter VR (WebXR)</span> for 1:1 room-scale walk.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setVrGuideModalOpen(false);
                            openActiveQR(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-mono text-[#F3F0E9] cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                          <span>Show Headset QR Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVrGuideModalOpen(false)}
                          className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#090d16] font-display font-bold text-xs cursor-pointer"
                        >
                          Continue in Desktop 6DOF
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DOCKED FLOATING BOTTOM CONTROL HUD */}
            <div className="absolute bottom-3.5 inset-x-3.5 z-30 flex flex-col gap-2 pointer-events-none">
              {mobileToolsOpen && activeService !== 'virtual-tour' && !isStudioPreview && !isVRMode && (
                <div className="lg:hidden pointer-events-auto rounded-xl border border-white/15 bg-[#090d16]/95 p-3 flex flex-wrap items-center justify-between gap-2.5">
                  {activeService === 'vizsplat' ? (
                    <>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#D6DADF]">
                        <span className="text-cyan-300">Scale {splatScale.toFixed(1)}×</span>
                        <input
                          type="range"
                          min={0.5}
                          max={2.0}
                          step={0.1}
                          value={splatScale}
                          onChange={(e) => setSplatScale(Number(e.target.value))}
                          aria-label="Mobile Splat Scale"
                          className="w-20 accent-[#00e5ff]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPointCloudMode((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                          pointCloudMode
                            ? 'bg-cyan-950/60 text-[#00e5ff] border border-[#00e5ff]'
                            : 'bg-[#101829] text-[#D6DADF]'
                        }`}
                      >
                        Point Cloud: {pointCloudMode ? 'On' : 'Off'}
                      </button>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#D6DADF]">
                        <span>AA {splatAntialiasing.toFixed(2)}</span>
                        <input
                          type="range"
                          min={0.1}
                          max={1.0}
                          step={0.05}
                          value={splatAntialiasing}
                          onChange={(e) => setSplatAntialiasing(Number(e.target.value))}
                          aria-label="Mobile Splat Antialiasing"
                          className="w-20 accent-[#63D7E8]"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowOrbitLines((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                            showOrbitLines ? 'bg-cyan-950/60 text-cyan-300 border border-cyan-400/40' : 'bg-[#101829] text-[#D6DADF]'
                          }`}
                        >
                          Orbit Ring
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleClay}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                            lightingMode === 'clay' ? 'bg-cyan-950/60 text-cyan-300 border border-cyan-400/40' : 'bg-[#101829] text-[#D6DADF]'
                          }`}
                        >
                          Clay Wireframe
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#929BA4]">
                        <span>FOV {fov}°</span>
                        <input
                          type="range"
                          min={28}
                          max={68}
                          value={fov}
                          onChange={(e) => setFov(Number(e.target.value))}
                          aria-label="Camera field of view"
                          className="w-24 accent-[#63D7E8]"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {isVRMode ? (
                /* DEDICATED VR INSPECTION TOOLBAR (Replaces AR-specific controls) */
                <div className="pointer-events-auto rounded-xl border border-amber-400/35 bg-[#090d16]/95 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 shadow-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRequestVRSession}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#090d16] font-display font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_20px_-6px_rgba(250,204,21,0.75)]"
                    >
                      <Glasses className="w-3.5 h-3.5" />
                      <span>{telemetry.vrSessionActive ? 'Exit VR (WebXR)' : 'Enter VR (WebXR)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setVrEyeLevel((prev) => (prev === 'standing' ? 'seated' : 'standing'))}
                      title="Toggle eye height between 1.6m Standing and 1.15m Seated"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[11px] font-mono text-[#F3F0E9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <User className="w-3.5 h-3.5 text-cyan-300" />
                      <span>
                        Eye Level: {vrEyeLevel === 'standing' ? '1.6m / Standing' : '1.15m / Seated'}
                      </span>
                    </button>
                  </div>

                  {/* Teleport Mode vs Free Fly Camera Toggle */}
                  <div
                    role="group"
                    aria-label="VR camera locomotion mode"
                    className="inline-flex items-center p-0.5 rounded-lg border border-white/15 bg-[#101829]"
                  >
                    <button
                      type="button"
                      onClick={() => setVrNavMode('teleport')}
                      aria-pressed={vrNavMode === 'teleport'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        vrNavMode === 'teleport'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 font-semibold'
                          : 'text-[#929BA4] hover:text-white border border-transparent'
                      }`}
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Teleport Mode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVrNavMode('free-fly')}
                      aria-pressed={vrNavMode === 'free-fly'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        vrNavMode === 'free-fly'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 font-semibold'
                          : 'text-[#929BA4] hover:text-white border border-transparent'
                      }`}
                    >
                      <Move3d className="w-3 h-3" />
                      <span>Free Fly Camera</span>
                    </button>
                  </div>

                  {/* Gyroscope + Recenter Camera + Fullscreen */}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleToggleGyro}
                      aria-pressed={gyroEnabled}
                      title="Toggle 360° Device Gyroscope Look"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        gyroEnabled
                          ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 font-semibold'
                          : 'border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#D6DADF] hover:text-white'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                      <span className="hidden sm:inline">{gyroEnabled ? 'Gyro On' : 'Gyro 360°'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRecenter}
                      aria-label="Recenter VR camera"
                      title="Recenter Camera"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[11px] font-mono text-[#D6DADF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Recenter Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                      title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Viewport'}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[11px] font-mono text-[#D6DADF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pointer-events-auto rounded-xl border border-white/15 bg-[#090d16]/94 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0 max-w-full lg:max-w-[36%]">
                    <span className="px-2 py-1 rounded-md bg-cyan-950/60 border border-cyan-400/35 text-[10px] font-mono font-bold text-cyan-300 shrink-0">
                      {isStudioStill ? 'ST 01' : isStudioAnimation ? 'ST 02' : activeXRConfig.code}
                    </span>
                    <span className="text-[11px] font-mono text-[#D6DADF] truncate">
                      {isStudioStill
                        ? 'VizTR Studio · Interactive Clay vs. Final 8K Ray-Traced Lighting'
                        : isStudioAnimation
                        ? 'VizTR Studio · 4K 60fps Architectural Cinema Walkthrough Reel'
                        : activeXRConfig.hudBadge}
                    </span>
                  </div>

                  {isARActive ? (
                    /* INTERACTIVE 1:50 TABLETOP vs 1:1 FULL ARCHITECTURE SCALE TOGGLE */
                    <div
                      role="group"
                      aria-label="WebAR architectural scale mode"
                      className="inline-flex flex-wrap items-center p-0.5 rounded-lg border border-cyan-400/40 bg-[#101829] gap-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setArScaleMode('tabletop')}
                        aria-pressed={arScaleMode === 'tabletop'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                          arScaleMode === 'tabletop'
                            ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 font-semibold'
                            : 'text-[#929BA4] hover:text-white border border-transparent'
                        }`}
                      >
                        <Box className="w-3 h-3" />
                        <span>Scale: 1:50 Tabletop (0.6m)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setArScaleMode('full-scale')}
                        aria-pressed={arScaleMode === 'full-scale'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                          arScaleMode === 'full-scale'
                            ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 font-semibold'
                            : 'text-[#929BA4] hover:text-white border border-transparent'
                        }`}
                      >
                        <Maximize className="w-3 h-3" />
                        <span>Scale: 1:1 Full Architecture</span>
                      </button>
                    </div>
                  ) : activeService === 'vizsplat' ? (
                      <div className="hidden lg:flex items-center gap-2">
                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-cyan-400/35 bg-[#101829] text-[11px] font-mono text-[#D6DADF]">
                          <span className="text-cyan-300 tabular-nums whitespace-nowrap">
                            Splat Scale {splatScale.toFixed(1)}×
                          </span>
                          <input
                            type="range"
                            min={0.5}
                            max={2.0}
                            step={0.1}
                            value={splatScale}
                            onChange={(e) => setSplatScale(Number(e.target.value))}
                            aria-label="Splat Scale (0.5x to 2.0x)"
                            className="w-20 accent-[#00e5ff] cursor-pointer"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setPointCloudMode((v) => !v)}
                          aria-pressed={pointCloudMode}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                            pointCloudMode
                              ? 'border-[#00e5ff] bg-cyan-950/60 text-[#00e5ff] font-semibold'
                              : 'border-white/10 bg-[#101829] text-[#D6DADF] hover:text-white'
                          }`}
                        >
                          <span>Point Cloud Mode: {pointCloudMode ? 'On' : 'Off'}</span>
                        </button>

                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/10 bg-[#101829] text-[11px] font-mono text-[#D6DADF]">
                          <span className="text-[#929BA4] tabular-nums whitespace-nowrap">
                            AA {splatAntialiasing.toFixed(2)}
                          </span>
                          <input
                            type="range"
                            min={0.1}
                            max={1.0}
                            step={0.05}
                            value={splatAntialiasing}
                            onChange={(e) => setSplatAntialiasing(Number(e.target.value))}
                            aria-label="Splat Antialiasing (0.1 to 1.0)"
                            className="w-16 accent-[#63D7E8] cursor-pointer"
                          />
                        </div>
                      </div>
                    ) : (
                      !isStudioPreview && (
                        <div className="hidden lg:flex items-center gap-2">
                          {activeService !== 'virtual-tour' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setShowOrbitLines((v) => !v)}
                                title="Toggle Orbit Trajectory"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                  showOrbitLines
                                    ? 'border-cyan-400/50 bg-cyan-950/45 text-cyan-300'
                                    : 'border-white/10 bg-[#101829] text-[#929BA4] hover:text-white'
                                }`}
                              >
                                <Orbit className="w-3.5 h-3.5" />
                                <span>Orbit</span>
                              </button>

                              <button
                                type="button"
                                onClick={handleToggleClay}
                                title="Toggle Clay Wireframe"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                  lightingMode === 'clay'
                                    ? 'border-cyan-400/50 bg-cyan-950/45 text-cyan-300'
                                    : 'border-white/10 bg-[#101829] text-[#929BA4] hover:text-white'
                                }`}
                              >
                                <Layers className="w-3.5 h-3.5" />
                                <span>Clay</span>
                              </button>
                            </>
                          )}

                          {activeService === 'virtual-tour' && (
                            <>
                              <button
                                type="button"
                                onClick={handleToggleGyro}
                                aria-pressed={gyroEnabled}
                                title="Toggle Device Gyroscope 360° Look"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                  gyroEnabled
                                    ? 'border-cyan-400/60 bg-cyan-950/55 text-cyan-200 font-semibold'
                                    : 'border-white/10 bg-[#101829] text-[#929BA4] hover:text-white'
                                }`}
                              >
                                <RotateCw className="w-3.5 h-3.5" />
                                <span>{gyroEnabled ? 'Gyro On' : 'Gyro 360°'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setImportError(null);
                                  setImportModalOpen(true);
                                }}
                                title="Import custom 360° equirectangular panorama or XML manifest"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#101829] hover:border-cyan-400/60 text-[11px] font-mono text-[#D6DADF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Globe className="w-3.5 h-3.5 text-cyan-300" />
                                <span>Import 360° / XML</span>
                              </button>
                            </>
                          )}

                          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-white/10 bg-[#101829] text-[11px] font-mono text-[#929BA4]">
                            <span className="tabular-nums">
                              FOV {activeService === 'virtual-tour' ? tourFov : fov}°
                            </span>
                            <input
                              type="range"
                              min={activeService === 'virtual-tour' ? 44 : 28}
                              max={activeService === 'virtual-tour' ? 108 : 68}
                              value={activeService === 'virtual-tour' ? tourFov : fov}
                              onChange={(e) => {
                                const next = Number(e.target.value);
                                if (activeService === 'virtual-tour') {
                                  setTourFov(next);
                                  tourRef.current?.setFovDeg(next);
                                } else {
                                  setFov(next);
                                }
                              }}
                              aria-label="Camera field of view zoom"
                              className="w-20 accent-[#63D7E8] cursor-pointer"
                            />
                          </div>
                        </div>
                      )
                  )}

                  <div className="flex items-center gap-1.5 ml-auto">
                    {activeService !== 'virtual-tour' && !isStudioPreview && (
                      <button
                        type="button"
                        onClick={() => setMobileToolsOpen((o) => !o)}
                        aria-label="Toggle mobile viewport controls"
                        className="lg:hidden p-2 rounded-lg border border-white/15 bg-[#101829] text-[#D6DADF] cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isStudioPreview || activeService === 'virtual-tour') {
                          onSelectService('webar');
                          setSimulateAr(true);
                        } else {
                          setSimulateAr((prev) => !prev);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        simulateAr
                          ? 'bg-[#83E3F1] text-[#090d16] shadow-[0_0_18px_-4px_rgba(99,215,232,0.8)]'
                          : 'bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16]'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{simulateAr ? 'AR ACTIVE' : 'SIMULATE AR'}</span>
                    </button>

                    {!isStudioPreview && (
                      <>
                        <button
                          type="button"
                          onClick={handleZoomIn}
                          aria-label="Zoom in"
                          title="Zoom In"
                          className="p-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#D6DADF] hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleZoomOut}
                          aria-label="Zoom out"
                          title="Zoom Out"
                          className="p-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#D6DADF] hover:text-white transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleRecenter}
                          aria-label="Recenter camera view"
                          title="Recenter View"
                          className="p-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#D6DADF] hover:text-white transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                      title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Viewport'}
                      className="p-1.5 rounded-lg border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-[#D6DADF] hover:text-white transition-colors cursor-pointer"
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile & Tablet Spatial Action Bar: Touch Hints + Dedicated AR (USDZ/QuickLook) & VR (WebXR/Cardboard) */}
          <div className="lg:hidden px-4 py-3 border-t border-white/10 bg-[#0c1220] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-[11px] font-mono text-[#929BA4]">
              {isVRMode
                ? '1-finger look 360° · Pinch FOV · Double-tap floor to teleport'
                : activeService === 'virtual-tour'
                ? '1-finger look 360° · Pinch zoom · Tap hotspots or Gyro'
                : '1-finger orbit · Pinch zoom · 2-finger pan'}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {isIOSNativeAR ? (
                <a
                  rel="ar"
                  href={activeUsdzPath}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/viztr/xr-webar.jpg"
                    alt="Apple AR Quick Look"
                    width={16}
                    height={16}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded object-cover shrink-0"
                  />
                  <span>Launch AR via USDZ / QuickLook</span>
                </a>
              ) : arPlatform.isAndroid ? (
                <a
                  href={ANDROID_SCENE_VIEWER_INTENT_URL}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#63D7E8] text-[#090d16] text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Launch AR (Scene Viewer)</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => openActiveQR(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950/60 border border-cyan-400/50 text-[11px] font-mono font-semibold text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Launch AR via USDZ / QuickLook</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!isVRMode) {
                    setInViewport(true);
                    onSelectService('virtual-reality');
                  } else {
                    handleRequestVRSession();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-[#090d16] text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Glasses className="w-3.5 h-3.5" />
                <span>Enter WebXR / Cardboard VR</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* SYNCHRONIZED HORIZONTAL CATEGORY (Studio / XR World) & RIGHT-DOCKED DYNAMIC VERTICAL SERVICE MENU */}
        <CoordinatedServiceNavigator
          activeService={activeService}
          onSelectService={(svc) => {
            setInViewport(true);
            onSelectService(svc);
          }}
        />
      </div>

      {/* Universal Import / Load Asset Modal (Local Drop + Remote URL Streaming) */}
      <UniversalSpatialImportModal
        open={importModalOpen}
        activeService={activeService as SpatialDisciplineKey}
        fps={telemetry.fps}
        isLoading={isLoadingAsset}
        parseProgress={importProgress}
        statusMessage={ingestedAssetNotice}
        errorMessage={importError}
        onClose={() => setImportModalOpen(false)}
        onSelectLocalFile={handleLocalFileImport}
        onStreamRemoteUrl={handleRemoteUrlStream}
      />
    </section>
  );
}
