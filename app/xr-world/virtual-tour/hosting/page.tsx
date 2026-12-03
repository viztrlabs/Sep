'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  QrCode,
  Save,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';

interface HostingTargetMeta {
  region: string;
  bucket: string;
  cdnHostname: string;
}

const HOSTING_META_STORAGE_KEY = 'viztr-static-hosting-target';
const LEGACY_SECRET_STORAGE_KEY = 'viztr-s3-credentials';

const PRICING_COMPARISON = [
  { name: 'Static S3 / R2 Object Storage', storagePerGb: 0.023, monthlyAt32Gb: 0.74, recommended: true },
  { name: 'Shared Web Hosting', storagePerGb: 0.2, monthlyAt32Gb: 6.4, recommended: false },
  { name: 'Managed Cloud VPS (1 vCPU)', storagePerGb: 0.25, monthlyAt32Gb: 8.0, recommended: false },
  { name: 'Legacy Virtual Tour SaaS (Standard)', storagePerGb: 4.5, monthlyAt32Gb: 144.0, recommended: false },
  { name: 'Legacy Virtual Tour SaaS (Enterprise)', storagePerGb: 8.0, monthlyAt32Gb: 256.0, recommended: false },
];

export default function StaticHostingPage() {
  const { state } = useFrontendData();
  const [tab, setTab] = useState<'managed' | 'self'>('managed');
  const [region, setRegion] = useState('ap-southeast-1');
  const [bucket, setBucket] = useState('');
  const [cdnHostname, setCdnHostname] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    try {
      // Remove any legacy browser-stored credentials if present from older builds
      window.localStorage.removeItem(LEGACY_SECRET_STORAGE_KEY);
      const raw = window.localStorage.getItem(HOSTING_META_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HostingTargetMeta>;
        if (typeof parsed.region === 'string' && parsed.region) setRegion(parsed.region);
        if (typeof parsed.bucket === 'string') setBucket(parsed.bucket);
        if (typeof parsed.cdnHostname === 'string') setCdnHostname(parsed.cdnHostname);
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }, []);

  const publishedTours = useMemo(
    () =>
      state.experiences.filter(
        (exp) => exp.serviceKey === 'virtual-tour' && exp.status === 'published'
      ),
    [state.experiences]
  );

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBucket = bucket.trim().toLowerCase().replace(/[^a-z0-9.-]/g, '');
    const cleanHost = cdnHostname.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    setBucket(cleanBucket);
    setCdnHostname(cleanHost);
    try {
      const payload: HostingTargetMeta = {
        region,
        bucket: cleanBucket,
        cdnHostname: cleanHost,
      };
      window.localStorage.setItem(HOSTING_META_STORAGE_KEY, JSON.stringify(payload));
      setSavedMessage('Deployment target metadata saved. Storage keys remain server-side.');
      setTimeout(() => setSavedMessage(''), 3500);
    } catch {
      setSavedMessage('Unable to persist local preferences in this browser.');
    }
  };

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* HEADER */}
        <header className="space-y-4 border-b border-[var(--vz-border)] pb-8">
          <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <Link
              href="/xr-world/virtual-tour"
              className="inline-flex items-center gap-1.5 text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Virtual Tour</span>
            </Link>
            <span aria-hidden="true">/</span>
            <span>Hosting &amp; Static Package Delivery</span>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Virtual Tour Hosting &amp; Static Delivery
            </h1>
            <p className="text-sm sm:text-base text-[var(--vz-text-secondary)] leading-relaxed max-w-2xl">
              Publish multi-resolution 360° Marzipano and Pano2VR packages directly through VizTR Managed Hosting or deploy self-hosted static bundles to your own object storage bucket.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]"
            role="tablist"
            aria-label="Hosting mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'managed'}
              onClick={() => setTab('managed')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'managed'
                  ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                  : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>VizTR Managed Hosting</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'self'}
              onClick={() => setTab('self')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'self'
                  ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                  : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Self-Hosted Object Storage</span>
            </button>
          </div>
        </header>

        {tab === 'managed' ? (
          <section className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--vz-border)] pb-5">
              <div>
                <p className="text-xs font-mono text-[var(--vz-accent)]">
                  Instant Browser Delivery
                </p>
                <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                  Published 360° Tours on VizTR
                </h2>
              </div>
              <Link
                href="/xr-world/link-generator"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Generate Share QR</span>
              </Link>
            </div>

            {publishedTours.length > 0 ? (
              <ul className="divide-y divide-[var(--vz-border)]">
                {publishedTours.map((tour) => (
                  <li
                    key={tour.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-sm text-[var(--vz-text-primary)] truncate">
                        {tour.title}
                      </p>
                      <p className="text-xs font-mono text-[var(--vz-text-tertiary)] truncate">
                        /experience/{tour.slug} · {tour.engine}
                      </p>
                    </div>
                    <Link
                      href={`/experience/${tour.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Open Live Tour</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-[var(--vz-text-secondary)]">
                  No published 360° tours are staged yet. Publish a tour from the Virtual Tour Editor to generate an instant URL.
                </p>
                <Link
                  href="/xr-world/virtual-tour/tour-builder"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] text-xs font-semibold"
                >
                  <span>Open Virtual Tour Editor</span>
                </Link>
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3 p-4 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
              <ShieldCheck className="w-5 h-5 text-[var(--vz-accent)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
                  Credentials stay exclusively on the server
                </p>
                <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  For security, VizTR never asks for or stores AWS or Cloudflare R2 secret keys in your browser. Configure non-secret destination metadata below, and supply deployment keys only via server-side environment variables (<span className="font-mono">S3_ACCESS_KEY_ID</span> / <span className="font-mono">S3_SECRET_ACCESS_KEY</span>) or your CI deploy runner.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveTarget} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="s3-region"
                    className="block text-xs font-mono text-[var(--vz-text-secondary)]"
                  >
                    Target Region
                  </label>
                  <select
                    id="s3-region"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--vz-accent)]"
                  >
                    <option value="ap-southeast-1">Asia Pacific (Singapore)</option>
                    <option value="us-west-2">US West (Oregon)</option>
                    <option value="us-east-1">US East (Virginia)</option>
                    <option value="eu-west-1">Europe (Ireland)</option>
                    <option value="eu-central-1">Europe (Frankfurt)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="s3-bucket"
                    className="block text-xs font-mono text-[var(--vz-text-secondary)]"
                  >
                    Bucket Name (Non-Secret)
                  </label>
                  <input
                    id="s3-bucket"
                    type="text"
                    value={bucket}
                    onChange={(e) => setBucket(e.target.value)}
                    placeholder="viztr-tour-packages"
                    maxLength={63}
                    className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[var(--vz-accent)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cdn-host"
                  className="block text-xs font-mono text-[var(--vz-text-secondary)]"
                >
                  Custom Public CDN Hostname (Optional)
                </label>
                <input
                  id="cdn-host"
                  type="text"
                  value={cdnHostname}
                  onChange={(e) => setCdnHostname(e.target.value)}
                  placeholder="tours.yourdomain.com"
                  maxLength={120}
                  className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[var(--vz-accent)]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {savedMessage ? (
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-accent)]"
                    role="status"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{savedMessage}</span>
                  </span>
                ) : (
                  <span className="text-xs text-[var(--vz-text-tertiary)]">
                    Static packages export cleanly for S3, Cloudflare R2, or Netlify.
                  </span>
                )}

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Target Metadata</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* HOSTING COST BENCHMARK */}
        <section className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                Static Storage Cost Comparison
              </h2>
              <p className="text-xs text-[var(--vz-text-secondary)]">
                Estimated monthly hosting cost for a 32 GB multi-property 360° portfolio.
              </p>
            </div>
            <span className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
              Benchmark · 32 GB
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--vz-border)] text-xs font-mono text-[var(--vz-text-tertiary)]">
                  <th className="text-left px-6 py-3 font-medium">Hosting Tier</th>
                  <th className="text-right px-6 py-3 font-medium">USD / GB</th>
                  <th className="text-right px-6 py-3 font-medium">Est. Monthly (32 GB)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vz-border)]">
                {PRICING_COMPARISON.map((row) => (
                  <tr
                    key={row.name}
                    className={row.recommended ? 'bg-[var(--vz-bg-elevated)]' : undefined}
                  >
                    <td className="px-6 py-3.5 font-medium text-[var(--vz-text-primary)]">
                      {row.name}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[var(--vz-text-secondary)]">
                      ${row.storagePerGb.toFixed(3)}
                    </td>
                    <td
                      className={`px-6 py-3.5 text-right font-mono tabular-nums font-semibold ${
                        row.recommended
                          ? 'text-[var(--vz-accent)]'
                          : 'text-[var(--vz-text-primary)]'
                      }`}
                    >
                      ${row.monthlyAt32Gb.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
