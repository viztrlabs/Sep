'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  Code2,
  Compass,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Headset,
  Images,
  Info,
  Layers,
  LayoutGrid,
  Mail,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useClickOutside } from '@/hooks/useClickOutside';
import { resolveSpatialAssetUrl } from '@/lib/xr/resolve-spatial-asset-url';
import {
  InCanvasServiceStage,
  type ActiveSpatialService,
} from '@/components/spatial/InCanvasServiceStage';
import {
  DEFAULT_SPATIAL_NAVIGATION_CONFIG,
  ThreePanoramaEngine,
  type SpatialNavigationConfig,
  type ThreePanoramaHotspotHandle,
  type TileSourceDescriptor,
} from '@/lib/xr/three-panorama-engine';
import { MiniMapRadar } from '@/components/spatial/MiniMapRadar';
import { NavigationTuningPopover } from '@/components/spatial/NavigationTuningPopover';
import type { Pano2VrHotspotLink, Pano2VrParsedNode } from '@/lib/spatial/types';

type SpatialViewMode = 'inside' | 'floorplan';

function VrGogglesIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3.8a1.5 1.5 0 0 1-1.3-.75l-.9-1.5a1.15 1.15 0 0 0-2 0l-.9 1.5A1.5 1.5 0 0 1 8.8 17H5a2 2 0 0 1-2-2V9z" />
      <circle cx="8" cy="12" r="1.5" />
      <circle cx="16" cy="12" r="1.5" />
    </svg>
  );
}

function HudTooltip({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 rounded-md bg-[#090d16]/95 border border-white/15 text-[10px] font-mono text-[#dbfcff] opacity-0 group-hover/tip:opacity-100 transition-opacity shadow-xl z-50">
      {label}
    </span>
  );
}

export interface RelatedSpaceCard {
  slug: string;
  title: string;
  company: string;
  thumbnailUrl: string;
}

interface HeadlessSpatialViewerProps {
  projectTitle: string;
  slug: string;
  baseUrl: string;
  panoNodes: Pano2VrParsedNode[];
  disabledNodeIds?: string[];
  allowRawHtmlToggle?: boolean;
  rawHtmlUrl?: string;
  studioName?: string;
  locationLabel?: string;
  description?: string;
  dollhouseGlbUrl?: string;
  floorplanImageUrl?: string;
  introVideoUrl?: string;
  tags?: string[];
  relatedSpaces?: RelatedSpaceCard[];
  initialNavigationConfig?: Partial<SpatialNavigationConfig>;
  projectAssets?: {
    glbUrl?: string;
    mobileGlbUrl?: string;
    usdzUrl?: string;
    splatUrl?: string;
  };
  showBrandWatermark?: boolean;
  brandWatermarkLogoUrl?: string;
  isPreviewMode?: boolean;
  initialService?: ActiveSpatialService;
}

function sanitizeLabelText(raw: string): string {
  return raw
    .trim()
    .replace(/\bdinning\b/gi, (m) => (m[0] === 'D' ? 'Dining' : 'dining'))
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function sanitizeNodeTitle(node: Pano2VrParsedNode): string {
  const raw = (node.title || node.nodeId).trim();
  const fixed = raw.replace(/\bdinning\b/gi, (m) => (m[0] === 'D' ? 'Dining' : 'dining'));
  if (fixed.toLowerCase() !== node.nodeId.toLowerCase()) {
    return fixed.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const m = node.nodeId.match(/^node(\d+)$/i);
  return m ? `Room ${m[1].padStart(2, '0')}` : fixed;
}

function isCuratedNode(node: Pano2VrParsedNode): boolean {
  const raw = (node.title || '').trim();
  if (!raw || raw.toLowerCase() === node.nodeId.toLowerCase()) return false;
  if (/^node\d+$/i.test(raw)) return false;
  return true;
}

function resolveNodeThumb(baseUrl: string, node: Pano2VrParsedNode): string {
  const rel =
    node.thumbnailUrl ||
    (node.tileUrlTemplate && node.tileUrlTemplate !== '__equirectangular__'
      ? node.tileUrlTemplate
      : node.previewUrl || `tiles/${node.nodeId}/cf_%c/l_%l/c_%x/tile_%y.jpg`)
      .replace(/%c/g, '0')
      .replace(/%l/g, '0')
      .replace(/%x/g, '0')
      .replace(/%y/g, '0');
  if (/^(https?:\/\/|blob:|data:|\/)/i.test(rel)) return rel;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return cleanBase ? `${cleanBase}/${rel.replace(/^\/+/, '')}` : `/${rel.replace(/^\/+/, '')}`;
}

const EMPTY_DISABLED_NODE_IDS: string[] = [];
const DEFAULT_TAGS = ['Residential', '16K HDR', 'WebXR', 'Architectural Twin'];
const EMPTY_RELATED_SPACES: RelatedSpaceCard[] = [];

export default function HeadlessSpatialViewer({
  projectTitle,
  slug,
  baseUrl,
  panoNodes,
  disabledNodeIds = EMPTY_DISABLED_NODE_IDS,
  allowRawHtmlToggle = true,
  rawHtmlUrl,
  studioName = 'VizTR Spatial Studio',
  locationLabel = 'Coastal Architecture Showcase',
  description = 'Explore every interior volume with 16K progressive cube-face streaming, calibrated architectural sightlines, and real-time spatial measurement.',
  dollhouseGlbUrl,
  floorplanImageUrl,
  introVideoUrl,
  tags = DEFAULT_TAGS,
  relatedSpaces = EMPTY_RELATED_SPACES,
  initialNavigationConfig,
  projectAssets,
  showBrandWatermark = true,
  brandWatermarkLogoUrl,
  isPreviewMode = false,
  initialService = 'virtual-tour',
}: HeadlessSpatialViewerProps) {
  const [previewNodes, setPreviewNodes] = useState<Pano2VrParsedNode[] | null>(null);
  const [previewActive, setPreviewActive] = useState(isPreviewMode);
  const [previewFloorplanUrl, setPreviewFloorplanUrl] = useState<string | undefined>(floorplanImageUrl);

  useEffect(() => {
    setPreviewFloorplanUrl(floorplanImageUrl);
  }, [floorplanImageUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const shouldPreview = isPreviewMode || params.get('preview') === '1';
    if (!shouldPreview) return;
    setPreviewActive(true);
    try {
      const safeSlug = slug.replace(/[^a-zA-Z0-9._-]/g, '_');
      const raw = window.localStorage.getItem(`viztr_preview_tour_${safeSlug}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        scenes?: Array<{
          id: string;
          name?: string;
          url?: string;
          thumbnailUrl?: string;
          initialYaw?: number;
          initialPitch?: number;
          initialFov?: number;
          northOffset?: number;
          floorplanPin?: { fx: number; fy: number };
          position?: { x: number; y: number; z?: number };
          isCuratedHighlight?: boolean;
          floorId?: string;
          worldPosition?: [number, number, number];
          hotspots?: Array<{
            id: string;
            type?: string;
            targetSceneId?: string;
            yaw: number;
            pitch: number;
            title?: string;
            label?: string;
            description?: string;
            targetService?: ActiveSpatialService;
            spatialServiceTarget?: ActiveSpatialService;
            targetAssetUrl?: string;
            modelUrl?: string;
            modelFormat?: string;
          }>;
        }>;
        tourSettings?: {
          navigationConfig?: Partial<SpatialNavigationConfig>;
          floorplanImageUrl?: string;
        };
      };
      if (parsed.tourSettings?.floorplanImageUrl) {
        setPreviewFloorplanUrl(parsed.tourSettings.floorplanImageUrl);
      }
      if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        const mapped: Pano2VrParsedNode[] = parsed.scenes.map((s) => ({
          nodeId: s.id,
          title: s.name || s.id,
          yaw: s.initialYaw || 0,
          pitch: s.initialPitch || 0,
          fov: s.initialFov || 75,
          northOffset: s.northOffset || 0,
          floorplanPin:
            s.floorplanPin ||
            (s.position && typeof s.position.x === 'number' && typeof s.position.y === 'number'
              ? { fx: s.position.x, fy: s.position.y }
              : undefined),
          previewUrl: s.url || '/images/viztr/hero-pavilion.jpg',
          thumbnailUrl: s.thumbnailUrl || s.url,
          tileUrlTemplate: '__equirectangular__',
          hotspots: (s.hotspots || []).map((h) => ({
            id: h.id,
            targetNodeId: h.targetSceneId || '',
            yaw: (-h.yaw * 180) / Math.PI,
            pitch: (h.pitch * 180) / Math.PI,
            title: h.title || h.label,
            description: h.description,
            isInfoPin:
              h.type !== 'navigation' && !h.targetSceneId && !h.targetService && !h.modelUrl,
            ...(h.targetService || h.spatialServiceTarget
              ? {
                  targetService: (h.targetService || h.spatialServiceTarget) as Pano2VrHotspotLink['targetService'],
                  targetAssetUrl: h.targetAssetUrl || h.modelUrl,
                }
              : {}),
            ...(h.modelUrl
              ? {
                  modelUrl: h.modelUrl,
                  modelFormat: h.modelFormat,
                }
              : {}),
          })),
        }));
        setPreviewNodes(mapped);
        setCurrentNodeId((prev) =>
          mapped.some((m) => m.nodeId === prev) ? prev : mapped[0].nodeId
        );
      }
      if (parsed.tourSettings?.navigationConfig) {
        setNavConfig((prev) => ({ ...prev, ...parsed.tourSettings?.navigationConfig }));
      }
    } catch {
      // Ignore malformed preview storage
    }
  }, [isPreviewMode, slug]);

  const activeNodes = useMemo(
    () => (previewNodes ?? panoNodes).filter((n) => !disabledNodeIds.includes(n.nodeId)),
    [previewNodes, panoNodes, disabledNodeIds]
  );

  const curatedNodes = useMemo(() => {
    const named = activeNodes.filter(isCuratedNode);
    return named.length > 0 ? named : activeNodes.slice(0, 8);
  }, [activeNodes]);

  const [currentNodeId, setCurrentNodeId] = useState<string>(
    activeNodes[0]?.nodeId || 'node1'
  );
  const [viewMode, setViewMode] = useState<SpatialViewMode>('inside');
  const [activeFloorId, setActiveFloorId] = useState<string>('all');
  const [reelOpen, setReelOpen] = useState(false);
  const [guidedTour, setGuidedTour] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<[number, number, number][]>([]);
  const [measureMeters, setMeasureMeters] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [compassDeg, setCompassDeg] = useState(0);
  const [activeInfoPin, setActiveInfoPin] = useState<Pano2VrHotspotLink | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'curated' | 'dollhouse'>('all');
  const [embedOpen, setEmbedOpen] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [floorMenuOpen, setFloorMenuOpen] = useState(false);
  const [serviceSwitcherOpen, setServiceSwitcherOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [activeService, setActiveService] = useState<ActiveSpatialService>(initialService);
  const [activeAssetOverride, setActiveAssetOverride] = useState<{
    glbUrl?: string;
    splatUrl?: string;
  } | null>(null);
  const [hudHidden, setHudHidden] = useState(false);
  const [navConfig, setNavConfig] = useState<SpatialNavigationConfig>({
    ...DEFAULT_SPATIAL_NAVIGATION_CONFIG,
    ...(initialNavigationConfig || {}),
  });
  const [isDebugMode, setIsDebugMode] = useState(false);
  const [reticleHover, setReticleHover] = useState<{
    targetRoomId: string;
    label?: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  // Lead Form State
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadMessage, setLeadMessage] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreePanoramaEngine | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const hotspotHandlesRef = useRef<ThreePanoramaHotspotHandle[]>([]);
  const pendingTargetViewRef = useRef<{ yaw: number; pitch: number; fov?: number } | null>(null);
  const urlTimerRef = useRef<number | null>(null);
  const reelRef = useRef<HTMLDivElement | null>(null);
  const floorMenuRef = useRef<HTMLDivElement | null>(null);
  const serviceSwitcherRef = useRef<HTMLDivElement | null>(null);
  const shareRef = useRef<HTMLDivElement | null>(null);
  const tuningRef = useRef<HTMLDivElement | null>(null);

  useClickOutside(reelRef, reelOpen, () => setReelOpen(false));
  useClickOutside(floorMenuRef, floorMenuOpen, () => setFloorMenuOpen(false));
  useClickOutside(serviceSwitcherRef, serviceSwitcherOpen, () => setServiceSwitcherOpen(false));
  useClickOutside(shareRef, shareOpen, () => setShareOpen(false));
  useClickOutside(tuningRef, tuningOpen, () => setTuningOpen(false));

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  const currentNode = useMemo(
    () => activeNodes.find((n) => n.nodeId === currentNodeId) || activeNodes[0] || null,
    [activeNodes, currentNodeId]
  );

  const currentNodeRef = useRef(currentNode);
  currentNodeRef.current = currentNode;
  const currentNodeIdRef = useRef(currentNodeId);
  currentNodeIdRef.current = currentNodeId;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const navConfigRef = useRef(navConfig);
  navConfigRef.current = navConfig;
  const sceneLoadedResolverRef = useRef<(() => void) | null>(null);

  const didInitDeepLinkRef = useRef(false);

  // Read initial deep-linked camera state on mount
  useEffect(() => {
    if (typeof window === 'undefined' || didInitDeepLinkRef.current) return;
    if (activeNodes.length === 0) return;
    didInitDeepLinkRef.current = true;
    const sp = new URLSearchParams(window.location.search);
    setIsDebugMode(sp.get('debug') === '1');
    const nodeParam = sp.get('node');
    const yawParam = Number(sp.get('yaw'));
    const pitchParam = Number(sp.get('pitch'));
    const fovParam = Number(sp.get('fov'));
    const modeParam = sp.get('mode') as SpatialViewMode | null;

    if (modeParam === 'inside' || modeParam === 'floorplan') {
      setViewMode(modeParam);
    }
    if (nodeParam && activeNodes.some((n) => n.nodeId === nodeParam)) {
      if (Number.isFinite(yawParam) && Number.isFinite(pitchParam)) {
        pendingTargetViewRef.current = {
          yaw: yawParam,
          pitch: pitchParam,
          fov: Number.isFinite(fovParam) && fovParam > 10 ? fovParam : undefined,
        };
      }
      setCurrentNodeId(nodeParam);
    }
  }, [activeNodes]);

  // Smooth spatial glide transition before switching panorama node
  const navigateToNode = useCallback(
    (
      targetNodeId: string,
      targetView?: { yaw: number; pitch: number; fov?: number },
      glideFrom?: { yaw: number; pitch: number }
    ) => {
      if (!activeNodes.some((n) => n.nodeId === targetNodeId)) return;
      pendingTargetViewRef.current = targetView || null;
      setActiveInfoPin(null);

      if (glideFrom && engineRef.current && viewMode === 'inside') {
        const dist = Math.max(1.8, Math.min(5.5, 1.6 / Math.tan(Math.max(0.18, Math.abs(glideFrom.pitch || -0.35)))));
        const dx = Math.sin(glideFrom.yaw) * dist;
        const dz = -Math.cos(glideFrom.yaw) * dist;
        void engineRef.current.transitionToNode([dx, dz], () => {
          return new Promise<void>((resolve) => {
            sceneLoadedResolverRef.current = resolve;
            setViewMode('inside');
            setCurrentNodeId(targetNodeId);
            // Safety timeout in case tile load takes longer than expected
            window.setTimeout(() => {
              if (sceneLoadedResolverRef.current === resolve) {
                sceneLoadedResolverRef.current = null;
                resolve();
              }
            }, 900);
          });
        });
        return;
      }

      setViewMode('inside');
      setCurrentNodeId(targetNodeId);
    },
    [activeNodes, viewMode]
  );

  const navigateToNodeRef = useRef(navigateToNode);
  navigateToNodeRef.current = navigateToNode;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new ThreePanoramaEngine(
      el,
      {},
      {
        onWebGLContextLost: () => setContextLost(true),
        onWebGLContextRestored: () => setContextLost(false),
      }
    );
    engineRef.current = engine;

    if (dollhouseGlbUrl) {
      void engine.loadDollhouseMesh(dollhouseGlbUrl);
    }
    engine.setNavigationConfig(navConfigRef.current);

    const unsubView = engine.onViewChange((v) => {
      const yawDeg = Number(((-v.yaw * 180) / Math.PI).toFixed(1));
      const pitchDeg = Number(((v.pitch * 180) / Math.PI).toFixed(1));
      const fovDeg = Number(((v.fov * 180) / Math.PI).toFixed(1));
      setCompassDeg(yawDeg);

      if (urlTimerRef.current) window.clearTimeout(urlTimerRef.current);
      urlTimerRef.current = window.setTimeout(() => {
        if (typeof window === 'undefined') return;
        const url = new URL(window.location.href);
        url.searchParams.set('node', currentNodeRef.current?.nodeId || currentNodeIdRef.current);
        url.searchParams.set('yaw', String(yawDeg));
        url.searchParams.set('pitch', String(pitchDeg));
        url.searchParams.set('fov', String(fovDeg));
        url.searchParams.set('mode', viewModeRef.current);
        window.history.replaceState(null, '', url.toString());
      }, 350);
    });

    const unsubClick = engine.onFloorRingClick((targetSceneId) => {
      if (!targetSceneId) return;
      const hs = currentNodeRef.current?.hotspots.find((h) => h.targetNodeId === targetSceneId);
      navigateToNodeRef.current(
        targetSceneId,
        hs?.targetView,
        hs ? { yaw: (-hs.yaw * Math.PI) / 180, pitch: (hs.pitch * Math.PI) / 180 } : undefined
      );
    });

    const unsubReticle = engine.onReticleHover((info) => {
      setReticleHover(info);
    });

    const pauseOnInteract = () => {
      setGuidedTour((prev) => (prev ? false : prev));
    };
    el.addEventListener('pointerdown', pauseOnInteract);
    el.addEventListener('wheel', pauseOnInteract, { passive: true });

    return () => {
      el.removeEventListener('pointerdown', pauseOnInteract);
      el.removeEventListener('wheel', pauseOnInteract);
      unsubReticle();
      unsubView();
      unsubClick();
      if (urlTimerRef.current) window.clearTimeout(urlTimerRef.current);
      hotspotHandlesRef.current.forEach((h) => h.destroy());
      hotspotHandlesRef.current = [];
      engine.destroy();
      engineRef.current = null;
    };
  }, [dollhouseGlbUrl]);

  useEffect(() => {
    engineRef.current?.setNavigationConfig(navConfig);
  }, [navConfig]);

  // Sync camera mode, URL ?mode= param, and floor clipping plane
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setCameraMode(viewMode === 'inside' ? 'walkthrough' : viewMode);
    if (viewMode === 'floorplan') {
      engine.setFloorClipHeight(activeFloorId === 'floor-1' ? 3.2 : 100);
    } else {
      engine.setFloorClipHeight(100);
    }
    engine.resize();
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', viewMode);
      window.history.replaceState(null, '', url.toString());
    }
  }, [viewMode, activeFloorId]);

  // Guided Tour auto-pan + auto-advance across curated nodes
  useEffect(() => {
    engineRef.current?.setAutorotate(guidedTour, 7);
    if (!guidedTour || curatedNodes.length < 2) return;
    const timer = window.setInterval(() => {
      const idx = curatedNodes.findIndex((n) => n.nodeId === currentNodeId);
      const next = curatedNodes[(idx + 1) % curatedNodes.length];
      if (next) navigateToNode(next.nodeId);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [guidedTour, curatedNodes, currentNodeId, navigateToNode]);

  // Load cube-face pyramid & calibrated hotspots on room change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !currentNode) return;

    const isEquirect = currentNode.tileUrlTemplate === '__equirectangular__';
    const descriptor: TileSourceDescriptor = isEquirect
      ? {
          mode: 'equirectangular',
          baseUrl,
          equirectangularUrl: currentNode.previewUrl || currentNode.thumbnailUrl || '/images/viztr/hero-pavilion.jpg',
        }
      : {
          mode: 'cube_tiles',
          baseUrl,
          tileUrlTemplate: currentNode.tileUrlTemplate,
          previewUrl: currentNode.previewUrl,
          levelSize: currentNode.levelSize,
          tileSize: currentNode.tileSize,
          maxLevel: currentNode.maxLevel,
        };

    engine.setLimits({
      minFovRad: ((currentNode.fovMin ?? 30) * Math.PI) / 180,
      maxFovRad: ((currentNode.fovMax ?? 120) * Math.PI) / 180,
    });

    const override = pendingTargetViewRef.current;
    pendingTargetViewRef.current = null;

    const initialYawDeg = override?.yaw ?? currentNode.yaw;
    const initialPitchDeg = override?.pitch ?? currentNode.pitch;
    const initialFovDeg = override?.fov ?? currentNode.fov;

    engine.setView(
      {
        yaw: (-initialYawDeg * Math.PI) / 180,
        pitch: (initialPitchDeg * Math.PI) / 180,
        fov: ((initialFovDeg || 75) * Math.PI) / 180,
      },
      true
    );

    void (async () => {
      const ok = await engine.loadCubeTilePyramid(descriptor);
      if (!ok) {
        await engine.loadImage('/images/viztr/hero-pavilion.jpg');
        showToast(`Tiles for ${sanitizeNodeTitle(currentNode)} are not uploaded yet â€” showing preview`);
      }
      if (sceneLoadedResolverRef.current) {
        const res = sceneLoadedResolverRef.current;
        sceneLoadedResolverRef.current = null;
        res();
      }
    })();

    hotspotHandlesRef.current.forEach((h) => h.destroy());
    hotspotHandlesRef.current = [];

    const navHotspots = currentNode.hotspots
      .filter((h) => !h.isInfoPin && h.targetNodeId && !disabledNodeIds.includes(h.targetNodeId))
      .map((h) => {
        const targetNode = activeNodes.find((n) => n.nodeId === h.targetNodeId);
        const rawLabel = h.title || (targetNode ? sanitizeNodeTitle(targetNode) : h.targetNodeId);
        return {
          id: h.id,
          targetSceneId: h.targetNodeId,
          yaw: (-h.yaw * Math.PI) / 180,
          pitch: (h.pitch * Math.PI) / 180,
          label: sanitizeLabelText(rawLabel),
        };
      });

    engine.syncSceneFloorRings(navHotspots);

    for (const h of currentNode.hotspots) {
      if (!h.isInfoPin && (!h.targetNodeId || disabledNodeIds.includes(h.targetNodeId))) {
        continue;
      }
      const targetNode = activeNodes.find((n) => n.nodeId === h.targetNodeId);
      const pinEl = document.createElement('button');
      pinEl.type = 'button';
      pinEl.className =
        'pointer-events-auto -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#090d16]/75 backdrop-blur-md border border-[#38bdf8]/55 hover:border-[#38bdf8] text-white text-[11px] font-mono shadow-lg transition-transform hover:scale-105 cursor-pointer';
      const labelText = sanitizeLabelText(
        h.title || (targetNode ? sanitizeNodeTitle(targetNode) : h.isInfoPin ? 'Info' : 'Move')
      );
      pinEl.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${
        h.isInfoPin ? 'bg-amber-400' : 'bg-[#38bdf8]'
      }"></span><span class="whitespace-nowrap">${labelText}</span>`;

      pinEl.onclick = (ev) => {
        ev.stopPropagation();
        const hsExtra = h as Pano2VrHotspotLink & {
          targetService?: ActiveSpatialService;
          spatialServiceTarget?: ActiveSpatialService;
          targetAssetUrl?: string;
          modelUrl?: string;
          modelFormat?: string;
        };
        const resolvedService =
          hsExtra.targetService ||
          hsExtra.spatialServiceTarget ||
          (hsExtra.modelUrl
            ? hsExtra.modelFormat === 'glb' || hsExtra.modelFormat === 'gltf'
              ? 'webxr'
              : 'vizsplat'
            : undefined);
        const resolvedAssetUrl = resolveSpatialAssetUrl(
          hsExtra.targetAssetUrl || hsExtra.modelUrl,
          baseUrl
        );
        if (resolvedService) {
          setActiveAssetOverride(
            resolvedAssetUrl
              ? resolvedService === 'vizsplat'
                ? { splatUrl: resolvedAssetUrl }
                : { glbUrl: resolvedAssetUrl }
              : null
          );
          setActiveService(resolvedService);
          return;
        }
        if (h.isInfoPin) {
          setActiveInfoPin(h);
        } else if (h.targetNodeId) {
          navigateToNode(h.targetNodeId, h.targetView, {
            yaw: (-h.yaw * Math.PI) / 180,
            pitch: (h.pitch * Math.PI) / 180,
          });
        }
      };

      const handle = engine.createHotspot(pinEl, {
        yaw: (-h.yaw * Math.PI) / 180,
        pitch: (h.pitch * Math.PI) / 180,
      });
      hotspotHandlesRef.current.push(handle);
    }

    const neighborDescriptors: TileSourceDescriptor[] = navHotspots
      .map((h) => activeNodes.find((n) => n.nodeId === h.targetSceneId))
      .filter((n): n is Pano2VrParsedNode => Boolean(n))
      .map((n) => ({
        mode: 'cube_tiles',
        baseUrl,
        tileUrlTemplate: n.tileUrlTemplate,
        previewUrl: n.previewUrl,
        levelSize: n.levelSize,
        tileSize: n.tileSize,
        maxLevel: n.maxLevel,
      }));

    if (neighborDescriptors.length > 0) {
      void engine.prefetchNeighborTiles(neighborDescriptors);
    }
  }, [activeNodes, baseUrl, currentNode, disabledNodeIds, navigateToNode]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!measuring || !engineRef.current) return;
    const hit = engineRef.current.raycastFloorOrDollhouse(e.clientX, e.clientY);
    if (!hit) return;
    setMeasurePoints((prev) => {
      const next = prev.length >= 2 ? [hit] : [...prev, hit];
      if (next.length === 2) {
        engineRef.current?.setMeasurementLine(next[0], next[1]);
        const dx = next[1][0] - next[0][0];
        const dy = next[1][1] - next[0][1];
        const dz = next[1][2] - next[0][2];
        const meters = Math.hypot(dx, dy, dz);
        setMeasureMeters(meters);
      } else {
        engineRef.current?.setMeasurementLine(null, null);
        setMeasureMeters(null);
      }
      return next;
    });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Deep-link copied at current camera view');
    } catch {
      showToast('Copy URL from address bar to share');
    }
  };

  const toggleFullscreen = async () => {
    if (!heroRef.current) return;
    if (!document.fullscreenElement) {
      await heroRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const handleEnterXr = () => {
    setActiveService((prev) => (prev === 'vr' ? 'virtual-tour' : 'vr'));
  };

  const handleHeroDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [data-hud-interactive="true"]')) {
      return;
    }
    setHudHidden((prev) => {
      const next = !prev;
      if (next) {
        setReelOpen(false);
        setFloorMenuOpen(false);
        setServiceSwitcherOpen(false);
        setShareOpen(false);
        setTuningOpen(false);
        showToast('Double-click to show controls');
      }
      return next;
    });
  };

  const handleJumpFromEditorial = (nodeId: string) => {
    navigateToNode(nodeId);
    heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadEmail.trim()) return;
    setLeadSubmitting(true);
    try {
      await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadName,
          email: leadEmail,
          message: leadMessage || `Inquiry regarding ${projectTitle}`,
          source: `virtual-tour:${slug}`,
        }),
      });
      setLeadSubmitted(true);
      showToast('Inquiry sent to studio');
    } catch {
      showToast('Unable to submit inquiry right now');
    } finally {
      setLeadSubmitting(false);
    }
  };

  const isDev = process.env.NODE_ENV === 'development';
  const embedSnippet = `<iframe src="${typeof window !== 'undefined' ? window.location.origin : ''}/virtual-tour/${slug}" width="100%" height="640" frameborder="0" allowfullscreen allow="xr-spatial-tracking; fullscreen"></iframe>`;

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#0b0d12] text-white">
      {/* 1. HERO CLEAN-SCREEN PLAYER (Full-Viewport 100dvh) */}
      <section
        ref={heroRef}
        onClick={handleCanvasClick}
        onDoubleClick={handleHeroDoubleClick}
        className={`relative w-full ${
          isFullscreen ? 'h-screen' : 'h-[100dvh]'
        } bg-[#131314] overflow-hidden select-none ${measuring ? 'cursor-crosshair' : ''}`}
      >
        <div ref={containerRef} className="w-full h-full" />

        {/* In-Canvas Multi-Service Stage (WebXR, WebAR, VR, VizSplat) */}
        {activeService !== 'virtual-tour' && (
          <div className="absolute inset-0 z-15">
            <InCanvasServiceStage
              service={activeService}
              projectTitle={projectTitle}
              slug={slug}
              glbUrl={resolveSpatialAssetUrl(activeAssetOverride?.glbUrl || projectAssets?.glbUrl, baseUrl) || undefined}
              mobileGlbUrl={resolveSpatialAssetUrl(projectAssets?.mobileGlbUrl, baseUrl) || undefined}
              usdzUrl={resolveSpatialAssetUrl(projectAssets?.usdzUrl, baseUrl) || undefined}
              splatUrl={resolveSpatialAssetUrl(activeAssetOverride?.splatUrl || projectAssets?.splatUrl, baseUrl) || undefined}
              onBackToTour={() => {
                setActiveService('virtual-tour');
                setActiveAssetOverride(null);
              }}
            />
          </div>
        )}

        {/* Dollhouse / Floorplan Spatial Cutaway Fallback when no GLB is attached */}
        {viewMode !== 'inside' && !dollhouseGlbUrl && (
          <div className="absolute inset-0 z-10 bg-[#090d16]/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6">
            <div className="max-w-3xl w-full rounded-2xl border border-white/12 bg-[#111520]/90 p-5 sm:p-6 space-y-5 shadow-2xl">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#38bdf8]">
                  Orthographic Floor Plan
                </div>
                <h2 className="text-base sm:text-lg font-display font-bold text-white">
                  {projectTitle} â€” Select any space to enter
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[46vh] overflow-y-auto pr-1">
                {curatedNodes.map((n) => (
                  <button
                    key={n.nodeId}
                    type="button"
                    onClick={() => navigateToNode(n.nodeId)}
                    className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                      n.nodeId === currentNode?.nodeId
                        ? 'border-[#38bdf8] ring-1 ring-[#38bdf8]'
                        : 'border-white/10 hover:border-[#38bdf8]/60'
                    }`}
                  >
                    <div className="aspect-video bg-zinc-900 overflow-hidden">
                      <img
                        src={resolveNodeThumb(baseUrl, n)}
                        alt={sanitizeNodeTitle(n)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="px-2.5 py-2 bg-[#090d16]">
                      <div className="text-xs font-medium text-white truncate">
                        {sanitizeNodeTitle(n)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Context Lost Overlay */}
        {contextLost && (
          <div className="absolute inset-0 z-40 bg-[#131314]/90 flex flex-col items-center justify-center gap-3">
            <p className="text-sm font-mono text-[#dbfcff]">
              WebGL context paused â€” restoring GPU buffers...
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#38bdf8] text-[#131314] text-xs font-mono font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Viewport
            </button>
          </div>
        )}

        {/* CLEAN-SCREEN HUD */}
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 lg:p-6 transition-opacity duration-300 ${
            hudHidden ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Top-Left Subtle Title Block */}
          <div className="flex items-start justify-between gap-4">
            <div className="max-w-md">
              <div className="flex items-center gap-2 text-base sm:text-lg font-medium tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
                <span>{projectTitle}</span>
                {previewActive && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-mono uppercase tracking-wider text-amber-200">
                    Preview Mode
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-200/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                Presented by {studioName} Â· {currentNode ? sanitizeNodeTitle(currentNode) : ''}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isDebugMode && allowRawHtmlToggle && rawHtmlUrl && (
                <a
                  href={`/virtual-tour/${encodeURIComponent(slug)}?viewer=raw_html`}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#090d16]/70 backdrop-blur-md border border-white/10 hover:border-[#38bdf8] text-[10px] font-mono text-zinc-300"
                >
                  Raw Pano2VR HTML
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {showBrandWatermark && (
                <Link
                  href="/"
                  data-hud-interactive="true"
                  className="pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#090d16]/65 backdrop-blur-md border border-white/10 hover:border-[#38bdf8]/50 transition-colors"
                  title="Powered by VizTR"
                >
                  {brandWatermarkLogoUrl ? (
                    <img
                      src={brandWatermarkLogoUrl}
                      alt="Brand Logo"
                      className="h-5 w-auto object-contain"
                    />
                  ) : (
                    <>
                      <span className="w-5 h-5 rounded-md bg-[#38bdf8] text-[#090d16] font-mono font-black text-[11px] flex items-center justify-center">
                        V
                      </span>
                      <span className="text-xs font-display font-bold tracking-wider text-white">
                        VizTR
                      </span>
                    </>
                  )}
                </Link>
              )}
            </div>
          </div>

          {/* Floating Magnetic Reticle Destination Label */}
          {reticleHover && (
            <div
              className="fixed z-30 pointer-events-none -translate-x-1/2 -translate-y-full px-2.5 py-1 rounded-full bg-[#090d16]/85 backdrop-blur-md border border-[#38bdf8]/60 text-[11px] font-mono text-[#dbfcff] shadow-lg"
              style={{ left: reticleHover.screenX, top: reticleHover.screenY - 14 }}
            >
              Walk to {reticleHover.label || reticleHover.targetRoomId}
            </div>
          )}

          {/* Measurement Readout Pill */}
          {measuring && (
            <div className="pointer-events-auto self-center flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#090d16]/85 backdrop-blur-md border border-[#38bdf8]/50 text-xs font-mono text-[#dbfcff]">
              <span>
                {measureMeters !== null
                  ? `${measureMeters.toFixed(2)} m (${(measureMeters * 3.28084).toFixed(1)} ft)`
                  : measurePoints.length === 1
                    ? 'Click second point to measure'
                    : 'Measurement Mode: click two points'}
              </span>
              {measurePoints.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMeasurePoints([]);
                    setMeasureMeters(null);
                    engineRef.current?.setMeasurementLine(null, null);
                  }}
                  className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {/* Bottom Controls */}
          <div className={`flex flex-col gap-2.5 ${hudHidden ? 'pointer-events-none' : ''}`}>
            {/* Collapsible Highlight Reel */}
            {reelOpen && curatedNodes.length > 0 && (
              <div
                ref={reelRef}
                data-hud-interactive="true"
                className="pointer-events-auto max-w-[calc(100vw-1.5rem)] sm:max-w-[calc(100vw-2.5rem)] overflow-x-auto flex items-center gap-2.5 p-2 rounded-2xl bg-[#090d16]/80 backdrop-blur-xl border border-white/12 snap-x snap-mandatory"
              >
                {curatedNodes.map((node) => {
                  const active = node.nodeId === currentNode?.nodeId;
                  return (
                    <button
                      key={node.nodeId}
                      type="button"
                      onClick={() => {
                        navigateToNode(node.nodeId);
                        setReelOpen(false);
                      }}
                      className={`group relative w-32 sm:w-40 aspect-video rounded-xl overflow-hidden shrink-0 snap-start border transition-all cursor-pointer ${
                        active
                          ? 'border-[#38bdf8] ring-2 ring-[#38bdf8]/40'
                          : 'border-white/10 hover:border-white/35'
                      }`}
                    >
                      <img
                        src={resolveNodeThumb(baseUrl, node)}
                        alt={sanitizeNodeTitle(node)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-left">
                        <div className="text-[11px] font-medium text-white truncate">
                          {sanitizeNodeTitle(node)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-end justify-between gap-2 min-w-0">
              {/* Bottom-Left Direct Spatial Icon Toolbar */}
              <div
                data-hud-interactive="true"
                className="pointer-events-auto relative flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-[#090d16]/75 backdrop-blur-xl border border-white/12 shrink-0"
              >
                {/* 1. Highlights */}
                <button
                  type="button"
                  onClick={() => setReelOpen((v) => !v)}
                  aria-label="Highlights"
                  className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    reelOpen ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <HudTooltip label={`Highlights (${curatedNodes.length})`} />
                  <Images className="w-4 h-4" />
                  <span
                    className={`absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center ${
                      reelOpen ? 'bg-[#090d16] text-[#38bdf8]' : 'bg-[#38bdf8] text-[#090d16]'
                    }`}
                  >
                    {curatedNodes.length}
                  </span>
                </button>

                {/* 2. Guided Tour */}
                <button
                  type="button"
                  onClick={() => setGuidedTour((v) => !v)}
                  aria-label={guidedTour ? 'Pause Guided Tour' : 'Play Guided Tour'}
                  className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    guidedTour ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <HudTooltip label={guidedTour ? 'Pause Guided Tour' : 'Play Guided Tour'} />
                  {guidedTour ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>

                {/* 3. Inside View */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveService('virtual-tour');
                    setViewMode('inside');
                  }}
                  aria-label="Inside View"
                  className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    activeService === 'virtual-tour' && viewMode === 'inside'
                      ? 'bg-[#38bdf8] text-[#090d16]'
                      : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <HudTooltip label="Inside View" />
                  <Compass className="w-4 h-4" />
                </button>

                {/* 4. Floorplan */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveService('virtual-tour');
                    setViewMode('floorplan');
                  }}
                  aria-label="Floor Plan"
                  className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'floorplan'
                      ? 'bg-[#38bdf8] text-[#090d16]'
                      : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <HudTooltip label="Floor Plan" />
                  <MapIcon className="w-4 h-4" />
                </button>

                {/* 5. All Floors */}
                <div ref={floorMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setFloorMenuOpen((v) => !v)}
                    aria-label="Select Floor"
                    className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      floorMenuOpen || activeFloorId !== 'all'
                        ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                        : 'text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <HudTooltip label="Select Floor" />
                    <Layers className="w-4 h-4" />
                  </button>
                  {floorMenuOpen && (
                    <div className="absolute bottom-12 left-0 z-40 w-32 rounded-xl bg-[#090d16]/95 backdrop-blur-xl border border-white/15 p-1 shadow-2xl space-y-0.5">
                      {[
                        { id: 'all', label: 'All Floors' },
                        { id: 'floor-1', label: 'Floor 1' },
                        { id: 'floor-2', label: 'Floor 2' },
                      ].map((fl) => (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() => {
                            setActiveFloorId(fl.id);
                            setFloorMenuOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                            activeFloorId === fl.id
                              ? 'bg-[#38bdf8] text-[#090d16] font-bold'
                              : 'text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          {fl.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 6. 3D Ruler */}
                <button
                  type="button"
                  onClick={() => {
                    setMeasuring((m) => !m);
                    setMeasurePoints([]);
                    setMeasureMeters(null);
                    engineRef.current?.setMeasurementLine(null, null);
                  }}
                  aria-label="3D Ruler"
                  className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    measuring ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  <HudTooltip label="3D Ruler" />
                  <Ruler className="w-4 h-4" />
                </button>

                {/* 7. Master Service Switcher */}
                <div ref={serviceSwitcherRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setServiceSwitcherOpen((v) => !v)}
                    aria-label="Switch Experience"
                    className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      serviceSwitcherOpen || activeService !== 'virtual-tour'
                        ? 'bg-[#38bdf8] text-[#090d16]'
                        : 'text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <HudTooltip label="Switch Experience" />
                    <LayoutGrid className="w-4 h-4" />
                  </button>

                  {serviceSwitcherOpen && (
                    <div className="absolute bottom-12 left-0 z-40 w-72 rounded-2xl bg-[#090d16]/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-mono font-bold text-[#dbfcff]">
                          VizTR Spatial Services
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">In-Canvas</span>
                      </div>
                      <div className="space-y-1">
                        {(
                          [
                            {
                              id: 'webxr',
                              title: 'WebXR 3D Orbit',
                              desc: 'Interactive PBR architectural model',
                              icon: Globe,
                            },
                            {
                              id: 'webar',
                              title: 'WebAR Tabletop',
                              desc: 'In-dashboard AR & mobile handoff',
                              icon: Smartphone,
                            },
                            {
                              id: 'vr',
                              title: 'Virtual Reality',
                              desc: 'WebXR & stereoscopic VR preview',
                              icon: Headset,
                            },
                            {
                              id: 'virtual-tour',
                              title: 'Virtual Tour',
                              desc: '16K HDR panoramic spatial twin',
                              icon: Compass,
                            },
                            {
                              id: 'vizsplat',
                              title: 'VizSplat (Gaussian Splat)',
                              desc: 'SparkJS 2.0 radiance field capture',
                              icon: Sparkles,
                            },
                          ] as const
                        ).map((svc) => {
                          const SvcIcon = svc.icon;
                          const isActive = activeService === svc.id;
                          return (
                            <button
                              key={svc.id}
                              type="button"
                              onClick={() => {
                                setActiveService(svc.id);
                                setActiveAssetOverride(null);
                                setServiceSwitcherOpen(false);
                              }}
                              className={`w-full text-left flex items-center justify-between gap-2.5 p-2 rounded-xl border transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[#38bdf8]/15 border-[#38bdf8]/60 text-white'
                                  : 'bg-white/[0.03] border-white/5 hover:border-[#38bdf8]/40 text-zinc-200'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    isActive ? 'bg-[#38bdf8] text-[#090d16]' : 'bg-white/5 text-[#38bdf8]'
                                  }`}
                                >
                                  <SvcIcon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-medium truncate">{svc.title}</div>
                                  <div className="text-[10px] text-zinc-400 truncate">{svc.desc}</div>
                                </div>
                              </div>
                              {isActive ? (
                                <span className="px-1.5 py-0.5 rounded bg-[#38bdf8] text-[#090d16] text-[9px] font-mono font-bold shrink-0">
                                  ACTIVE
                                </span>
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom-Right Interactive MiniMapRadar + Utility Cluster */}
              <div
                data-hud-interactive="true"
                className="pointer-events-auto flex items-end gap-1.5 sm:gap-2 shrink-0"
              >
                <div className="hidden sm:block">
                  <MiniMapRadar
                    nodes={activeNodes}
                    activeNodeId={currentNode?.nodeId || currentNodeId}
                    compassDeg={compassDeg}
                    floorplanImageUrl={previewFloorplanUrl}
                    onSelectNode={(id) => navigateToNode(id)}
                    onResetNorth={() =>
                      engineRef.current?.lookTo(
                        { yaw: (-(currentNode?.northOffset || 0) * Math.PI) / 180, pitch: 0 },
                        450
                      )
                    }
                  />
                </div>

                <div className="relative flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-[#090d16]/75 backdrop-blur-xl border border-white/12">
                  {isDebugMode && (
                    <button
                      type="button"
                      onClick={() => setTuningOpen((v) => !v)}
                      aria-label="Reticle Tuning"
                      className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        tuningOpen ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <HudTooltip label="Reticle Tuning" />
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  )}

                  {/* Share Button + Social Popover */}
                  <div ref={shareRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShareOpen((v) => !v)}
                      aria-label="Share"
                      className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        shareOpen ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <HudTooltip label="Share" />
                      <Share2 className="w-4 h-4" />
                    </button>

                    {shareOpen && (
                      <div className="absolute bottom-12 right-0 z-40 w-64 rounded-2xl bg-[#090d16]/95 backdrop-blur-xl border border-white/15 p-3.5 shadow-2xl space-y-3">
                        <div className="text-xs font-mono font-bold text-[#dbfcff]">Share Space</div>
                        <button
                          type="button"
                          onClick={async () => {
                            await handleShare();
                            setShareCopied(true);
                            setTimeout(() => setShareCopied(false), 2000);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#38bdf8] text-[#090d16] text-xs font-mono font-bold cursor-pointer"
                        >
                          {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {shareCopied ? 'Copied!' : 'Copy Deep Link'}
                        </button>
                        <div className="grid grid-cols-5 gap-1.5 pt-1">
                          {[
                            {
                              label: 'WhatsApp',
                              short: 'WA',
                              href: `https://wa.me/?text=${encodeURIComponent(`${projectTitle} ${typeof window !== 'undefined' ? window.location.href : ''}`)}`,
                            },
                            {
                              label: 'X / Twitter',
                              short: 'X',
                              href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}&text=${encodeURIComponent(projectTitle)}`,
                            },
                            {
                              label: 'LinkedIn',
                              short: 'in',
                              href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`,
                            },
                            {
                              label: 'Facebook',
                              short: 'FB',
                              href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`,
                            },
                            {
                              label: 'Email',
                              short: '@',
                              href: `mailto:?subject=${encodeURIComponent(projectTitle)}&body=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`,
                            },
                          ].map((soc) => (
                            <a
                              key={soc.label}
                              href={soc.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={soc.label}
                              className="h-9 rounded-lg bg-white/5 hover:bg-[#38bdf8]/20 border border-white/10 hover:border-[#38bdf8]/50 flex items-center justify-center text-[11px] font-mono text-zinc-200"
                            >
                              {soc.short}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Custom VR Goggles Icon */}
                  <button
                    type="button"
                    onClick={handleEnterXr}
                    aria-label="Enter VR"
                    className={`group/tip relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      activeService === 'vr' ? 'bg-[#38bdf8] text-[#090d16]' : 'text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <HudTooltip label="Enter VR" />
                    <VrGogglesIcon className="w-4 h-4" />
                  </button>

                  {/* Fullscreen */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    className="group/tip relative w-9 h-9 rounded-lg flex items-center justify-center text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    <HudTooltip label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'} />
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        {toastMsg && (
          <div className="fixed top-5 right-5 z-40 px-3.5 py-2 rounded-lg bg-[#090d16]/90 backdrop-blur-md border border-[#38bdf8]/60 text-xs font-mono text-[#dbfcff] shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* Live Reticle & Dolly Tuning Popover (Debug Mode only) */}
        {isDebugMode && tuningOpen && (
          <div ref={tuningRef} data-hud-interactive="true">
            <NavigationTuningPopover
              config={navConfig}
              onChange={setNavConfig}
              onClose={() => setTuningOpen(false)}
              onCopied={() => showToast('Navigation config JSON copied')}
            />
          </div>
        )}

        {/* Info / Mattertag Glassmorphism Drawer */}
        {activeInfoPin && (
          <div
            onClick={() => setActiveInfoPin(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[#090d16]/90 backdrop-blur-xl border border-[#38bdf8]/40 p-5 space-y-3 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#38bdf8]" />
                  <h3 className="text-sm font-display font-bold">
                    {activeInfoPin.title || 'Architectural Detail'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInfoPin(null)}
                  className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs font-mono text-zinc-300 leading-relaxed">
                {activeInfoPin.description || 'No additional description provided for this pin.'}
              </p>
            </div>
          </div>
        )}
      </section>


      {/* Embed Modal */}
      {embedOpen && (
        <div
          onClick={() => setEmbedOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#090d16] border border-white/15 p-5 space-y-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold">Embed Spatial Tour</h3>
              <button
                type="button"
                onClick={() => setEmbedOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={3}
              value={embedSnippet}
              className="w-full p-3 rounded-xl bg-[#131314] border border-white/10 text-[11px] font-mono text-[#dbfcff]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(embedSnippet);
                  setEmbedCopied(true);
                  setTimeout(() => setEmbedCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38bdf8] text-[#090d16] text-xs font-mono font-bold cursor-pointer"
              >
                {embedCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {embedCopied ? 'Copied!' : 'Copy Iframe Snippet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Intro Video Modal */}
      {videoModalOpen && introVideoUrl && (
        <div
          onClick={() => setVideoModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl bg-[#090d16] border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-mono text-[#dbfcff]">{projectTitle} â€” Intro Fly-Through</span>
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                className="p-1 rounded hover:bg-white/10 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <video src={introVideoUrl} controls autoPlay className="w-full aspect-video bg-black" />
          </div>
        </div>
      )}
    </div>
  );
}
