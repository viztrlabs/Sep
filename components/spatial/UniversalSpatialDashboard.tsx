'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import QRCode from 'qrcode';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Check,
  Code2,
  Cpu,
  ExternalLink,
  Layers,
  Loader2,
  Maximize2,
  QrCode,
  Settings,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { prefersReducedMotion } from '@/lib/xr/webgl-lifecycle';
import { buildPublicHttpsUrl, enforceHttpsAssetUrl } from '@/lib/utils/url';
import AdaptiveDockControls from '@/components/spatial/AdaptiveDockControls';

const WebXROrbitEngineViewport = dynamic(
  () => import('@/components/spatial/engines/WebXROrbitEngineViewport'),
  { ssr: false }
);
const WebARTabletopEngineViewport = dynamic(
  () => import('@/components/spatial/engines/WebARTabletopEngineViewport'),
  { ssr: false }
);
const WebXRImmersiveVREngineViewport = dynamic(
  () => import('@/components/spatial/engines/WebXRImmersiveVREngineViewport'),
  { ssr: false }
);
const MatterportTourEngineViewport = dynamic(
  () => import('@/components/spatial/engines/MatterportTourEngineViewport'),
  { ssr: false }
);
const SparkJSSplatEngineViewport = dynamic(
  () => import('@/components/spatial/engines/SparkJSSplatEngineViewport'),
  { ssr: false }
);
import {
  WebGLPerfOverlay,
  WebGLMemoryMonitorDrawer,
  type EngineSessionMemoryRecord,
} from '@/components/spatial/WebGLPerfMonitorOverlay';
import { formatBytesCompact } from '@/lib/xr/webgl-perf-monitor';
import { launchQuickLook } from '@/lib/xr/capabilities';
import { useShowcaseTelemetry } from '@/lib/xr/telemetry-client';
import { SPATIAL_SERVICES, type SpatialServiceItem } from '@/lib/xr/services-registry';
import {
  buildDefaultCanonicalFleet,
  parseSpatialServiceAlias,
  resolveSpatialStateFromUrl,
  SERVICE_TABS,
  SERVICE_TO_HASH,
  syncSpatialUrl,
  type ArScalePreset,
  type SpatialFleetEntry,
  type SpatialProjectModels,
  type SpatialServiceType,
  type SpatialSplatTelemetry,
  type SpatialTourTelemetry,
  type VrHeadsetStatus,
  type WebGLPerfSnapshot,
} from '@/lib/xr/universal-state';

export type { SpatialServiceType };

export interface UniversalSpatialDashboardProps {
  projectTitle: string;
  projectSlug: string;
  initialService?: SpatialServiceType;
  embedded?: boolean;
  fleetMode?: boolean;
  syncUrl?: boolean;
  viewportClassName?: string;
  models?: SpatialProjectModels;
}

const DEFAULT_SPLAT_URL =
  'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat';

export default function UniversalSpatialDashboard({
  projectTitle,
  projectSlug,
  initialService = 'WEBXR',
  embedded = false,
  fleetMode = false,
  syncUrl = true,
  viewportClassName,
  models = {},
}: UniversalSpatialDashboardProps) {
  const [activeService, setActiveService] = useState<SpatialServiceType>(initialService);
  const [activeProjectTitle, setActiveProjectTitle] = useState(projectTitle);
  const [activeProjectSlug, setActiveProjectSlug] = useState(projectSlug);
  const [activeModels, setActiveModels] = useState<SpatialProjectModels>(models);
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [transitioningEngine, setTransitioningEngine] = useState<SpatialServiceType | null>(null);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userSelectedRef = useRef(false);

  // Fleet Catalog & Inspector Drawer State
  const [fleet, setFleet] = useState<SpatialFleetEntry[]>(() => buildDefaultCanonicalFleet());
  const [servicesCatalog, setServicesCatalog] =
    useState<SpatialServiceItem[]>(SPATIAL_SERVICES);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'fleet' | 'settings' | 'perf'>('none');
  const [perfSnapshot, setPerfSnapshot] = useState<WebGLPerfSnapshot | null>(null);
  const [engineHeapHistory, setEngineHeapHistory] = useState<
    Record<string, EngineSessionMemoryRecord>
  >({});

  const { trackQrScan } = useShowcaseTelemetry({
    slug: activeProjectSlug,
    serviceType: activeService,
    enabled: urlHydrated,
  });

  const handlePerfSample = useCallback(
    (sample: WebGLPerfSnapshot) => {
      setPerfSnapshot(sample);
      setEngineHeapHistory((prev) => {
        const existing = prev[activeService];
        const peakGpuBytes = existing
          ? Math.max(existing.peakGpuBytes, sample.totalGpuBytes)
          : sample.totalGpuBytes;
        return {
          ...prev,
          [activeService]: {
            service: activeService,
            lastGpuBytes: sample.totalGpuBytes,
            peakGpuBytes,
            textureBytes: sample.textureBytes,
            geometryBytes: sample.geometryBytes,
            lastFps: sample.fps,
          },
        };
      });
    },
    [activeService]
  );

  // Engine-specific contextual states
  const [sunAngle, setSunAngle] = useState(45);
  const [orbitResetNonce, setOrbitResetNonce] = useState(0);

  const [arScale, setArScale] = useState<ArScalePreset>('1:50');

  const [vrStatus, setVrStatus] = useState<VrHeadsetStatus>('checking');
  const [vrCollisionSnap, setVrCollisionSnap] = useState(true);
  const [vrSessionNonce, setVrSessionNonce] = useState(0);

  const [measureTapeActive, setMeasureTapeActive] = useState(false);
  const [tourClearMeasureNonce, setTourClearMeasureNonce] = useState(0);
  const [tourTargetStation, setTourTargetStation] = useState<string | null>(null);
  const [tourTargetStationNonce, setTourTargetStationNonce] = useState(0);
  const [tourTelemetry, setTourTelemetry] = useState<SpatialTourTelemetry | null>(null);

  const [splatLodScale, setSplatLodScale] = useState(1.0);
  const [splatFlyInNonce, setSplatFlyInNonce] = useState(0);
  const [splatTelemetry, setSplatTelemetry] = useState<SpatialSplatTelemetry | null>(null);

  // Sharing & Mobile QR Modal
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [qrModal, setQrModal] = useState<{ title: string; subtitle: string; dataUrl: string } | null>(
    null
  );

  // Keep local state in sync when parent route props change
  useEffect(() => {
    setActiveProjectTitle(projectTitle);
    setActiveProjectSlug(projectSlug);
    setActiveModels(models);
  }, [projectTitle, projectSlug, models]);

  // Resolve initial URL hash + query on mount (allowing Next.js Link hash settlement) and listen to hashchange / popstate
  useEffect(() => {
    const applyFromLocation = () => {
      if (userSelectedRef.current) return;
      const resolved = resolveSpatialStateFromUrl(initialService, projectSlug);
      setActiveService(resolved.service);
      if (fleetMode && resolved.projectSlug) {
        setActiveProjectSlug(resolved.projectSlug);
      }
    };

    applyFromLocation();
    const rafId = window.requestAnimationFrame(() => {
      applyFromLocation();
    });
    const settleTimer = window.setTimeout(() => {
      applyFromLocation();
      setUrlHydrated(true);
    }, 60);

    const onHashOrPop = () => {
      const hashService = parseSpatialServiceAlias(window.location.hash);
      const sp = new URLSearchParams(window.location.search);
      const queryService = parseSpatialServiceAlias(sp.get('service'));
      const next = hashService || queryService;
      if (next) {
        setActiveService(next);
      }
      if (fleetMode) {
        const qp = sp.get('project')?.trim();
        if (qp) setActiveProjectSlug(qp);
      }
    };

    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, [initialService, projectSlug, fleetMode]);

  // Live bidirectional URL sync whenever activeService or activeProjectSlug changes
  useEffect(() => {
    if (!urlHydrated || !syncUrl) return;
    syncSpatialUrl(activeService, activeProjectSlug, fleetMode);
  }, [activeService, activeProjectSlug, urlHydrated, syncUrl, fleetMode]);

  // Hydrate live Fleet (Splat fleet + Tour Showcase fleet + Service registry) when fleet drawer available
  useEffect(() => {
    if (!fleetMode) return;
    let cancelled = false;
    fetch('/api/xr/fleet')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload) return;
        if (Array.isArray(payload.services) && payload.services.length > 0) {
          setServicesCatalog(payload.services);
        }
        if (Array.isArray(payload.fleet) && payload.fleet.length > 0) {
          setFleet(payload.fleet);
          // Match URL-requested project slug if present in fleet
          const match = payload.fleet.find(
            (item: SpatialFleetEntry) =>
              item.slug.toLowerCase() === activeProjectSlug.toLowerCase()
          );
          if (match) {
            setActiveProjectTitle(match.title);
            setActiveModels((prev) => ({ ...prev, ...match.models }));
          }
        }
      })
      .catch(() => {
        // Keep canonical default fleet on offline fallback
      });
    return () => {
      cancelled = true;
    };
  }, [fleetMode, activeProjectSlug]);

  const triggerTransitionShroud = useCallback((next: SpatialServiceType) => {
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    const reduced = prefersReducedMotion();
    setTransitioningEngine(next);
    transitionTimerRef.current = setTimeout(
      () => setTransitioningEngine(null),
      reduced ? 80 : 220
    );
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const handleSelectService = useCallback(
    (next: SpatialServiceType) => {
      userSelectedRef.current = true;
      setUrlHydrated(true);
      if (next !== activeService) {
        triggerTransitionShroud(next);
      }
      setActiveService(next);
      setPerfSnapshot(null);
      if (next !== 'TOUR') {
        setMeasureTapeActive(false);
      }
    },
    [activeService, triggerTransitionShroud]
  );

  const handleSelectFleetEntry = useCallback(
    (entry: SpatialFleetEntry) => {
      userSelectedRef.current = true;
      setUrlHydrated(true);
      triggerTransitionShroud(entry.defaultService);
      setActiveProjectTitle(entry.title);
      setActiveProjectSlug(entry.slug);
      setActiveModels((prev) => ({
        ...prev,
        ...entry.models,
      }));
      setActiveService(entry.defaultService);
      setPerfSnapshot(null);
      setActiveDrawer('none');
    },
    [triggerTransitionShroud]
  );

  const openQrForTarget = useCallback(
    async (
      title: string,
      targetPath: string,
      subtitle: string,
      qrFormat?: 'WEBAR' | 'VR'
    ) => {
      trackQrScan(qrFormat || (activeService === 'VR' ? 'VR' : 'WEBAR'));
      const targetUrl = buildPublicHttpsUrl(targetPath);
      const dataUrl = await QRCode.toDataURL(targetUrl, { width: 240, margin: 2 });
      setQrModal({ title, subtitle, dataUrl });
    },
    [activeService, trackQrScan]
  );

  const handleTriggerNativeAr = useCallback(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    const isAndroid = /Android/i.test(ua);

    if (isIOS && activeModels.usdzUrl) {
      const secureUsdz = enforceHttpsAssetUrl(activeModels.usdzUrl);
      if (secureUsdz) {
        trackQrScan('WEBAR');
        launchQuickLook(secureUsdz);
        return;
      }
    }

    if (isAndroid && activeModels.glbUrl && typeof window !== 'undefined') {
      const secureGlb = enforceHttpsAssetUrl(activeModels.glbUrl);
      if (secureGlb) {
        trackQrScan('WEBAR');
        const absGlb = buildPublicHttpsUrl(secureGlb);
        const intentUrl = `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(
          absGlb
        )}&mode=ar_only&title=${encodeURIComponent(
          activeProjectTitle
        )}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;end;`;
        window.location.assign(intentUrl);
        return;
      }
    }

    // Desktop or model without native USDZ file -> show instant QR code modal for phone handoff
    void openQrForTarget(
      `Mobile AR · ${activeProjectTitle}`,
      `/xr-world/dashboard?project=${encodeURIComponent(activeProjectSlug)}&service=AR#webar`,
      `Scan on iOS QuickLook or Android SceneViewer (${arScale})`,
      'WEBAR'
    );
  }, [
    activeModels.usdzUrl,
    activeModels.glbUrl,
    activeProjectTitle,
    activeProjectSlug,
    arScale,
    openQrForTarget,
    trackQrScan,
  ]);

  const handleCopyEmbed = useCallback(
    (customRoute?: string) => {
      const canonicalByService: Record<string, string> = {
        'virtual-tour': `/virtual-tour/${encodeURIComponent(activeProjectSlug)}`,
        'virtual-reality': `/xr-world/virtual-reality/${encodeURIComponent(activeProjectSlug)}`,
        webxr: `/xr-world/webxr/${encodeURIComponent(activeProjectSlug)}`,
        vizsplat: `/xr-world/vizsplat/${encodeURIComponent(activeProjectSlug)}`,
        webar: `/xr-world/webar/${encodeURIComponent(activeProjectSlug)}`,
      };
      const src = buildPublicHttpsUrl(
        customRoute || canonicalByService[activeService] || `/virtual-tour/${encodeURIComponent(activeProjectSlug)}`
      );
      navigator.clipboard.writeText(src);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
    },
    [activeProjectSlug, activeService]
  );

  const activeTabMeta = useMemo(
    () => SERVICE_TABS.find((t) => t.id === activeService) || SERVICE_TABS[0],
    [activeService]
  );

  return (
    <div
      className={`relative w-full bg-[#07090e] text-white overflow-hidden select-none flex flex-col font-sans ${
        viewportClassName ||
        (embedded ? 'h-[680px] rounded-2xl border border-white/10 shadow-2xl' : 'h-screen')
      }`}
      data-active-engine={activeService}
    >
      {/* 1. TOP HEADER & ENGINE CONTEXT */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto min-w-0">
          <div className="px-3 py-1 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 font-mono text-[11px] tracking-wider uppercase whitespace-nowrap shrink-0">
            {activeService} ENGINE
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-white truncate">{activeProjectTitle}</div>
            <div className="text-[11px] font-mono text-neutral-400 hidden sm:block truncate">
              {activeTabMeta.description}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          {fleetMode && (
            <button
              type="button"
              onClick={() =>
                setActiveDrawer((prev) => (prev === 'fleet' ? 'none' : 'fleet'))
              }
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border font-mono text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                activeDrawer === 'fleet'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-black/65 border-white/15 text-neutral-200 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-300" />
              <span>Fleet &amp; Specs ({fleet.length})</span>
            </button>
          )}

          {embedded && (
            <Link
              href={`/xr-world/dashboard?project=${encodeURIComponent(
                activeProjectSlug
              )}&service=${activeService}#${SERVICE_TO_HASH[activeService]}`}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border bg-black/65 border-white/15 text-neutral-300 hover:text-white flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
              title="Open Full-Screen Universal Hub"
            >
              <Maximize2 className="w-4 h-4" />
            </Link>
          )}

          <button
            type="button"
            data-testid="header-perf-monitor-btn"
            onClick={() =>
              setActiveDrawer((prev) => (prev === 'perf' ? 'none' : 'perf'))
            }
            aria-label="WebGL Memory Monitor"
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border font-mono text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeDrawer === 'perf'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-black/65 border-white/15 text-neutral-200 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="hidden sm:inline tabular-nums">
              {perfSnapshot ? `${formatBytesCompact(perfSnapshot.totalGpuBytes)}` : 'VRAM'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveDrawer((prev) => (prev === 'settings' ? 'none' : 'settings'))
            }
            aria-label="Engine Inspector"
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeDrawer === 'settings'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-black/65 border-white/15 text-neutral-300 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. DYNAMIC 3D ENGINE VIEWPORT BOUNDARY (STRICT UNMOUNT + WEBGL DISPOSAL ON SWITCH) */}
      <main className="relative flex-1 min-h-0 w-full h-full overflow-hidden">
        {urlHydrated && activeService === 'WEBXR' && (
          <WebXROrbitEngineViewport
            key={`engine-webxr-${activeProjectSlug}`}
            glbUrl={activeModels.glbUrl}
            sunAngle={sunAngle}
            resetNonce={orbitResetNonce}
            onPerfSample={handlePerfSample}
          />
        )}

        {urlHydrated && activeService === 'AR' && (
          <WebARTabletopEngineViewport
            key={`engine-ar-${activeProjectSlug}`}
            glbUrl={activeModels.glbUrl}
            usdzUrl={activeModels.usdzUrl}
            scalePreset={arScale}
            onPerfSample={handlePerfSample}
          />
        )}

        {urlHydrated && activeService === 'VR' && (
          <WebXRImmersiveVREngineViewport
            key={`engine-vr-${activeProjectSlug}`}
            glbUrl={activeModels.glbUrl}
            colliderMeshUrl={activeModels.colliderMeshUrl}
            collisionSnap={vrCollisionSnap}
            triggerSessionNonce={vrSessionNonce}
            onStatusChange={setVrStatus}
            onPerfSample={handlePerfSample}
          />
        )}

        {urlHydrated && activeService === 'TOUR' && (
          <MatterportTourEngineViewport
            key={`engine-tour-${activeModels.panoramaTourSlug || activeProjectSlug}`}
            tourSlug={activeModels.panoramaTourSlug || 'obsidian-pavilion-tour'}
            measureTape={measureTapeActive}
            clearMeasureNonce={tourClearMeasureNonce}
            requestedStationId={tourTargetStation}
            requestedStationNonce={tourTargetStationNonce}
            onTelemetryChange={setTourTelemetry}
            onPerfSample={handlePerfSample}
          />
        )}

        {urlHydrated && activeService === 'SPLAT' && (
          <SparkJSSplatEngineViewport
            key={`engine-splat-${activeModels.splatUrl || activeProjectSlug}`}
            splatUrl={activeModels.splatUrl || DEFAULT_SPLAT_URL}
            colliderMeshUrl={activeModels.colliderMeshUrl}
            lodScale={splatLodScale}
            flyInNonce={splatFlyInNonce}
            title={activeProjectTitle}
            onTelemetryChange={setSplatTelemetry}
            onPerfSample={handlePerfSample}
          />
        )}

        {/* REAL-TIME FPS & FRAME-TIME TRACKING OVERLAY */}
        {urlHydrated && (
          <WebGLPerfOverlay
            activeService={activeService}
            perf={perfSnapshot}
            onOpenMemoryMonitor={() => setActiveDrawer('perf')}
          />
        )}

        {/* FROSTED-GLASS ENGINE TRANSITION SHROUD */}
        <AnimatePresence>
          {(!urlHydrated || transitioningEngine !== null) && (
            <motion.div
              key="engine-transition-shroud"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#07090e]/75 backdrop-blur-md pointer-events-none"
              aria-live="polite"
            >
              <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
              <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-200">
                Initializing {transitioningEngine || activeService} Engine · Disposing Prior Context
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 3. ADAPTIVE CONTEXTUAL BOTTOM DOCK */}
      <AdaptiveDockControls
        activeService={activeService}
        onSelectService={handleSelectService}
        sunAngle={sunAngle}
        onChangeSunAngle={setSunAngle}
        onResetOrbit={() => setOrbitResetNonce((n) => n + 1)}
        arScale={arScale}
        onChangeArScale={setArScale}
        onTriggerNativeAr={handleTriggerNativeAr}
        onOpenMobileQr={() =>
          void openQrForTarget(
            `Mobile AR · ${activeProjectTitle}`,
            `/xr-world/dashboard?project=${encodeURIComponent(activeProjectSlug)}&service=AR#webar`,
            `Scale ${arScale} · iOS QuickLook & Android SceneViewer`
          )
        }
        vrStatus={vrStatus}
        vrCollisionSnap={vrCollisionSnap}
        onToggleVrCollisionSnap={() => setVrCollisionSnap((v) => !v)}
        onTriggerVrSession={() => setVrSessionNonce((n) => n + 1)}
        measureTapeActive={measureTapeActive}
        onToggleMeasureTape={() => setMeasureTapeActive((v) => !v)}
        onClearMeasureTape={() => setTourClearMeasureNonce((n) => n + 1)}
        tourTelemetry={tourTelemetry}
        onSelectTourStation={(stationId) => {
          setTourTargetStation(stationId);
          setTourTargetStationNonce((n) => n + 1);
        }}
        splatLodScale={splatLodScale}
        onChangeSplatLodScale={setSplatLodScale}
        onTriggerSplatFlyIn={() => setSplatFlyInNonce((n) => n + 1)}
        splatTelemetry={splatTelemetry}
      />

      {/* 4A. ENGINE INSPECTOR DRAWER */}
      {activeDrawer === 'settings' && (
        <aside className="absolute top-16 right-4 sm:right-6 w-80 p-5 rounded-2xl bg-neutral-950/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-40 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h4 className="text-xs font-mono tracking-widest text-cyan-300 uppercase">
              Engine Telemetry &amp; Share
            </h4>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="text-neutral-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between text-neutral-400">
              <span>Active Engine:</span>
              <span className="text-white font-mono">{activeService}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>Project Slug:</span>
              <span className="text-cyan-300 font-mono truncate max-w-[160px]">
                {activeProjectSlug}
              </span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>WebGL Lifecycle:</span>
              <span className="text-emerald-400 font-mono">Unmount &amp; Dispose</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>Hash Anchor:</span>
              <span className="text-white font-mono">#{SERVICE_TO_HASH[activeService]}</span>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => handleCopyEmbed()}
                className="w-full py-2 px-3 rounded-lg bg-white/5 border border-white/15 hover:border-cyan-400 text-neutral-100 text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedEmbed ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Code2 className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>{copiedEmbed ? 'Copied Iframe Embed' : 'Copy Iframe Embed'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void openQrForTarget(
                    `${activeProjectTitle} (${activeService})`,
                    `/xr-world/dashboard?project=${encodeURIComponent(
                      activeProjectSlug
                    )}&service=${activeService}#${SERVICE_TO_HASH[activeService]}`,
                    `Direct ${activeService} Mobile Launch`
                  )
                }
                className="w-full py-2 px-3 rounded-lg bg-white/5 border border-white/15 hover:border-cyan-400 text-neutral-100 text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                <span>Generate Share QR</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 4B. WEBGL MEMORY & PERFORMANCE MONITOR DRAWER */}
      {activeDrawer === 'perf' && (
        <WebGLMemoryMonitorDrawer
          activeService={activeService}
          perf={perfSnapshot}
          engineHistory={engineHeapHistory}
          onClose={() => setActiveDrawer('none')}
        />
      )}

      {/* 4C. PRESERVED FLEET & SERVICE SPECS DRAWER */}
      {activeDrawer === 'fleet' && (
        <aside className="absolute top-16 right-4 sm:right-6 bottom-28 w-[92vw] max-w-md rounded-2xl bg-neutral-950/95 backdrop-blur-2xl border border-white/15 shadow-2xl z-40 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div>
              <h4 className="text-xs font-mono tracking-widest text-cyan-300 uppercase">
                Spatial Fleet &amp; Pipelines
              </h4>
              <p className="text-[11px] text-neutral-400">
                Switch active Splat / Tour twins or inspect service specs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="text-neutral-400 hover:text-white p-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Active Fleet Commissions */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                Live Twin Fleet ({fleet.length})
              </div>
              {fleet.map((entry) => {
                const isActive = entry.slug === activeProjectSlug;
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'bg-cyan-500/10 border-cyan-400/60'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative w-16 h-12 rounded-lg overflow-hidden border border-white/10 shrink-0">
                        <Image
                          src={entry.thumbnailUrl}
                          alt={entry.title}
                          fill
                          sizes="64px"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {entry.title}
                          </span>
                          <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                            {entry.defaultService}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-400 truncate">{entry.subtitle}</p>
                        <p className="text-[10px] font-mono text-emerald-300 truncate">
                          {entry.metrics}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectFleetEntry(entry)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-neutral-950 font-mono text-[11px] font-bold cursor-pointer"
                      >
                        Load Into Viewport
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openQrForTarget(
                            entry.title,
                            `/xr-world?project=${encodeURIComponent(entry.slug)}&service=${
                              entry.defaultService
                            }#${SERVICE_TO_HASH[entry.defaultService]}`,
                            entry.categoryLabel
                          )
                        }
                        className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 cursor-pointer"
                        title="Mobile QR"
                      >
                        <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Canonical Services Specs & Standalone Demos */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                Service Pipelines &amp; Hardware Specs ({servicesCatalog.length})
              </div>
              {servicesCatalog.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{svc.name}</span>
                    <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                      {svc.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">{svc.tagline}</p>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-300">
                    <Cpu className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="truncate">{svc.hardwareSupport.join(' · ')}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href={svc.demoRoute}
                      className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-cyan-200 inline-flex items-center gap-1"
                    >
                      <span>Standalone Route</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopyEmbed(svc.demoRoute)}
                      className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-neutral-200 cursor-pointer"
                    >
                      Embed
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* 5. MOBILE AR / SHARE QR MODAL */}
      {qrModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-[#131314] border border-white/15 p-5 space-y-3 text-center">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-cyan-300 uppercase truncate">
                {qrModal.title}
              </span>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrModal.dataUrl}
              alt={qrModal.title}
              className="mx-auto rounded-xl border border-white/10"
            />
            <p className="text-[11px] font-mono text-neutral-300">{qrModal.subtitle}</p>
          </div>
        </div>
      )}
    </div>
  );
}
