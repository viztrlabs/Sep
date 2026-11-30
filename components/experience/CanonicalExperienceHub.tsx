'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Headset,
  Info,
  Layers,
  Maximize2,
  Minimize2,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import SpatialViewportCanvas from '@/components/experience/SpatialViewportCanvas';
import {
  CANONICAL_EXPERIENCES,
  getServiceViewer,
  normalizeXRServiceSlug,
  type XRServiceSlug,
} from '@/lib/xr/service-viewers';
import {
  detectCapabilities,
  launchQuickLook,
  requestARSession,
  requestVRSession,
  type DeviceCapabilities,
} from '@/lib/xr/capabilities';

interface CanonicalHubProps {
  experience: {
    id: string;
    slug: string;
    title: string;
    description?: string;
    status: string;
    published_at?: string;
    service_slug?: string;
    metadata?: Record<string, any>;
  };
  config: Record<string, any>;
  source?: string;
}

const SERVICE_ICON_MAP: Record<XRServiceSlug, React.ElementType> = {
  webxr: Box,
  webar: Camera,
  'virtual-reality': Headset,
  'virtual-tour': Compass,
  vizsplat: Sparkles,
};

export default function CanonicalExperienceHub({ experience, config }: CanonicalHubProps) {
  const serviceSlug = normalizeXRServiceSlug(
    experience.service_slug || experience.metadata?.serviceSlug || config?.serviceSlug
  );
  const serviceDescriptor = getServiceViewer(serviceSlug);
  const ServiceIcon = SERVICE_ICON_MAP[serviceSlug] || Box;

  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  const [lighting, setLighting] = useState<'golden-hour' | 'studio' | 'dusk'>(
    config?.lightingPreset === 'studio' || config?.lightingPreset === 'dusk'
      ? config.lightingPreset
      : 'golden-hour'
  );
  const [renderStyle, setRenderStyle] = useState<'pbr' | 'clay' | 'wireframe'>('pbr');
  const [autoRotate, setAutoRotate] = useState<boolean>(config?.autoRotate ?? true);
  const [activeRoomIndex, setActiveRoomIndex] = useState(0);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [xrNotice, setXrNotice] = useState<string | null>(null);

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const shareUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/experience/${experience.slug}`;
    }
    return `https://viztr.com/experience/${experience.slug}`;
  }, [experience.slug]);

  const rooms: Array<{ id: string; name: string; panorama: string; caption?: string }> =
    Array.isArray(config?.tour?.rooms) && config.tour.rooms.length > 0
      ? config.tour.rooms
      : [
          {
            id: 'primary',
            name: experience.title,
            panorama: experience.metadata?.heroImage || '/images/viztr/service-virtual-tour.jpg',
          },
        ];
  const currentRoom = rooms[activeRoomIndex] || rooms[0];

  const sphrTags: Array<{ id: string; label: string; note: string }> =
    Array.isArray(config?.sphr?.space?.space_data?.tags)
      ? config.sphr.space.space_data.tags.map((t: any) => ({
          id: t.id,
          label: t.title,
          note: t.text,
        }))
      : [];

  const hotspots: Array<{ id: string; label: string; note: string }> = [
    ...(Array.isArray(config?.hotspots) ? config.hotspots : []),
    ...sphrTags,
  ];

  useEffect(() => {
    detectCapabilities().then(setCaps).catch(() => setCaps(null));
  }, []);

  useEffect(() => {
    if (!showQrModal || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, shareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#101316', light: '#FFFFFF' },
    }).catch(() => {});
  }, [showQrModal, shareUrl]);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setXrNotice('Copy the URL directly from your browser address bar.');
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${experience.slug}-qr.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const toggleFullscreen = async () => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen(false);
    }
  };

  const handleLaunchImmersive = async () => {
    setXrNotice(null);
    if (serviceSlug === 'webar') {
      if (caps?.quickLook && config?.usdzUrl) {
        launchQuickLook(config.usdzUrl);
        return;
      }
      if (caps?.ar) {
        try {
          await requestARSession();
          return;
        } catch {
          setXrNotice('AR session could not start. Scan the QR code on a supported iOS or Android device.');
          setShowQrModal(true);
          return;
        }
      }
      setXrNotice('No native AR sensor detected on this device. Open the QR code on mobile for AR placement.');
      setShowQrModal(true);
      return;
    }

    if (serviceSlug === 'virtual-reality') {
      if (caps?.vr) {
        try {
          await requestVRSession();
          return;
        } catch {
          setXrNotice('VR headset session unavailable. Open this URL directly in Quest or Vision Pro browser.');
          setShowQrModal(true);
          return;
        }
      }
      setXrNotice('No WebXR headset detected here. Interactive 3D fallback is active — scan QR to launch in VR.');
      setShowQrModal(true);
    }
  };

  const projectName = experience.metadata?.projectName || experience.title;
  const location = experience.metadata?.location || 'Architectural Visualization';
  const specs = experience.metadata?.specs || {
    engine: serviceDescriptor?.engineLabel || 'VizTR Spatial Runtime',
    targetDevices: 'Desktop, Mobile, Quest, Vision Pro',
    assetFormat: serviceDescriptor?.supportedFormats.join(' / ') || 'WebGL2',
    resolutionOrBudget: 'Real-Time Interactive',
  };

  return (
    <div ref={rootRef} className="relative w-full h-screen overflow-hidden bg-[#101316] text-[#F4F6F8]">
      {/* Full-viewport interactive spatial canvas */}
      <SpatialViewportCanvas
        serviceSlug={serviceSlug}
        heroImage={experience.metadata?.heroImage || '/images/viztr/service-webxr.jpg'}
        lightingPreset={lighting}
        exposure={typeof config?.exposure === 'number' ? config.exposure : 1.05}
        autoRotate={autoRotate}
        renderStyle={renderStyle}
        showGrid={serviceSlug === 'webar' || serviceSlug === 'webxr'}
        panoramaUrl={currentRoom?.panorama}
        panoramaLabel={currentRoom?.name}
        className="w-full h-full"
      />

      {/* Top Floating Branded HUD */}
      <header className="fixed top-0 inset-x-0 z-20 pointer-events-none p-4 sm:p-5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 min-w-0">
            <Link
              href="/xr-world"
              aria-label="Back to XR World"
              className="p-1.5 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8] truncate">
                <ServiceIcon className="w-3.5 h-3.5 shrink-0" />
                <span>VizTR {serviceDescriptor?.name || 'XR World'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-neutral-300 truncate">{location}</span>
              </div>
              <h1 className="text-sm sm:text-base font-display font-semibold text-white truncate">
                {projectName}
              </h1>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {(serviceSlug === 'webar' || serviceSlug === 'virtual-reality') && (
              <button
                type="button"
                onClick={handleLaunchImmersive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold bg-[#63D7E8] text-[#0B0E11] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {serviceSlug === 'webar' ? <Camera className="w-3.5 h-3.5" /> : <Headset className="w-3.5 h-3.5" />}
                <span>{serviceSlug === 'webar' ? 'View in AR' : 'Enter VR'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-mono bg-black/55 backdrop-blur-md border border-white/10 text-white hover:border-[#63D7E8]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#63D7E8]" />
              <span className="hidden sm:inline">Share &amp; QR</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              aria-label="Experience details"
              className={`p-2.5 rounded-xl bg-black/55 backdrop-blur-md border transition-colors cursor-pointer ${
                showDetails ? 'border-[#63D7E8] text-[#63D7E8]' : 'border-white/10 text-white hover:border-white/30'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
              className="p-2.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 text-white hover:border-white/30 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Capability / Fallback Notice Banner */}
      {xrNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 max-w-lg w-[calc(100%-2rem)] px-4 py-3 rounded-xl bg-black/80 backdrop-blur-md border border-[#63D7E8]/40 text-xs font-mono text-neutral-100 flex items-center justify-between gap-3">
          <span>{xrNotice}</span>
          <button
            type="button"
            onClick={() => setXrNotice(null)}
            aria-label="Dismiss notice"
            className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Floating Control Dock */}
      <div className="fixed bottom-4 inset-x-0 z-20 pointer-events-none px-4">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Canonical 5-Service Experience Switcher */}
          <nav
            aria-label="XR World experiences"
            className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 overflow-x-auto max-w-full"
          >
            {CANONICAL_EXPERIENCES.map((item) => {
              const Icon = SERVICE_ICON_MAP[item.serviceSlug];
              const isActive = item.slug === experience.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/experience/${item.slug}`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#63D7E8] text-[#0B0E11] font-semibold'
                      : 'text-neutral-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{getServiceViewer(item.serviceSlug)?.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          {/* Interactive Viewport Controls */}
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10">
            {serviceSlug === 'virtual-tour' ? (
              <div className="flex items-center gap-1">
                {rooms.map((room, idx) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setActiveRoomIndex(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      idx === activeRoomIndex
                        ? 'bg-white/20 text-white font-semibold'
                        : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    {room.name}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLighting((prev) =>
                      prev === 'golden-hour' ? 'studio' : prev === 'studio' ? 'dusk' : 'golden-hour'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono text-neutral-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sun className="w-3.5 h-3.5 text-[#63D7E8]" />
                  <span>{lighting === 'golden-hour' ? 'Golden Hour' : lighting === 'studio' ? 'Studio' : 'Dusk'}</span>
                </button>

                {serviceSlug !== 'vizsplat' && (
                  <button
                    type="button"
                    onClick={() =>
                      setRenderStyle((prev) => (prev === 'pbr' ? 'clay' : prev === 'clay' ? 'wireframe' : 'pbr'))
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono text-neutral-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#63D7E8]" />
                    <span>{renderStyle.toUpperCase()}</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                autoRotate ? 'text-[#63D7E8] bg-[#63D7E8]/15' : 'text-neutral-300 hover:bg-white/10'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{autoRotate ? 'Orbit On' : 'Orbit Off'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clean Slide-Over Details & Hotspots Drawer */}
      {showDetails && (
        <aside className="fixed top-20 right-4 bottom-20 z-30 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#161A1E]/95 backdrop-blur-xl border border-white/10 p-5 overflow-y-auto flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#63D7E8]">{serviceDescriptor?.name} Specification</p>
                <h2 className="text-lg font-display font-semibold text-white mt-1">{experience.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                aria-label="Close details"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {experience.description && (
              <p className="text-sm text-neutral-300 leading-relaxed">{experience.description}</p>
            )}

            <div className="border-t border-white/10 pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400 font-mono">Runtime</span>
                <span className="text-white font-mono text-right">{specs.engine}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400 font-mono">Asset Format</span>
                <span className="text-white font-mono text-right">{specs.assetFormat}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400 font-mono">Target Devices</span>
                <span className="text-white font-mono text-right">{specs.targetDevices}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400 font-mono">Budget</span>
                <span className="text-white font-mono tabular-nums text-right">{specs.resolutionOrBudget}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-neutral-400 font-mono">Device Detection</span>
                <span className="text-white font-mono text-right">
                  {caps ? (caps.vr ? 'WebXR VR Ready' : caps.ar || caps.quickLook ? 'Mobile AR Ready' : 'WebGL Desktop') : 'Detecting…'}
                </span>
              </div>
            </div>

            {hotspots.length > 0 && (
              <div className="border-t border-white/10 pt-4 space-y-2.5">
                <h3 className="text-xs font-mono text-neutral-400">Spatial Annotations</h3>
                {hotspots.map((hs) => (
                  <div key={hs.id} className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                    <div className="text-xs font-semibold text-white">{hs.label}</div>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">{hs.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/10 pt-4 flex items-center justify-between gap-2">
            <Link
              href="/creator/publish"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[#63D7E8] hover:underline"
            >
              Configure in Publisher <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/request-quote"
              className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-white text-[#101316] hover:opacity-90"
            >
              Commission Similar
            </Link>
          </div>
        </aside>
      )}

      {/* Local QR Code & Share Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#161A1E] border border-white/10 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#63D7E8]">Canonical Public Hub</p>
                <h2 className="text-lg font-display font-semibold text-white mt-0.5">
                  Share &amp; Device Handoff
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Close share dialog"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 p-5 rounded-xl bg-white text-[#101316]">
              <canvas ref={qrCanvasRef} className="w-[220px] h-[220px]" />
              <p className="text-[11px] font-mono text-neutral-600 text-center">
                Scan with phone or VR headset to open directly in {serviceDescriptor?.name}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-mono text-neutral-400">Shareable Experience URL</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-xs font-mono text-neutral-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-semibold bg-[#63D7E8] text-[#0B0E11] cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono border border-white/15 text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download QR PNG
              </button>
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  type="button"
                  onClick={() => navigator.share({ title: experience.title, url: shareUrl }).catch(() => {})}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono border border-white/15 text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Native Share
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
