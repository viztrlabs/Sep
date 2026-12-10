'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Camera,
  Compass,
  Download,
  Headset,
  KeyRound,
  Loader2,
  QrCode,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { SpatialServiceType } from '@/lib/spatial/types';

interface ResolvedPayload {
  projectId: string;
  projectTitle: string;
  clientCompany: string;
  slug: string;
  serviceType: SpatialServiceType;
  version: number;
  storageProvider: string;
  entryUrl: string;
  usdzUrl: string | null;
  glbUrl: string | null;
  releaseNotes: string;
  promotedAt: string;
}

const MODE_META: Record<
  'virtual_reality' | 'webxr_3d' | 'vizsplat' | 'tabletop_ar',
  {
    eyebrow: string;
    ctaLabel: string;
    emptyTitle: string;
    icon: React.ComponentType<{ className?: string }>;
    fallbackRoute: string;
    fallbackLabel: string;
  }
> = {
  virtual_reality: {
    eyebrow: '6DoF Immersive Virtual Reality · Standalone Full-Viewport',
    ctaLabel: 'Launch WebXR Headset Session',
    emptyTitle: 'No Virtual Reality release promoted yet',
    icon: Headset,
    fallbackRoute: '/xr-world/virtual-reality',
    fallbackLabel: 'Open VR Studio Showcase',
  },
  webxr_3d: {
    eyebrow: 'Interactive WebXR / 3D PBR Configurator · Zero Iframe',
    ctaLabel: 'Open Direct Interactive 3D Asset',
    emptyTitle: 'No WebXR / 3D release promoted yet',
    icon: Box,
    fallbackRoute: '/xr-world/webxr',
    fallbackLabel: 'Open WebXR 3D Showcase',
  },
  vizsplat: {
    eyebrow: 'VizSplat Gaussian Splatting · Hosted Spatial Delivery',
    ctaLabel: 'Launch VizSplat Experience',
    emptyTitle: 'No VizSplat release promoted yet',
    icon: Sparkles,
    fallbackRoute: '/xr-world/splat-showcase',
    fallbackLabel: 'Open VizSplat Showcase',
  },
  tabletop_ar: {
    eyebrow: 'Tabletop WebAR · Apple QuickLook + Android Scene Viewer',
    ctaLabel: 'Launch Tabletop AR Model',
    emptyTitle: 'No Tabletop AR release promoted yet',
    icon: Smartphone,
    fallbackRoute: '/ar-launch',
    fallbackLabel: 'Open Tabletop AR Launcher',
  },
};

export default function CanonicalSpatialServiceStage({
  serviceType,
  slug,
}: {
  serviceType: 'virtual_reality' | 'webxr_3d' | 'vizsplat' | 'tabletop_ar';
  slug: string;
}) {
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [lockedTitle, setLockedTitle] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [record, setRecord] = useState<ResolvedPayload | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const openModelViewer = useAppStore((s) => s.openModelViewer);

  const meta = MODE_META[serviceType];
  const Icon = meta.icon;

  const fetchRelease = useCallback(
    async (code?: string) => {
      setLoading(true);
      setCodeError('');
      try {
        const qs = code ? `?code=${encodeURIComponent(code)}` : '';
        const res = await fetch(
          `/api/spatial/resolve/${encodeURIComponent(serviceType)}/${encodeURIComponent(slug)}${qs}`,
          { cache: 'no-store' }
        );
        const json = await res.json();
        if (res.status === 403 && json?.locked) {
          setLocked(true);
          setLockedTitle(json.projectTitle || slug);
          if (code) setCodeError('Invalid access code. Please check with your studio contact.');
          setRecord(null);
          return;
        }
        if (res.ok && json?.success && json?.data) {
          setLocked(false);
          setRecord(json.data);
          return;
        }
        setLocked(false);
        setRecord(null);
      } catch {
        setRecord(null);
      } finally {
        setLoading(false);
      }
    },
    [serviceType, slug]
  );

  useEffect(() => {
    fetchRelease();
  }, [fetchRelease]);

  const handleOpenQr = async () => {
    setShowQr(true);
    if (typeof window !== 'undefined') {
      const target = window.location.href;
      const dataUrl = await QRCode.toDataURL(target, { width: 240, margin: 2 });
      setQrUrl(dataUrl);
    }
  };

  const buildAndroidSceneViewerHref = (glbUrl: string, title: string) => {
    const abs =
      typeof window !== 'undefined' && glbUrl.startsWith('/')
        ? `${window.location.origin}${glbUrl}`
        : glbUrl;
    return `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(abs)}&mode=ar_preferred&title=${encodeURIComponent(title)}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;end;`;
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex items-center justify-center px-6">
        <div className="text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#dbfcff] mx-auto" />
          <p className="text-xs font-mono text-[#A1A1AA]">
            Resolving live {meta.eyebrow}…
          </p>
        </div>
      </main>
    );
  }

  if (locked) {
    return (
      <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex items-center justify-center px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchRelease(accessCode);
          }}
          className="w-full max-w-md rounded-xl border border-[#353436] bg-[#201f20] p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-mono text-[#dbfcff]">
            <KeyRound className="w-4 h-4" />
            <span>Client-Only Spatial Deliverable</span>
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-white">{lockedTitle}</h1>
            <p className="text-xs text-[#A1A1AA]">
              Enter the studio access code provided for this project to launch the standalone experience.
            </p>
          </div>
          <input
            type="password"
            required
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Access code"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
          />
          {codeError && <p className="text-xs font-mono text-rose-300">{codeError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer hover:opacity-90"
          >
            Unlock Direct Experience
          </button>
        </form>
      </main>
    );
  }

  if (!record) {
    return (
      <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex items-center justify-center px-6">
        <div className="w-full max-w-lg rounded-xl border border-[#353436] bg-[#201f20] p-7 space-y-5">
          <div className="flex items-center gap-2.5 text-[#dbfcff]">
            <Icon className="w-5 h-5" />
            <span className="text-xs font-mono uppercase tracking-wider">{meta.eyebrow}</span>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-display font-bold text-white">{meta.emptyTitle}</h1>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              No published release is active yet for <code className="font-mono text-white">/{slug}</code> on this spatial track. Upload and promote a version inside the Spatial Release Hub to activate instant full-screen delivery here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#353436]">
            <Link
              href={`/admin/dashboard?section=spatial-pipeline&project=${encodeURIComponent(slug)}&track=${encodeURIComponent(serviceType)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold"
            >
              Upload Release in Dashboard
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href={meta.fallbackRoute}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-[#e5e2e3] hover:border-[#dbfcff]"
            >
              {meta.fallbackLabel}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col">
      {/* Standalone Top Header */}
      <header className="px-5 py-4 border-b border-[#353436] bg-[#201f20] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/xr-world"
            className="p-2 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white"
            title="Back to XR World"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#dbfcff] uppercase tracking-wider truncate">
              {meta.eyebrow}
            </div>
            <h1 className="text-base sm:text-lg font-display font-bold text-white truncate">
              {record.projectTitle}{' '}
              <span className="text-xs font-mono font-normal text-[#A1A1AA] tabular-nums">
                · v{record.version} · {record.storageProvider}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenQr}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-[#e5e2e3] cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-[#dbfcff]" />
            Mobile / Headset QR
          </button>
          <Link
            href={`/virtual-tour/${encodeURIComponent(record.slug)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-[#A1A1AA] hover:text-white"
          >
            <Compass className="w-3.5 h-3.5 text-[#dbfcff]" />
            Project Pano2VR Tour
          </Link>
        </div>
      </header>

      {/* Full-Viewport Direct Spatial Launch Stage */}
      <section className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl rounded-xl border border-[#353436] bg-[#201f20] p-7 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-[#A1A1AA]">
                {record.clientCompany} · Release v{record.version}
              </div>
              <h2 className="text-2xl font-display font-bold text-white">
                {record.projectTitle}
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{record.releaseNotes}</p>
            </div>
            <div className="w-11 h-11 rounded-lg bg-[#131314] border border-[#353436] flex items-center justify-center text-[#dbfcff] shrink-0">
              <Icon className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-lg bg-[#131314] border border-[#353436] p-4 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#A1A1AA]">Active Asset URL</span>
              <span className="text-[#dbfcff] truncate max-w-[360px]">{record.entryUrl}</span>
            </div>
            {serviceType === 'tabletop_ar' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">Paired Native Formats</span>
                <span className="text-white">
                  {record.usdzUrl ? 'iOS USDZ Ready' : 'No USDZ'} ·{' '}
                  {record.glbUrl ? 'Android GLB Ready' : 'No GLB'}
                </span>
              </div>
            )}
          </div>

          {/* Direct Device-Native Action Triggers */}
          <div className="flex flex-wrap items-center gap-3">
            {serviceType === 'tabletop_ar' && (
              <button
                type="button"
                onClick={() => openModelViewer(record.glbUrl || record.entryUrl, record.projectTitle)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Launch Live Tabletop Camera AR
              </button>
            )}

            {serviceType === 'tabletop_ar' && record.usdzUrl && (
              <a
                rel="ar"
                href={record.usdzUrl}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#131314] border border-[#dbfcff]/50 text-[#dbfcff] text-xs font-mono font-bold hover:bg-[#dbfcff] hover:text-[#131314] transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                Open in Apple AR QuickLook (iOS)
              </a>
            )}

            {serviceType === 'tabletop_ar' && record.glbUrl && (
              <a
                href={buildAndroidSceneViewerHref(record.glbUrl, record.projectTitle)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#131314] border border-[#dbfcff]/50 text-[#dbfcff] text-xs font-mono font-bold hover:bg-[#dbfcff] hover:text-[#131314] transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                Open in Android Scene Viewer
              </a>
            )}

            {serviceType !== 'tabletop_ar' && (
              <Link
                href={`${meta.fallbackRoute}?model=${encodeURIComponent(record.entryUrl)}&title=${encodeURIComponent(record.projectTitle)}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90"
              >
                {meta.ctaLabel}
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            )}

            <a
              href={record.entryUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-[#e5e2e3]"
            >
              <Download className="w-3.5 h-3.5" />
              Direct Asset File
            </a>
          </div>
        </div>
      </section>

      {showQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#353436] bg-[#201f20] p-5 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-white">
                Scan on Mobile or Headset
              </span>
              <button
                type="button"
                onClick={() => setShowQr(false)}
                className="text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrUrl}
                alt={`QR for ${record.projectTitle}`}
                className="mx-auto rounded-lg border border-[#353436]"
              />
            )}
            <p className="text-[11px] font-mono text-[#A1A1AA] break-all">
              {typeof window !== 'undefined' ? window.location.href : ''}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
