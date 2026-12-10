'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Globe,
  RefreshCw,
  Save,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { useCMSStore } from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';

function getLengthStatus(len: number, min: number, max: number) {
  if (len === 0) return { label: 'Missing', tone: 'text-rose-400 border-rose-500/30 bg-rose-500/10' };
  if (len < min) return { label: `${len} chars · Too short (${min}-${max})`, tone: 'text-amber-300 border-amber-500/30 bg-amber-500/10' };
  if (len > max) return { label: `${len} chars · Exceeds ${max}`, tone: 'text-amber-300 border-amber-500/30 bg-amber-500/10' };
  return { label: `${len} chars · Optimal`, tone: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' };
}

export default function AdminSEOMatrixPage() {
  const pages = useCMSStore((s) => s.pages);
  const updatePage = useCMSStore((s) => s.updatePage);
  const exportConfig = useCMSStore((s) => s.exportConfig);
  const { showToast } = useAppStore();

  const [selectedPageId, setSelectedPageId] = useState<string>(pages[0]?.id || '');
  const [saving, setSaving] = useState(false);

  const selectedPage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) || pages[0],
    [pages, selectedPageId]
  );

  const ogPreviewUrl = useMemo(() => {
    if (!selectedPage) return '/api/og?title=VizTR+Studio';
    const params = new URLSearchParams({
      title: selectedPage.seoTitle || selectedPage.title || 'VizTR Studio',
      outcome:
        selectedPage.seoDescription ||
        'Architectural Visualization & Spatial Computing for Luxury Developments',
      category: selectedPage.status === 'draft' ? 'Draft Preview' : 'VizTR Spatial Intelligence',
    });
    return `/api/og?${params.toString()}`;
  }, [selectedPage]);

  const handlePublishMatrix = async () => {
    setSaving(true);
    try {
      const payload = exportConfig();
      const res = await fetch('/api/cms/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to publish SEO matrix');
      }
      showToast('SEO Matrix published to live configuration.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save SEO matrix', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-[#F3F0E9] pt-20 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-md p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400">
              <Link
                href="/admin/dashboard"
                className="inline-flex items-center gap-1.5 text-[#929BA4] hover:text-cyan-300 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </Link>
              <span className="text-white/25">/</span>
              <span>Enterprise SEO Matrix</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
              <Globe className="w-6 h-6 text-[#63D7E8]" />
              <span>Enterprise SEO &amp; Structured Data Matrix</span>
            </h1>
            <p className="text-sm text-[#929BA4] max-w-2xl">
              Audit meta titles (50–60 chars), meta descriptions (140–160 chars), canonical slugs,
              draft no-index toggles, and live OpenGraph social cards across all VizTR routes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin/pages-seo"
              className="px-3.5 py-2 rounded-xl border border-white/10 bg-[#090d16] text-xs font-medium text-[#D5DDE3] hover:border-cyan-400/40 hover:text-cyan-300 transition-colors"
            >
              Pages Metadata &amp; Bulk Status
            </Link>
            <Link
              href="/admin/leads"
              className="px-3.5 py-2 rounded-xl border border-white/10 bg-[#090d16] text-xs font-medium text-[#D5DDE3] hover:border-cyan-400/40 hover:text-cyan-300 transition-colors"
            >
              Leads &amp; Provisioning
            </Link>
            <button
              type="button"
              onClick={handlePublishMatrix}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#63D7E8] hover:bg-[#82E2F0] text-[#090d16] text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Publishing...' : 'Publish SEO Matrix'}</span>
            </button>
          </div>
        </div>

        {/* Route Matrix + Inspector */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Matrix Table */}
          <div className="xl:col-span-7 rounded-2xl border border-white/10 bg-[#0d1424]/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-cyan-300">
                Indexed Routes ({pages.length})
              </h2>
              <span className="text-xs font-mono text-[#929BA4]">
                Click a row to edit metadata &amp; OG card
              </span>
            </div>

            <div className="divide-y divide-white/10">
              {pages.map((page) => {
                const titleStatus = getLengthStatus((page.seoTitle || '').length, 50, 60);
                const descStatus = getLengthStatus((page.seoDescription || '').length, 140, 160);
                const isSelected = selectedPage?.id === page.id;

                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => setSelectedPageId(page.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-cyan-500/10 border-l-2 border-l-[#63D7E8]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-display font-semibold text-white text-sm">
                          {page.title}
                        </span>
                        <span className="font-mono text-xs text-cyan-400">{page.slug}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {page.noIndex && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            <EyeOff className="w-3 h-3" />
                            noindex
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                            page.status === 'published'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                              : 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                          }`}
                        >
                          {page.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className={`px-2 py-0.5 rounded-md border ${titleStatus.tone}`}>
                        Title: {titleStatus.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border ${descStatus.tone}`}>
                        Desc: {descStatus.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Editor & Live OG Card */}
          {selectedPage && (
            <div className="xl:col-span-5 space-y-5">
              <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-white">
                    {selectedPage.title}
                  </h2>
                  <Link
                    href={selectedPage.slug || '/'}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    <span>Open Route</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Canonical Slug Override */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase tracking-wider text-[#929BA4]">
                    Canonical Slug Override
                  </label>
                  <input
                    type="text"
                    value={selectedPage.slug}
                    onChange={(e) => updatePage(selectedPage.id, { slug: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm font-mono text-cyan-300 focus:outline-none focus:border-[#63D7E8]"
                  />
                </div>

                {/* Meta Title */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono uppercase tracking-wider text-[#929BA4]">
                      Meta Title (50–60 chars)
                    </label>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                        getLengthStatus((selectedPage.seoTitle || '').length, 50, 60).tone
                      }`}
                    >
                      {(selectedPage.seoTitle || '').length} / 60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={selectedPage.seoTitle || ''}
                    onChange={(e) => updatePage(selectedPage.id, { seoTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#63D7E8]"
                  />
                  {((selectedPage.seoTitle || '').length < 50 ||
                    (selectedPage.seoTitle || '').length > 60) && (
                    <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Recommended length is 50–60 characters for optimal SERP display.</span>
                    </p>
                  )}
                </div>

                {/* Meta Description */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono uppercase tracking-wider text-[#929BA4]">
                      Meta Description (140–160 chars)
                    </label>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                        getLengthStatus((selectedPage.seoDescription || '').length, 140, 160).tone
                      }`}
                    >
                      {(selectedPage.seoDescription || '').length} / 160
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={selectedPage.seoDescription || ''}
                    onChange={(e) => updatePage(selectedPage.id, { seoDescription: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#63D7E8]"
                  />
                  {((selectedPage.seoDescription || '').length < 140 ||
                    (selectedPage.seoDescription || '').length > 160) && (
                    <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Recommended length is 140–160 characters for rich search snippets.</span>
                    </p>
                  )}
                </div>

                {/* No-Index & Status */}
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <label className="inline-flex items-center gap-2.5 text-sm text-[#D5DDE3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedPage.noIndex)}
                      onChange={(e) => updatePage(selectedPage.id, { noIndex: e.target.checked })}
                      className="rounded border-white/20 bg-[#090d16] text-[#63D7E8] focus:ring-[#63D7E8]"
                    />
                    <span>Exclude from search engines (noindex)</span>
                  </label>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    JSON-LD Active
                  </span>
                </div>
              </div>

              {/* Dynamic OG Preview */}
              <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#63D7E8] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Dynamic Social Card (/api/og)
                  </span>
                  <Link
                    href={ogPreviewUrl}
                    target="_blank"
                    className="text-xs font-mono text-[#929BA4] hover:text-cyan-300"
                  >
                    Open Full 1200×630
                  </Link>
                </div>
                <div className="rounded-xl overflow-hidden border border-white/10 bg-[#090d16] aspect-[1200/630]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ogPreviewUrl}
                    alt={`OG preview for ${selectedPage.title}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
