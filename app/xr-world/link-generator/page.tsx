'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Eye,
  QrCode,
  Share2,
  Smartphone,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { CANONICAL_EXPERIENCES } from '@/lib/xr/service-viewers';

interface ExperienceOption {
  slug: string;
  title: string;
  projectName: string;
  serviceLabel: string;
  heroImage: string;
  engine: string;
}

const SERVICE_LABEL_MAP: Record<string, string> = {
  webxr: 'WebXR',
  webar: 'WebAR',
  'virtual-reality': 'Virtual Reality',
  'virtual-tour': '360° Virtual Tour',
  vizsplat: 'VizSplat',
};

export default function XRLinkGeneratorPage() {
  const { state } = useFrontendData();

  const experienceOptions = useMemo<ExperienceOption[]>(() => {
    const map = new Map<string, ExperienceOption>();

    for (const exp of state.experiences) {
      if (exp.status !== 'published') continue;
      const project = state.projects.find((p) => p.id === exp.projectId);
      map.set(exp.slug, {
        slug: exp.slug,
        title: exp.title,
        projectName: project?.title || 'VizTR Commission',
        serviceLabel: SERVICE_LABEL_MAP[exp.serviceKey] || exp.serviceKey,
        heroImage: exp.thumbnailUrl || '/images/viztr/xr-webxr.jpg',
        engine: exp.engine,
      });
    }

    for (const canonical of CANONICAL_EXPERIENCES) {
      if (!map.has(canonical.slug)) {
        map.set(canonical.slug, {
          slug: canonical.slug,
          title: canonical.title,
          projectName: canonical.projectName,
          serviceLabel: SERVICE_LABEL_MAP[canonical.serviceSlug] || canonical.serviceSlug,
          heroImage: canonical.heroImage || '/images/viztr/xr-webxr.jpg',
          engine: canonical.specs.engine,
        });
      }
    }

    return Array.from(map.values());
  }, [state.experiences, state.projects]);

  const [selectedSlug, setSelectedSlug] = useState<string>(
    experienceOptions[0]?.slug || 'obsidian-pavilion-webxr'
  );
  const [launchMode, setLaunchMode] = useState<'default' | 'webar' | 'webxr'>('default');
  const [arPlacement, setArPlacement] = useState<'tabletop' | 'floor' | 'wall'>('tabletop');
  const [utmSource, setUtmSource] = useState<string>('');
  const [origin, setOrigin] = useState<string>('https://viztr.studio');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [shareNote, setShareNote] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const selectedExperience = useMemo(
    () =>
      experienceOptions.find((opt) => opt.slug === selectedSlug) ||
      experienceOptions[0],
    [experienceOptions, selectedSlug]
  );

  const relativePath = useMemo(() => {
    const slug = selectedExperience?.slug || 'obsidian-pavilion-webxr';
    const params = new URLSearchParams();
    if (launchMode !== 'default') {
      params.set('mode', launchMode);
    }
    if (launchMode === 'webar') {
      params.set('placement', arPlacement);
    }
    const cleanSource = utmSource.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (cleanSource) {
      params.set('ref', cleanSource);
    }
    const qs = params.toString();
    return qs ? `/experience/${slug}?${qs}` : `/experience/${slug}`;
  }, [selectedExperience?.slug, launchMode, arPlacement, utmSource]);

  const fullUrl = `${origin}${relativePath}`;

  useEffect(() => {
    let active = true;
    QRCode.toString(fullUrl, {
      type: 'svg',
      margin: 2,
      width: 240,
      color: {
        dark: '#101316',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });

    return () => {
      active = false;
    };
  }, [fullUrl]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl);
        setCopied(true);
        setShareNote('Link copied to clipboard.');
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      setShareNote('Copy the URL directly from the link field.');
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share && selectedExperience) {
      try {
        await navigator.share({
          title: selectedExperience.title,
          text: `${selectedExperience.projectName} — Interactive VizTR Experience`,
          url: fullUrl,
        });
        return;
      } catch {
        // User canceled share sheet; fall back silently
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQr = () => {
    if (!qrSvg || !selectedExperience) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `viztr-qr-${selectedExperience.slug}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareNote(`Downloaded vector QR for ${selectedExperience.slug}.`);
  };

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* HEADER */}
        <header className="space-y-4 border-b border-[var(--vz-border)] pb-8">
          <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <Link
              href="/xr-world"
              className="inline-flex items-center gap-1.5 text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>VizTR XR World</span>
            </Link>
            <span aria-hidden="true">/</span>
            <span>QR &amp; Experience Link Tools</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance">
                Experience Link &amp; Vector QR Generator
              </h1>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed">
                Create branded browser launch URLs and print-ready vector QR codes for any published VizTR experience. Buyers and stakeholders open scenes immediately on desktop, mobile, or headset with zero app downloads.
              </p>
            </div>

            <div className="flex items-center gap-6 text-xs font-mono text-[var(--vz-text-secondary)] shrink-0">
              <div>
                <p className="text-[var(--vz-text-tertiary)]">Published Scenes</p>
                <p className="text-xl font-bold text-[var(--vz-text-primary)] tabular-nums">
                  {experienceOptions.length}
                </p>
              </div>
              <div className="h-8 w-px bg-[var(--vz-border)]" aria-hidden="true" />
              <div>
                <p className="text-[var(--vz-text-tertiary)]">Export Format</p>
                <p className="text-xl font-bold text-[var(--vz-text-primary)]">
                  Vector SVG
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* WORKBENCH GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: CONFIGURATION */}
          <div className="lg:col-span-7 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 sm:p-8 space-y-8">
            {/* 01. Published Experience Selector */}
            <div className="space-y-2.5">
              <label
                htmlFor="experience-select"
                className="block text-xs font-mono text-[var(--vz-accent)]"
              >
                01. Select Published Experience
              </label>
              <select
                id="experience-select"
                value={selectedExperience?.slug || ''}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setShareNote('');
                }}
                className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] px-4 py-3 text-sm font-medium focus:outline-none focus:border-[var(--vz-accent)] transition-colors cursor-pointer"
              >
                {experienceOptions.map((opt) => (
                  <option
                    key={opt.slug}
                    value={opt.slug}
                    className="bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)]"
                  >
                    {opt.title} — {opt.serviceLabel} ({opt.projectName})
                  </option>
                ))}
              </select>
              {selectedExperience && (
                <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                  {selectedExperience.serviceLabel} · {selectedExperience.engine}
                </p>
              )}
            </div>

            {/* 02. Preferred Device Entry Mode */}
            <div className="space-y-3">
              <p className="text-xs font-mono text-[var(--vz-accent)]">
                02. Entry Mode Hint
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'default' as const,
                    label: 'Auto-Detect',
                    caption: 'Adapts to visitor device',
                    icon: QrCode,
                  },
                  {
                    id: 'webxr' as const,
                    label: 'WebXR 3D',
                    caption: 'Interactive orbit & VR',
                    icon: Eye,
                  },
                  {
                    id: 'webar' as const,
                    label: 'WebAR Mobile',
                    caption: 'Tabletop or floor scale',
                    icon: Smartphone,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = launchMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLaunchMode(opt.id)}
                      className={`p-4 rounded-lg border text-left transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'border-[var(--vz-accent)] bg-[var(--vz-bg-elevated)] text-[var(--vz-text-primary)]'
                          : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)]/60'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${
                          active ? 'text-[var(--vz-accent)]' : 'text-[var(--vz-text-tertiary)]'
                        }`}
                      />
                      <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
                        {opt.label}
                      </p>
                      <p className="text-xs text-[var(--vz-text-tertiary)]">
                        {opt.caption}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AR Placement Anchor */}
            {launchMode === 'webar' && (
              <div className="space-y-2.5">
                <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                  WebAR Surface Anchor
                </p>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
                  {(['tabletop', 'floor', 'wall'] as const).map((anchor) => (
                    <button
                      key={anchor}
                      type="button"
                      onClick={() => setArPlacement(anchor)}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                        arPlacement === anchor
                          ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                          : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                      }`}
                    >
                      {anchor}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 03. Campaign Attribution Tag */}
            <div className="space-y-2.5">
              <label
                htmlFor="campaign-ref"
                className="block text-xs font-mono text-[var(--vz-accent)]"
              >
                03. Optional Print or Campaign Tag
              </label>
              <input
                id="campaign-ref"
                type="text"
                value={utmSource}
                onChange={(e) => setUtmSource(e.target.value)}
                placeholder="e.g. brochure-2026, sales-gallery, investor-deck"
                maxLength={48}
                className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] px-4 py-3 text-sm focus:outline-none focus:border-[var(--vz-accent)] transition-colors"
              />
              <p className="text-xs text-[var(--vz-text-tertiary)]">
                Appends a clean <span className="font-mono">?ref=</span> parameter so your team can track brochure, signage, and deck scans.
              </p>
            </div>

            {/* Direct Link Box */}
            <div className="pt-4 border-t border-[var(--vz-border)] space-y-3">
              <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                Generated Experience URL
              </p>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-3.5 py-2.5">
                <span className="text-xs font-mono text-[var(--vz-text-primary)] truncate flex-1">
                  {fullUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>
              {shareNote && (
                <p className="text-xs font-mono text-[var(--vz-accent)]" role="status">
                  {shareNote}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT: SCENE PREVIEW & QR CARD */}
          <div className="lg:col-span-5 space-y-6">
            {selectedExperience && (
              <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
                <div className="relative aspect-[16/9] w-full bg-[#0A0D10]">
                  <Image
                    src={selectedExperience.heroImage}
                    alt={selectedExperience.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/30 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-4 left-4 right-4 text-[#F3F0E9]">
                    <p className="text-xs font-mono text-[#63D7E8]">
                      {selectedExperience.serviceLabel} · {selectedExperience.projectName}
                    </p>
                    <p className="font-display text-lg font-bold leading-snug">
                      {selectedExperience.title}
                    </p>
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
                  <div className="p-3 rounded-xl bg-white border border-[var(--vz-border)]">
                    {qrSvg ? (
                      <div
                        className="w-44 h-44 [&>svg]:w-full [&>svg]:h-full"
                        aria-label={`QR code for ${selectedExperience.title}`}
                        dangerouslySetInnerHTML={{ __html: qrSvg }}
                      />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-xs font-mono text-[#101316]">
                        Generating QR...
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-[var(--vz-text-secondary)] max-w-xs leading-relaxed">
                    Scan with any iOS or Android camera to open this published scene directly in the mobile browser.
                  </p>

                  <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      disabled={!qrSvg}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                      <span>Save SVG</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                      <span>Share</span>
                    </button>

                    <Link
                      href={relativePath}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] text-xs font-semibold transition-opacity whitespace-nowrap"
                    >
                      <span>Open Live</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
