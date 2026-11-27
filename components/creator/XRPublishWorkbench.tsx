'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  Headset,
  Layers,
  Plus,
  QrCode,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import SpatialViewportCanvas from '@/components/experience/SpatialViewportCanvas';
import {
  CANONICAL_EXPERIENCES,
  XR_WORLD_PIPELINES,
  type XRServiceSlug,
} from '@/lib/xr/service-viewers';

const PIPELINE_ICONS: Record<XRServiceSlug, React.ElementType> = {
  webxr: Box,
  webar: Camera,
  'virtual-reality': Headset,
  'virtual-tour': Compass,
  vizsplat: Sparkles,
};

const CANONICAL_SLUG_BY_SERVICE: Record<XRServiceSlug, string> = {
  webxr: 'nordic-pavilion-webxr',
  webar: 'monolith-facade-webar',
  'virtual-reality': 'zenith-penthouse-vr',
  'virtual-tour': 'atrium-360-virtual-tour',
  vizsplat: 'heritage-courtyard-vizsplat',
};

interface TourNode {
  id: string;
  name: string;
  panorama: string;
}

export default function XRPublishWorkbench({ initialService }: { initialService?: XRServiceSlug }) {
  const [activeService, setActiveService] = useState<XRServiceSlug>(initialService || 'webxr');
  const [title, setTitle] = useState('Nordic Cliffside Pavilion');
  const [slug, setSlug] = useState('nordic-pavilion-webxr');
  const [projectId, setProjectId] = useState('VIZTR-882');
  const [description, setDescription] = useState(
    'Interactive architectural walkthrough configured for web, mobile, and spatial headset delivery.'
  );

  // Per-service configuration state
  const [lightingPreset, setLightingPreset] = useState<'golden-hour' | 'studio' | 'dusk'>('golden-hour');
  const [exposure, setExposure] = useState(1.05);
  const [autoRotate, setAutoRotate] = useState(true);
  const [renderStyle, setRenderStyle] = useState<'pbr' | 'clay' | 'wireframe'>('pbr');
  const [assetUrl, setAssetUrl] = useState('');

  // WebAR specific
  const [arScale, setArScale] = useState<'1:1' | '1:20' | '1:50'>('1:20');
  const [usdzUrl, setUsdzUrl] = useState('');
  const [planeLock, setPlaneLock] = useState<'floor' | 'tabletop' | 'both'>('both');

  // VR specific
  const [comfortVignette, setComfortVignette] = useState(true);
  const [snapTurn, setSnapTurn] = useState<30 | 45 | 60>(45);
  const [refreshRate, setRefreshRate] = useState<72 | 90>(90);

  // Virtual Tour specific
  const [tourNodes, setTourNodes] = useState<TourNode[]>([
    { id: 'node-1', name: 'Grand Limestone Atrium', panorama: '/images/viztr/service-virtual-tour.jpg' },
    { id: 'node-2', name: 'Signature Living Salon', panorama: '/images/viztr/service-still-renders.jpg' },
    { id: 'node-3', name: 'Twilight Roof Pavilion', panorama: '/images/viztr/portfolio-villa.jpg' },
  ]);
  const [activeTourNodeIndex, setActiveTourNodeIndex] = useState(0);

  // VizSplat specific
  const [shDegree, setShDegree] = useState<0 | 1 | 2 | 3>(2);
  const [splatBudget, setSplatBudget] = useState(1200000);
  const [splatAntialias, setSplatAntialias] = useState(true);

  // Publishing state
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    shareUrl: string;
    publicHref: string;
    persisted: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  const descriptor = useMemo(
    () => XR_WORLD_PIPELINES.find((p) => p.slug === activeService) || XR_WORLD_PIPELINES[0],
    [activeService]
  );

  const selectPipeline = (next: XRServiceSlug) => {
    setActiveService(next);
    const sample = CANONICAL_EXPERIENCES.find((e) => e.serviceSlug === next);
    if (sample) {
      setTitle(sample.projectName);
      setSlug(sample.slug);
      setDescription(sample.description);
    }
    setPublishResult(null);
  };

  const buildServiceConfig = (): Record<string, any> => {
    const base: Record<string, any> = {
      serviceSlug: activeService,
      lightingPreset,
      exposure,
      autoRotate,
      ...(assetUrl.trim() ? { assetUrl: assetUrl.trim() } : {}),
    };
    if (activeService === 'webxr') {
      return { ...base, renderStyle, navigationMode: 'orbit-and-teleport', enableHotspots: true };
    }
    if (activeService === 'webar') {
      return {
        ...base,
        defaultScale: arScale,
        placementMode: planeLock,
        ...(usdzUrl.trim() ? { usdzUrl: usdzUrl.trim() } : {}),
      };
    }
    if (activeService === 'virtual-reality') {
      return {
        ...base,
        comfortVignette,
        snapTurnDegrees: snapTurn,
        targetRefreshRate: refreshRate,
        locomotion: 'teleport-arc',
      };
    }
    if (activeService === 'virtual-tour') {
      return {
        ...base,
        tour: {
          mode: 'marzipano',
          rooms: tourNodes.map((n) => ({ id: n.id, name: n.name, panorama: n.panorama })),
        },
      };
    }
    return {
      ...base,
      sphericalHarmonicsDegree: shDegree,
      splatBudget,
      antialiased: splatAntialias,
    };
  };

  useEffect(() => {
    if (!publishResult || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, publishResult.shareUrl, {
      width: 176,
      margin: 2,
      color: { dark: '#101316', light: '#FFFFFF' },
    }).catch(() => {});
  }, [publishResult]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    const cleanSlug =
      slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || CANONICAL_SLUG_BY_SERVICE[activeService];

    const config = buildServiceConfig();
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://viztr.com';

    try {
      const res = await fetch('/api/experiences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId.trim() || 'VIZTR-882',
          service_slug: activeService,
          title: title.trim() || descriptor.name,
          slug: cleanSlug,
          description: description.trim(),
          status: 'published',
          metadata: {
            serviceSlug: activeService,
            projectName: title.trim(),
          },
          config,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const publishedSlug = json?.experience?.slug || cleanSlug;
        setPublishResult({
          shareUrl: `${origin}/experience/${publishedSlug}`,
          publicHref: `/experience/${publishedSlug}`,
          persisted: true,
          message: `Published live to Supabase and ready at /experience/${publishedSlug}.`,
        });
      } else {
        const canonicalSlug = CANONICAL_SLUG_BY_SERVICE[activeService];
        setPublishResult({
          shareUrl: `${origin}/experience/${canonicalSlug}`,
          publicHref: `/experience/${canonicalSlug}`,
          persisted: false,
          message:
            res.status === 401
              ? 'Preview link generated using canonical showcase hub. Sign in with Supabase configured to persist custom slugs.'
              : 'Preview link ready on canonical hub. Configure Supabase project membership to save custom records.',
        });
      }
    } catch {
      const canonicalSlug = CANONICAL_SLUG_BY_SERVICE[activeService];
      setPublishResult({
        shareUrl: `${origin}/experience/${canonicalSlug}`,
        publicHref: `/experience/${canonicalSlug}`,
        persisted: false,
        message: 'Generated local canonical preview link and QR code.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleCopy = async () => {
    if (!publishResult) return;
    try {
      await navigator.clipboard.writeText(publishResult.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !publishResult) return;
    const link = document.createElement('a');
    link.download = `${slug || activeService}-qr.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const currentHero =
    CANONICAL_EXPERIENCES.find((e) => e.serviceSlug === activeService)?.heroImage ||
    '/images/viztr/service-webxr.jpg';

  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-black/10 dark:border-white/10 bg-white/85 dark:bg-[#161A1E]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/creator"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-500 hover:text-[#14171A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Creator Hub
            </Link>
            <span className="text-neutral-400">/</span>
            <span className="text-sm font-display font-semibold truncate">XR World Publishing Pipeline</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/experience/${CANONICAL_SLUG_BY_SERVICE[activeService]}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors whitespace-nowrap"
            >
              Live Public Hub <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* 5-Service Segmented Pipeline Selector */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
              Create · Configure · Preview · Publish
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">
              {descriptor.name} Publishing Workbench
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 max-w-2xl">
              {descriptor.headline}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Select XR World service pipeline"
            className="flex items-center gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 overflow-x-auto max-w-full"
          >
            {XR_WORLD_PIPELINES.map((pipe) => {
              const Icon = PIPELINE_ICONS[pipe.slug];
              const isSelected = pipe.slug === activeService;
              return (
                <button
                  key={pipe.slug}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectPipeline(pipe.slug)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] font-semibold'
                      : 'text-neutral-600 dark:text-neutral-300 hover:text-[#14171A] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pipe.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2-Column Split: Configuration Left + Live Preview & Publish Output Right */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Configuration Form */}
          <form
            onSubmit={handlePublish}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-6 space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
                <h2 className="text-sm font-mono font-semibold">1. Experience Identity</h2>
                <span className="text-xs font-mono text-neutral-500">
                  {descriptor.supportedFormats.join(' · ')}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-neutral-500 mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-sm focus:border-[#0B7A8C] dark:focus:border-[#63D7E8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-neutral-500 mb-1">Project Code</label>
                  <input
                    type="text"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-sm font-mono focus:border-[#0B7A8C] dark:focus:border-[#63D7E8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-neutral-500 mb-1">Public Slug</label>
                <div className="flex items-center rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 overflow-hidden">
                  <span className="px-3 py-2 text-xs font-mono text-neutral-500 border-r border-black/10 dark:border-white/10 shrink-0">
                    /experience/
                  </span>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="flex-1 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-neutral-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-sm focus:border-[#0B7A8C] dark:focus:border-[#63D7E8] focus:outline-none"
                />
              </div>
            </div>

            {/* Service-Specific Pipeline Settings */}
            <div className="space-y-4 pt-2 border-t border-black/10 dark:border-white/10">
              <h2 className="text-sm font-mono font-semibold">2. {descriptor.name} Runtime Controls</h2>

              {activeService !== 'virtual-tour' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-neutral-500 mb-1">Lighting Preset</label>
                    <select
                      value={lightingPreset}
                      onChange={(e) => setLightingPreset(e.target.value as any)}
                      className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm focus:outline-none"
                    >
                      <option value="golden-hour">Golden Hour</option>
                      <option value="studio">Studio Neutral</option>
                      <option value="dusk">Architectural Dusk</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-neutral-500 mb-1">
                      Exposure ({exposure.toFixed(2)})
                    </label>
                    <input
                      type="range"
                      min={0.6}
                      max={1.6}
                      step={0.05}
                      value={exposure}
                      onChange={(e) => setExposure(Number(e.target.value))}
                      className="w-full mt-2 accent-[#0B7A8C] dark:accent-[#63D7E8]"
                    />
                  </div>
                </div>
              )}

              {activeService === 'webxr' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-mono text-neutral-500 mb-1">Shading Mode</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['pbr', 'clay', 'wireframe'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setRenderStyle(mode)}
                          className={`py-2 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
                            renderStyle === mode
                              ? 'border-[#0B7A8C] dark:border-[#63D7E8] bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/15 font-semibold'
                              : 'border-black/10 dark:border-white/10'
                          }`}
                        >
                          {mode.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-neutral-500 mb-1">
                      GLB / GLTF Asset URL (optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://... or /assets/model.glb"
                      value={assetUrl}
                      onChange={(e) => setAssetUrl(e.target.value)}
                      className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-xs font-mono focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {activeService === 'webar' && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">Placement Scale</label>
                      <select
                        value={arScale}
                        onChange={(e) => setArScale(e.target.value as any)}
                        className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm"
                      >
                        <option value="1:1">1:1 Life Size</option>
                        <option value="1:20">1:20 Tabletop Model</option>
                        <option value="1:50">1:50 Site Massing</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">Plane Tracking</label>
                      <select
                        value={planeLock}
                        onChange={(e) => setPlaneLock(e.target.value as any)}
                        className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm"
                      >
                        <option value="both">Floor &amp; Tabletop</option>
                        <option value="floor">Floor Only</option>
                        <option value="tabletop">Tabletop Only</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-neutral-500 mb-1">
                      iOS Quick Look USDZ URL (optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://.../pavilion.usdz"
                      value={usdzUrl}
                      onChange={(e) => setUsdzUrl(e.target.value)}
                      className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-xs font-mono focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {activeService === 'virtual-reality' && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">Snap-Turn Angle</label>
                      <select
                        value={snapTurn}
                        onChange={(e) => setSnapTurn(Number(e.target.value) as 30 | 45 | 60)}
                        className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm"
                      >
                        <option value={30}>30° Precision</option>
                        <option value={45}>45° Comfort Standard</option>
                        <option value={60}>60° Rapid Turn</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">Target Frame Rate</label>
                      <select
                        value={refreshRate}
                        onChange={(e) => setRefreshRate(Number(e.target.value) as 72 | 90)}
                        className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm"
                      >
                        <option value={90}>90 Hz (Quest 3 / Vision Pro)</option>
                        <option value={72}>72 Hz (Battery Saver)</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10 text-sm cursor-pointer">
                    <span>Enable Motion Comfort Vignette</span>
                    <input
                      type="checkbox"
                      checked={comfortVignette}
                      onChange={(e) => setComfortVignette(e.target.checked)}
                      className="accent-[#0B7A8C] dark:accent-[#63D7E8]"
                    />
                  </label>
                </div>
              )}

              {activeService === 'virtual-tour' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-neutral-500">
                      360° Panorama Nodes ({tourNodes.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTourNodes((prev) => [
                          ...prev,
                          {
                            id: `node-${Date.now()}`,
                            name: `Room Scene ${prev.length + 1}`,
                            panorama: '/images/viztr/service-virtual-tour.jpg',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Scene
                    </button>
                  </div>
                  <div className="space-y-2">
                    {tourNodes.map((node, idx) => (
                      <div
                        key={node.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                          idx === activeTourNodeIndex
                            ? 'border-[#0B7A8C] dark:border-[#63D7E8] bg-[#0B7A8C]/5 dark:bg-[#63D7E8]/10'
                            : 'border-black/10 dark:border-white/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveTourNodeIndex(idx)}
                          className="text-left text-xs font-medium flex-1 truncate cursor-pointer"
                        >
                          {idx + 1}. {node.name}
                        </button>
                        {tourNodes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setTourNodes((prev) => prev.filter((item) => item.id !== node.id));
                              setActiveTourNodeIndex(0);
                            }}
                            aria-label="Remove scene"
                            className="p-1 text-neutral-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeService === 'vizsplat' && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">
                        Spherical Harmonics Degree
                      </label>
                      <select
                        value={shDegree}
                        onChange={(e) => setShDegree(Number(e.target.value) as 0 | 1 | 2 | 3)}
                        className="w-full rounded-lg bg-black/[0.03] dark:bg-[#101316] border border-black/10 dark:border-white/10 px-3 py-2 text-sm"
                      >
                        <option value={0}>SH 0 (Fastest Mobile)</option>
                        <option value={1}>SH 1 (Balanced)</option>
                        <option value={2}>SH 2 (Architectural Specular)</option>
                        <option value={3}>SH 3 (Ultra Fidelity)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-neutral-500 mb-1">
                        Splat Budget ({(splatBudget / 1000000).toFixed(1)}M)
                      </label>
                      <input
                        type="range"
                        min={500000}
                        max={2500000}
                        step={100000}
                        value={splatBudget}
                        onChange={(e) => setSplatBudget(Number(e.target.value))}
                        className="w-full mt-2 accent-[#0B7A8C] dark:accent-[#63D7E8]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10 text-sm cursor-pointer">
                    <span>Enable EWA Splat Anti-Aliasing</span>
                    <input
                      type="checkbox"
                      checked={splatAntialias}
                      onChange={(e) => setSplatAntialias(e.target.checked)}
                      className="accent-[#0B7A8C] dark:accent-[#63D7E8]"
                    />
                  </label>
                </div>
              )}

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10 text-sm cursor-pointer">
                <span>Auto-Orbit Camera on Load</span>
                <input
                  type="checkbox"
                  checked={autoRotate}
                  onChange={(e) => setAutoRotate(e.target.checked)}
                  className="accent-[#0B7A8C] dark:accent-[#63D7E8]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{publishing ? 'Publishing Experience…' : `Publish ${descriptor.name} & Generate QR`}</span>
            </button>
          </form>

          {/* Right: Live Spatial Preview + Publish Output & QR */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#101316]">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs font-mono text-neutral-300">
                <span className="truncate">
                  Live {descriptor.name} Preview · {descriptor.engineLabel}
                </span>
                <span className="text-neutral-500 shrink-0">Drag to Orbit · Scroll to Zoom</span>
              </div>
              <div className="h-[420px] sm:h-[460px] w-full relative">
                <SpatialViewportCanvas
                  serviceSlug={activeService}
                  heroImage={currentHero}
                  lightingPreset={lightingPreset}
                  exposure={exposure}
                  autoRotate={autoRotate}
                  renderStyle={renderStyle}
                  showGrid={activeService === 'webar' || activeService === 'webxr'}
                  panoramaUrl={tourNodes[activeTourNodeIndex]?.panorama}
                  panoramaLabel={tourNodes[activeTourNodeIndex]?.name}
                  className="w-full h-full"
                />
              </div>
              <div className="px-4 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-neutral-400">
                <span>{descriptor.fallbackNote}</span>
                <div className="flex items-center gap-3">
                  {activeService === 'vizsplat' && (
                    <Link href="/creator/supersplat" className="text-[#63D7E8] hover:underline">
                      Open SuperSplat Editor
                    </Link>
                  )}
                  {(activeService === 'webxr' || activeService === 'webar' || activeService === 'virtual-reality') && (
                    <Link href="/creator/3d-editor" className="text-[#63D7E8] hover:underline">
                      Open 3D Scene Editor
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Publish Result & QR Card */}
            {publishResult && (
              <div className="rounded-2xl bg-white dark:bg-[#161A1E] border border-[#0B7A8C]/40 dark:border-[#63D7E8]/40 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div className="p-3 rounded-xl bg-white border border-black/10 shrink-0">
                  <canvas ref={qrCanvasRef} className="w-[160px] h-[160px]" />
                </div>
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>{publishResult.persisted ? 'Published to Supabase' : 'Canonical Preview Ready'}</span>
                    </div>
                    <h3 className="text-lg font-display font-semibold mt-1">{title}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      {publishResult.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publishResult.shareUrl}
                      className="flex-1 min-w-0 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 cursor-pointer whitespace-nowrap"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={publishResult.publicHref}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11]"
                    >
                      Open Public Experience Hub <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download QR PNG
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Links to All 5 Canonical Showcase Hubs */}
            <div className="rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono text-neutral-500">Published Canonical Experience Hubs</h3>
                <Layers className="w-4 h-4 text-neutral-400" />
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {CANONICAL_EXPERIENCES.map((exp) => {
                  const Icon = PIPELINE_ICONS[exp.serviceSlug];
                  return (
                    <Link
                      key={exp.slug}
                      href={`/experience/${exp.slug}`}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/60 dark:hover:border-[#63D7E8]/60 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{exp.projectName}</div>
                          <div className="text-[11px] font-mono text-neutral-500 truncate">
                            /experience/{exp.slug}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
