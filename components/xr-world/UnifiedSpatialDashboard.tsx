'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import QRCode from 'qrcode';
import {
  Check,
  Code2,
  Cpu,
  ExternalLink,
  Eye,
  Layers,
  Maximize2,
  Play,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import { SPATIAL_SERVICES, type SpatialServiceItem } from '@/lib/xr/services-registry';
import { buildPublicHttpsUrl } from '@/lib/utils/url';

const FILTER_TABS = [
  { id: 'all', label: 'ALL SERVICES' },
  { id: 'vizsplat', label: 'VIZSPLAT' },
  { id: 'virtual-tour', label: '360° TOUR' },
  { id: 'webxr', label: 'WEBXR' },
  { id: 'webar', label: 'WEBAR' },
  { id: 'vr', label: 'VR' },
  { id: 'cinema', label: 'CINEMA' },
] as const;

export default function UnifiedSpatialDashboard() {
  const [filterId, setFilterId] = useState<string>('all');
  const [activeService, setActiveService] = useState<SpatialServiceItem>(SPATIAL_SERVICES[0]);
  const [sandboxMode, setSandboxMode] = useState<'preview' | 'specs'>('preview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrService, setQrService] = useState<SpatialServiceItem | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase();
      if (!hash) return;
      const match = SPATIAL_SERVICES.find((s) => s.id === hash);
      if (match) {
        setActiveService(match);
        setFilterId(match.id);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const filteredServices =
    filterId === 'all'
      ? SPATIAL_SERVICES
      : SPATIAL_SERVICES.filter((s) => s.id === filterId);

  const handleSelectFilter = (id: string) => {
    setFilterId(id);
    if (id !== 'all') {
      const match = SPATIAL_SERVICES.find((s) => s.id === id);
      if (match) setActiveService(match);
    }
  };

  const buildDirectUrl = (service: SpatialServiceItem) => {
    return buildPublicHttpsUrl(service.demoRoute);
  };

  const handleCopyDirectUrl = (service: SpatialServiceItem) => {
    navigator.clipboard.writeText(buildDirectUrl(service));
    setCopiedId(service.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenQr = async (service: SpatialServiceItem) => {
    setQrService(service);
    const qrTarget = buildPublicHttpsUrl(service.demoRoute);
    const url = await QRCode.toDataURL(qrTarget, {
      width: 240,
      margin: 2,
    });
    setQrDataUrl(url);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-10">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header & Interactive Service Switcher Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-[11px] font-mono uppercase tracking-widest text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>VizTR XR World · Unified Spatial Fleet</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-light tracking-tight text-white">
              Interactive Spatial Engine Showcase
            </h1>
            <p className="text-sm sm:text-base text-neutral-400 max-w-2xl font-light">
              Preview, benchmark, and launch every VizTR spatial runtime from one unified command deck — SparkJS 2.0 Gaussian Splats, 16K Matterport-style Tours, WebXR Orbit, Tabletop WebAR, 1:1 VR, and 4K Cinema.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((tab) => {
              const active = filterId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-mono uppercase tracking-wider border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#63D7E8] text-[#090d16] border-[#63D7E8] font-bold'
                      : 'bg-white/5 text-neutral-300 border-white/10 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hero Live Interactive Sandbox */}
        <section className="rounded-3xl border border-white/10 bg-neutral-900/50 backdrop-blur-xl overflow-hidden shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-black/40">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#63D7E8] animate-pulse" />
              <div>
                <div className="text-xs font-mono text-cyan-300 uppercase tracking-wider">
                  {activeService.badge}
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-white">
                  {activeService.name}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSandboxMode('preview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border cursor-pointer ${
                  sandboxMode === 'preview'
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                    : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Live Sandbox</span>
              </button>
              <button
                type="button"
                onClick={() => setSandboxMode('specs')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono flex items-center gap-1.5 border cursor-pointer ${
                  sandboxMode === 'specs'
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                    : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Inspect Specs</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyDirectUrl(activeService)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === activeService.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Code2 className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>{copiedId === activeService.id ? 'Copied!' : 'Copy Direct URL'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleOpenQr(activeService)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                <span>Scan Mobile QR</span>
              </button>
              <Link
                href={activeService.demoRoute}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-[#63D7E8] hover:bg-cyan-300 text-[#090d16] flex items-center gap-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Open Full-Screen</span>
              </Link>
            </div>
          </div>

          {sandboxMode === 'preview' ? (
            <div className="relative w-full h-[460px] sm:h-[540px] bg-black overflow-hidden">
              <Image
                src={activeService.thumbnailUrl}
                alt={activeService.name}
                fill
                sizes="100vw"
                className="object-cover opacity-65"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/60 to-transparent flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
                  Direct Full-Screen Delivery · Zero Iframe Overhead
                </div>
                <h3 className="text-2xl sm:text-3xl font-semibold text-white max-w-xl">
                  {activeService.name}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-300 max-w-lg leading-relaxed">
                  Launches natively in a dedicated full-viewport window for full WebGL memory priority, mobile pinch-zoom, gyroscope orientation, and WebXR headset entry.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href={activeService.demoRoute}
                    className="px-5 py-2.5 rounded-lg text-xs font-mono font-bold bg-[#63D7E8] hover:bg-cyan-300 text-[#090d16] inline-flex items-center gap-2"
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span>Launch Direct Experience</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleOpenQr(activeService)}
                    className="px-4 py-2.5 rounded-lg text-xs font-mono bg-black/70 hover:bg-black border border-white/15 text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-cyan-300" />
                    <span>Mobile / Headset QR</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 sm:p-8">
              <div className="relative h-64 rounded-2xl overflow-hidden border border-white/10">
                <Image
                  src={activeService.thumbnailUrl}
                  alt={activeService.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
              <div className="space-y-4">
                <p className="text-sm text-neutral-300 leading-relaxed">
                  {activeService.description}
                </p>
                <div className="p-3 rounded-xl bg-cyan-950/25 border border-cyan-500/20 text-xs font-mono text-cyan-300">
                  Benchmark: {activeService.metrics}
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeService.features.map((feat) => (
                    <span
                      key={feat}
                      className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[11px] font-mono text-neutral-200"
                    >
                      {feat}
                    </span>
                  ))}
                </div>
                <div className="pt-2 flex flex-wrap gap-2 text-[11px] font-mono text-neutral-400">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  <span>Hardware: {activeService.hardwareSupport.join(' · ')}</span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Interactive Service Cards Grid */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400">
              <Layers className="w-4 h-4" />
              <span>Spatial Services Fleet ({filteredServices.length})</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map((service) => {
              const isSelected = activeService.id === service.id;
              return (
                <div
                  key={service.id}
                  id={service.id}
                  onClick={() => setActiveService(service)}
                  className={`group rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-900/90 border-cyan-400/70 shadow-[0_0_25px_rgba(99,215,232,0.12)]'
                      : 'bg-neutral-900/40 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="relative h-44 rounded-xl overflow-hidden border border-white/10">
                      <Image
                        src={service.thumbnailUrl}
                        alt={service.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-mono text-cyan-300">
                        {service.badge}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-semibold text-white">{service.name}</h3>
                      <p className="text-xs text-neutral-400 leading-relaxed">{service.tagline}</p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-[11px] font-mono text-emerald-300">
                      {service.metrics}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {service.hardwareSupport.map((hw) => (
                        <span
                          key={hw}
                          className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-neutral-300"
                        >
                          {hw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div
                    className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      href={service.demoRoute}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#63D7E8] hover:bg-cyan-300 text-[#090d16] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Launch Service</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleOpenQr(service)}
                      className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-white flex items-center gap-1 cursor-pointer"
                      title="Test Mobile QR"
                    >
                      <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                      <span>QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyDirectUrl(service)}
                      className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-neutral-200 hover:text-white flex items-center gap-1 cursor-pointer"
                      title="Copy Direct Canonical URL"
                    >
                      {copiedId === service.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Code2 className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === service.id ? 'Copied!' : 'Direct Link'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* QR Code Modal */}
      {qrService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#131314] border border-white/15 p-5 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-mono font-bold text-white truncate">
                Mobile QR — {qrService.name}
              </h3>
              <button
                type="button"
                onClick={() => setQrService(null)}
                className="p-1.5 rounded-lg bg-white/5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR code for ${qrService.name}`}
                className="mx-auto rounded-xl border border-white/10"
              />
            )}
            <p className="text-[11px] font-mono text-cyan-300 break-all">{qrService.demoRoute}</p>
          </div>
        </div>
      )}
    </div>
  );
}
