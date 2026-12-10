'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Check,
  Compass,
  Copy,
  Headset,
  Loader2,
  Package,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { SpatialBundleServiceKey } from '@/lib/spatial/types';

interface ClientBundleServiceItem {
  key: SpatialBundleServiceKey;
  label: string;
  shortLabel: string;
  description: string;
  launchUrl: string;
  directUrl: string;
}

interface ClientBundlePayload {
  projectId: string;
  projectTitle: string;
  clientCompany: string;
  slug: string;
  bundleName: string;
  version: number;
  enabledServices: SpatialBundleServiceKey[];
  bundleReleaseUrl: string;
  activatedAt: string;
  fileCount: number;
  totalBytes: number;
  services: ClientBundleServiceItem[];
}

const SERVICE_ICONS: Record<
  SpatialBundleServiceKey,
  React.ComponentType<{ className?: string }>
> = {
  virtual_tour: Compass,
  virtual_reality: Headset,
  webxr: Box,
  webar: Smartphone,
  vizsplat: Sparkles,
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function ClientViewPageClient({
  resolvedParams,
}: {
  resolvedParams: { accessCode: string };
}) {
  const accessCode = decodeURIComponent(resolvedParams.accessCode || '').trim();
  const [bundle, setBundle] = useState<ClientBundlePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<{ title: string; url: string; dataUrl: string } | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/spatial/client-bundle?code=${encodeURIComponent(accessCode)}`,
          { cache: 'no-store' }
        );
        const json = await res.json();
        if (!cancelled) {
          if (res.ok && json?.success && json?.bundle) {
            setBundle(json.bundle);
          } else {
            setBundle(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load client deliverables.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [accessCode]);

  const handleCopy = async (pathOrUrl: string) => {
    try {
      const absolute =
        typeof window !== 'undefined' && pathOrUrl.startsWith('/')
          ? `${window.location.origin}${pathOrUrl}`
          : pathOrUrl;
      await navigator.clipboard.writeText(absolute);
      setCopiedUrl(pathOrUrl);
      setTimeout(() => setCopiedUrl((prev) => (prev === pathOrUrl ? null : prev)), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleOpenQr = async (title: string, pathOrUrl: string) => {
    const absolute =
      typeof window !== 'undefined' && pathOrUrl.startsWith('/')
        ? `${window.location.origin}${pathOrUrl}`
        : pathOrUrl;
    const dataUrl = await QRCode.toDataURL(absolute, { width: 240, margin: 2 });
    setQrModal({ title, url: absolute, dataUrl });
  };

  return (
    <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col">
      {/* Top Client Portal Bar */}
      <header className="border-b border-[#353436] bg-[#171718] px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="p-2 rounded-md bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8]/60 transition-colors"
            title="Return to VizTR"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#63D7E8]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>VizTR Client Spatial Delivery Portal</span>
            </div>
            <h1 className="text-base sm:text-lg font-display font-bold text-white truncate">
              {bundle ? bundle.projectTitle : `Access Portal · ${accessCode || 'Preview'}`}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#A1A1AA]">
            Code: <strong className="text-[#dbfcff]">{accessCode || 'DEMO'}</strong>
          </span>
          <Link
            href="/admin/dashboard?section=spatial-pipeline"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-[#e5e2e3] transition-colors"
          >
            <span>Spatial Hub</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#63D7E8]" />
          </Link>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8">
        {loading ? (
          <div className="rounded-lg border border-[#353436] bg-[#201f20] p-12 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#63D7E8] mx-auto" />
            <p className="text-xs font-mono text-[#A1A1AA]">
              Resolving active Spatial Bundle deliverables for {accessCode || 'client portal'}…
            </p>
          </div>
        ) : error ? (
          <div className="rounded-lg border border-rose-500/40 bg-[#201f20] p-6 space-y-2">
            <h2 className="text-base font-display font-bold text-white">Unable to load deliverables</h2>
            <p className="text-xs font-mono text-rose-300">{error}</p>
          </div>
        ) : !bundle ? (
          <div className="rounded-lg border border-[#353436] bg-[#201f20] p-8 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8]">
              <Package className="w-4 h-4" />
              <span>No Active Spatial Bundle Yet</span>
            </div>
            <h2 className="text-xl font-display font-bold text-white">
              Spatial deliverables are being prepared for this access code.
            </h2>
            <p className="text-xs text-[#A1A1AA] max-w-2xl leading-relaxed">
              Once your studio administrator activates a Spatial Bundle or promotes a spatial release in the Super Admin dashboard, every enabled interactive experience (Virtual Tour, Virtual Reality, WebXR, WebAR, and VizSplat) appears here for one-click launch.
            </p>
          </div>
        ) : (
          <>
            {/* Active Bundle Summary Banner */}
            <section className="rounded-lg border border-[#353436] bg-[#201f20] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 text-[11px] font-mono font-bold text-[#dbfcff]">
                    <Package className="w-3.5 h-3.5 text-[#63D7E8]" />
                    Active Spatial Bundle · v{bundle.version}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#A1A1AA]">
                    {bundle.services.length} Enabled Service{bundle.services.length === 1 ? '' : 's'}
                  </span>
                </div>
                <h2 className="text-2xl font-display font-bold text-white truncate">
                  {bundle.bundleName}
                </h2>
                <p className="text-xs font-mono text-[#A1A1AA]">
                  {bundle.projectTitle} · {bundle.clientCompany} · {bundle.fileCount} files ({formatBytes(bundle.totalBytes)})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenQr(bundle.bundleName, bundle.bundleReleaseUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-[#e5e2e3] cursor-pointer transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#63D7E8]" />
                  <span>Headset / Mobile QR</span>
                </button>
                <a
                  href={bundle.bundleReleaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 transition-opacity"
                >
                  <span>Open Unified Bundle</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </section>

            {/* Activated Spatial Services Grid */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-display font-bold uppercase tracking-wider text-white">
                    Activated Interactive Deliverables
                  </h3>
                  <p className="text-xs font-mono text-[#A1A1AA]">
                    Every ticked service launches directly to your hosted Pano2VR & spatial package with zero iframe wrappers.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {bundle.services.map((svc) => {
                  const Icon = SERVICE_ICONS[svc.key] || Sparkles;
                  const isCopied = copiedUrl === svc.launchUrl;
                  return (
                    <div
                      key={svc.key}
                      className="rounded-lg border border-[#353436] bg-[#201f20] p-5 flex flex-col justify-between gap-5 hover:border-[#63D7E8]/60 transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="w-9 h-9 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8] shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[10px] font-mono font-semibold text-[#dbfcff]">
                            LIVE
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-base font-display font-bold text-white">
                            {svc.label}
                          </h4>
                          <p className="text-xs text-[#A1A1AA] leading-relaxed">
                            {svc.description}
                          </p>
                        </div>
                        <div className="text-[11px] font-mono text-[#71717A] truncate">
                          {svc.launchUrl}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#353436]">
                        <a
                          href={svc.launchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 transition-opacity"
                        >
                          <span>Launch {svc.shortLabel}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(svc.launchUrl)}
                          className="p-2 rounded-md bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8]/60 cursor-pointer"
                          title={`Copy ${svc.shortLabel} link`}
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenQr(`${bundle.projectTitle} — ${svc.shortLabel}`, svc.launchUrl)
                          }
                          className="p-2 rounded-md bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8]/60 cursor-pointer"
                          title={`QR code for ${svc.shortLabel}`}
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#63D7E8]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[#353436] bg-[#201f20] p-5 space-y-4 text-center">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-white truncate">
                {qrModal.title}
              </span>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="p-1 rounded-md text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrModal.dataUrl}
              alt={`QR code for ${qrModal.title}`}
              className="mx-auto rounded-md border border-[#353436]"
            />
            <p className="text-[11px] font-mono text-[#A1A1AA] break-all">{qrModal.url}</p>
          </div>
        </div>
      )}
    </main>
  );
}
