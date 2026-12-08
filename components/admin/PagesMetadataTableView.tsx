'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Globe,
  Image as ImageIcon,
  Pencil,
  RefreshCw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  useCMSStore,
  sanitizeSafeUrl,
  type CMSPageItem,
} from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';

const QUICK_OG_PRESETS = [
  { label: 'Hero Pavilion', url: '/images/viztr/hero-pavilion.jpg' },
  { label: 'Studio Exterior', url: '/images/viztr/studio-exterior.jpg' },
  { label: 'Studio Interior', url: '/images/viztr/studio-interior.jpg' },
  { label: 'Walkthrough Reel', url: '/images/viztr/studio-animation.jpg' },
  { label: 'XR World WebXR', url: '/images/viztr/xr-webxr.jpg' },
  { label: 'Virtual Tour 360', url: '/images/viztr/xr-virtual-tour.jpg' },
];

function buildFallbackOgUrl(page: CMSPageItem): string {
  const params = new URLSearchParams({
    title: page.seo?.metaTitle || page.title || 'VizTR Studio',
    outcome:
      page.seo?.metaDescription ||
      page.contentSummary ||
      'Architectural Visualization & Spatial Computing',
    category: page.status === 'draft' ? 'Draft' : 'VizTR',
  });
  return `/api/og?${params.toString()}`;
}

function describeMetaLength(len: number, min: number, max: number): {
  label: string;
  toneClass: string;
} {
  if (len === 0) {
    return { label: 'Missing', toneClass: 'text-rose-400' };
  }
  if (len < min) {
    return { label: `${len} ch · Short`, toneClass: 'text-amber-300' };
  }
  if (len > max) {
    return { label: `${len} ch · Long`, toneClass: 'text-amber-300' };
  }
  return { label: `${len} ch · Optimal`, toneClass: 'text-emerald-300' };
}

function getLimitIndicatorState(len: number, limit: number): {
  textClass: string;
  barClass: string;
  percent: number;
  exceededBy: number;
} {
  const percent = Math.min(100, Math.round((len / limit) * 100));
  if (len === 0) {
    return {
      textClass: 'text-amber-300',
      barClass: 'bg-amber-400',
      percent: 0,
      exceededBy: 0,
    };
  }
  if (len > limit) {
    return {
      textClass: 'text-rose-400',
      barClass: 'bg-rose-500',
      percent: 100,
      exceededBy: len - limit,
    };
  }
  return {
    textClass: 'text-emerald-300',
    barClass: 'bg-emerald-400',
    percent,
    exceededBy: 0,
  };
}

function OgThumbnail({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-28 aspect-[16/9] rounded-lg border border-white/10 bg-[#090d16] flex flex-col items-center justify-center gap-1 text-[10px] text-[#929BA4] shrink-0">
        <ImageIcon className="w-4 h-4 text-[#63D7E8]/70" />
        <span>No Preview</span>
      </div>
    );
  }

  return (
    <div className="w-28 aspect-[16/9] rounded-lg overflow-hidden border border-white/10 bg-[#090d16] shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
}

export default function PagesMetadataTableView() {
  const pages = useCMSStore((s) => s.pages);
  const updatePage = useCMSStore((s) => s.updatePage);
  const bulkUpdatePagesStatus = useCMSStore((s) => s.bulkUpdatePagesStatus);
  const { showToast } = useAppStore();

  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftMetaTitle, setDraftMetaTitle] = useState('');
  const [draftMetaDescription, setDraftMetaDescription] = useState('');
  const [draftOgImage, setDraftOgImage] = useState('');
  const [draftStatus, setDraftStatus] = useState<'published' | 'draft'>('published');

  useEffect(() => {
    setMounted(true);
  }, []);

  const counts = useMemo(() => {
    let published = 0;
    let draft = 0;
    for (const p of pages) {
      if (p.status === 'published') published += 1;
      else draft += 1;
    }
    return { all: pages.length, published, draft };
  }, [pages]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pages.filter((page) => {
      if (statusFilter !== 'all' && page.status !== statusFilter) return false;
      if (!q) return true;
      const metaTitle = (page.seo?.metaTitle || '').toLowerCase();
      const metaDesc = (page.seo?.metaDescription || '').toLowerCase();
      const ogImg = (page.seo?.ogImage || '').toLowerCase();
      return (
        page.title.toLowerCase().includes(q) ||
        page.slug.toLowerCase().includes(q) ||
        metaTitle.includes(q) ||
        metaDesc.includes(q) ||
        ogImg.includes(q)
      );
    });
  }, [pages, searchQuery, statusFilter]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allFilteredSelected =
    filteredPages.length > 0 && filteredPages.every((p) => selectedSet.has(p.id));
  const someFilteredSelected =
    filteredPages.some((p) => selectedSet.has(p.id)) && !allFilteredSelected;

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredPages.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set(selectedIds);
      for (const p of filteredPages) merged.add(p.id);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkStatus = (nextStatus: 'published' | 'draft') => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    bulkUpdatePagesStatus(selectedIds, nextStatus);
    showToast(
      `Updated ${count} ${count === 1 ? 'page' : 'pages'} to ${
        nextStatus === 'published' ? 'Published' : 'Draft'
      }.`,
      'success'
    );
    setSelectedIds([]);
  };

  const handleSingleStatusToggle = (page: CMSPageItem) => {
    const nextStatus = page.status === 'published' ? 'draft' : 'published';
    updatePage(page.id, {
      status: nextStatus,
      publishedAt:
        nextStatus === 'published' ? page.publishedAt || new Date().toISOString() : page.publishedAt,
    });
    showToast(
      `"${page.title}" marked as ${nextStatus === 'published' ? 'Published' : 'Draft'}.`,
      'success'
    );
  };

  const openQuickEdit = (page: CMSPageItem) => {
    setEditingPageId(page.id);
    setDraftMetaTitle(page.seo?.metaTitle || '');
    setDraftMetaDescription(page.seo?.metaDescription || '');
    setDraftOgImage(page.seo?.ogImage || '');
    setDraftStatus(page.status);
  };

  const saveQuickEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPageId) return;
    const target = pages.find((p) => p.id === editingPageId);
    if (!target) return;

    const cleanOg = draftOgImage.trim()
      ? sanitizeSafeUrl(draftOgImage.trim(), '/images/viztr/hero-pavilion.jpg')
      : '';

    updatePage(target.id, {
      status: draftStatus,
      publishedAt:
        draftStatus === 'published'
          ? target.publishedAt || new Date().toISOString()
          : target.publishedAt,
      seo: {
        ...target.seo,
        metaTitle: draftMetaTitle.trim(),
        metaDescription: draftMetaDescription.trim(),
        ogImage: cleanOg,
      },
    });
    showToast(`Saved SEO metadata for "${target.title}".`, 'success');
    setEditingPageId(null);
  };

  const handleSyncToServer = async () => {
    setSyncing(true);
    try {
      const state = useCMSStore.getState();
      const res = await fetch('/api/cms/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          pages: state.pages,
        }),
      });
      if (res.ok) {
        showToast('Synced CMS page statuses & SEO metadata to server.', 'success');
      } else {
        const body = await res.json().catch(() => ({}));
        showToast(
          typeof body?.error === 'string'
            ? `${body.error} — changes remain saved locally.`
            : 'Saved locally. Sign in as Admin to sync to server.',
          'info'
        );
      }
    } catch {
      showToast('Saved locally. Server sync unavailable right now.', 'info');
    } finally {
      setSyncing(false);
    }
  };

  const editingPage = useMemo(
    () => pages.find((p) => p.id === editingPageId) || null,
    [pages, editingPageId]
  );

  return (
    <div className="space-y-5" id="cms-pages-metadata-view">
      {/* Toolbar: Search, Filter Tabs, Bulk Actions, Sync */}
      <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#929BA4]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, slug, meta, or OG image..."
                aria-label="Search CMS pages"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm text-[#F3F0E9] placeholder-[#6C7680] focus:outline-none focus:border-[#63D7E8]"
              />
            </div>

            {/* Status Filter Segmented Controls */}
            <div
              role="tablist"
              aria-label="Filter pages by publication status"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090d16] border border-white/10 w-fit"
            >
              {(
                [
                  { id: 'all', label: `All (${mounted ? counts.all : 6})` },
                  { id: 'published', label: `Published (${mounted ? counts.published : 6})` },
                  { id: 'draft', label: `Draft (${mounted ? counts.draft : 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? 'bg-[#63D7E8] text-[#090d16]'
                      : 'text-[#929BA4] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bulk Status Toggling & Sync Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono tabular-nums text-[#929BA4] px-2">
              {selectedIds.length} selected
            </span>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkStatus('published')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Publish Selected{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkStatus('draft')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-amber-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>
                Set to Draft{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
              </span>
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-2 rounded-xl border border-white/10 bg-[#090d16] hover:border-white/25 text-xs text-[#929BA4] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncToServer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#63D7E8] hover:bg-[#82E2F0] disabled:opacity-60 text-[#090d16] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {syncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{syncing ? 'Syncing...' : 'Sync Changes'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Pages SEO & Status Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[#090d16]/70 text-[11px] font-mono uppercase tracking-wider text-[#929BA4]">
                <th className="py-3.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someFilteredSelected;
                    }}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Select all visible CMS pages"
                    className="w-4 h-4 rounded border-white/25 bg-[#090d16] text-[#63D7E8] focus:ring-[#63D7E8] cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-3 min-w-[200px]">Page &amp; Route</th>
                <th className="py-3.5 px-3 min-w-[230px]">Meta Title</th>
                <th className="py-3.5 px-3 min-w-[260px]">Meta Description</th>
                <th className="py-3.5 px-3 min-w-[210px]">OG Image</th>
                <th className="py-3.5 px-3 min-w-[270px]">SEO Preview</th>
                <th className="py-3.5 px-3 min-w-[130px]">Status</th>
                <th className="py-3.5 pl-3 pr-4 text-right min-w-[90px]">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/10 text-sm">
              {!mounted ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="h-[76px]">
                    <td className="pl-4 pr-2">
                      <div className="w-4 h-4 rounded bg-white/10 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-4 w-36 rounded bg-white/10 animate-pulse" />
                      <div className="h-3 w-20 rounded bg-white/5 mt-2 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-4 w-48 rounded bg-white/10 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-4 w-56 rounded bg-white/10 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="w-28 aspect-[16/9] rounded-lg bg-white/10 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-16 w-56 rounded-xl bg-white/10 animate-pulse" />
                    </td>
                    <td className="px-3">
                      <div className="h-7 w-24 rounded-lg bg-white/10 animate-pulse" />
                    </td>
                    <td className="pl-3 pr-4" />
                  </tr>
                ))
              ) : filteredPages.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 px-6 text-center">
                    <div className="max-w-md mx-auto space-y-3">
                      <Globe className="w-8 h-8 text-[#63D7E8]/60 mx-auto" />
                      <div className="font-display text-base font-semibold text-white">
                        No CMS pages match the current filter
                      </div>
                      <p className="text-xs text-[#929BA4]">
                        Try clearing your search query or switching back to all publication
                        statuses.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#63D7E8] text-[#090d16] text-xs font-bold cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPages.map((page) => {
                  const isSelected = selectedSet.has(page.id);
                  const metaTitle = page.seo?.metaTitle || '';
                  const metaDesc = page.seo?.metaDescription || '';
                  const titleHealth = describeMetaLength(metaTitle.length, 45, 65);
                  const descHealth = describeMetaLength(metaDesc.length, 110, 165);
                  const titleLimitState = getLimitIndicatorState(metaTitle.length, 60);
                  const descLimitState = getLimitIndicatorState(metaDesc.length, 160);
                  const previewTitle =
                    metaTitle.length > 60
                      ? `${metaTitle.slice(0, 57)}...`
                      : metaTitle || page.title;
                  const previewDesc =
                    metaDesc.length > 160
                      ? `${metaDesc.slice(0, 157)}...`
                      : metaDesc || page.contentSummary || 'No meta description configured.';
                  const rawOgImage = page.seo?.ogImage || '';
                  const resolvedOgImage = rawOgImage
                    ? sanitizeSafeUrl(rawOgImage, buildFallbackOgUrl(page))
                    : buildFallbackOgUrl(page);

                  return (
                    <tr
                      key={page.id}
                      data-page-id={page.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#63D7E8]/[0.06]' : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRowSelection(page.id)}
                          aria-label={`Select ${page.title}`}
                          className="mt-1 w-4 h-4 rounded border-white/25 bg-[#090d16] text-[#63D7E8] focus:ring-[#63D7E8] cursor-pointer"
                        />
                      </td>

                      {/* Page & Route */}
                      <td className="py-3.5 px-3 align-top">
                        <div className="font-display font-semibold text-white text-sm leading-snug">
                          {page.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs font-mono text-[#63D7E8]">
                          <span>{page.slug}</span>
                          <Link
                            href={sanitizeSafeUrl(page.slug, '/')}
                            target="_blank"
                            aria-label={`Open ${page.title} in new tab`}
                            className="text-[#929BA4] hover:text-[#63D7E8] transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#929BA4] tabular-nums">
                          <span>{page.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{page.viewCount.toLocaleString()} views</span>
                        </div>
                      </td>

                      {/* Meta Title */}
                      <td className="py-3.5 px-3 align-top max-w-[290px]">
                        <div
                          className={`text-xs sm:text-[13px] leading-relaxed ${
                            metaTitle ? 'text-[#F3F0E9]' : 'text-rose-400 italic'
                          }`}
                        >
                          {metaTitle || 'No meta title configured'}
                        </div>
                        <div className={`mt-1 text-[11px] font-mono tabular-nums ${titleHealth.toneClass}`}>
                          {titleHealth.label}
                        </div>
                      </td>

                      {/* Meta Description */}
                      <td className="py-3.5 px-3 align-top max-w-[340px]">
                        <p
                          title={metaDesc || undefined}
                          className={`text-xs leading-relaxed line-clamp-2 ${
                            metaDesc ? 'text-[#D5DDE3]' : 'text-rose-400 italic'
                          }`}
                        >
                          {metaDesc || 'No meta description configured'}
                        </p>
                        <div className={`mt-1 text-[11px] font-mono tabular-nums ${descHealth.toneClass}`}>
                          {descHealth.label}
                        </div>
                      </td>

                      {/* OG Image */}
                      <td className="py-3.5 px-3 align-top">
                        <div className="flex items-center gap-3">
                          <OgThumbnail
                            src={resolvedOgImage}
                            alt={`OpenGraph image for ${page.title}`}
                          />
                          <div className="min-w-0 max-w-[140px]">
                            <div
                              title={rawOgImage || 'Dynamic /api/og card'}
                              className="text-[11px] font-mono text-[#D5DDE3] truncate"
                            >
                              {rawOgImage || 'Dynamic /api/og'}
                            </div>
                            <div className="text-[10px] font-mono text-[#929BA4] mt-0.5 tabular-nums">
                              1200 × 630
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* SEO Preview */}
                      <td className="py-3.5 px-3 align-top max-w-[300px]">
                        <div
                          data-seo-preview={page.id}
                          className="rounded-xl border border-white/10 bg-[#090d16]/85 p-3 space-y-2.5"
                        >
                          <div className="space-y-0.5">
                            <div className="text-[10px] font-mono text-emerald-400/90 truncate">
                              https://viztr.studio{page.slug === '/' ? '' : page.slug}
                            </div>
                            <div className="text-xs font-semibold text-[#63D7E8] leading-snug truncate">
                              {previewTitle}
                            </div>
                            <p className="text-[11px] text-[#929BA4] leading-snug line-clamp-2">
                              {previewDesc}
                            </p>
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-white/10">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span className="text-[#929BA4]">Title limit</span>
                                <span
                                  data-title-counter={page.id}
                                  className={`font-semibold ${titleLimitState.textClass}`}
                                >
                                  {metaTitle.length}/60
                                  {titleLimitState.exceededBy > 0
                                    ? ` (+${titleLimitState.exceededBy})`
                                    : ''}
                                </span>
                              </div>
                              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-200 ${titleLimitState.barClass}`}
                                  style={{ width: `${titleLimitState.percent}%` }}
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span className="text-[#929BA4]">Desc limit</span>
                                <span
                                  data-desc-counter={page.id}
                                  className={`font-semibold ${descLimitState.textClass}`}
                                >
                                  {metaDesc.length}/160
                                  {descLimitState.exceededBy > 0
                                    ? ` (+${descLimitState.exceededBy})`
                                    : ''}
                                </span>
                              </div>
                              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-200 ${descLimitState.barClass}`}
                                  style={{ width: `${descLimitState.percent}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-3.5 px-3 align-top">
                        <button
                          type="button"
                          onClick={() => handleSingleStatusToggle(page)}
                          aria-label={`Toggle status for ${page.title} (currently ${page.status})`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            page.status === 'published'
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                          }`}
                        >
                          {page.status === 'published' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <FileEdit className="w-3.5 h-3.5" />
                          )}
                          <span>{page.status === 'published' ? 'Published' : 'Draft'}</span>
                        </button>
                      </td>

                      {/* Row Actions */}
                      <td className="py-3.5 pl-3 pr-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => openQuickEdit(page)}
                          aria-label={`Edit SEO metadata for ${page.title}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-[#090d16] hover:border-[#63D7E8]/60 text-xs font-medium text-[#D5DDE3] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#63D7E8]" />
                          <span>Edit SEO</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Metadata & OG Image Editor Modal */}
      {editingPage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit SEO Metadata for ${editingPage.title}`}
          onClick={() => setEditingPageId(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveQuickEdit}
            className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0d1424] text-[#F3F0E9] shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#63D7E8]">
                  {editingPage.slug}
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  Edit Metadata &amp; OG Image · {editingPage.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingPageId(null)}
                aria-label="Close SEO editor"
                className="w-9 h-9 rounded-lg border border-white/10 bg-[#090d16] text-[#929BA4] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="edit-meta-title" className="font-medium text-[#D5DDE3]">
                    Meta Title
                  </label>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      getLimitIndicatorState(draftMetaTitle.length, 60).textClass
                    }`}
                  >
                    {draftMetaTitle.length} / 60 chars
                    {draftMetaTitle.length > 60 ? ` (+${draftMetaTitle.length - 60})` : ''}
                  </span>
                </div>
                <input
                  id="edit-meta-title"
                  type="text"
                  value={draftMetaTitle}
                  onChange={(e) => setDraftMetaTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#63D7E8]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="edit-meta-desc" className="font-medium text-[#D5DDE3]">
                    Meta Description
                  </label>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      getLimitIndicatorState(draftMetaDescription.length, 160).textClass
                    }`}
                  >
                    {draftMetaDescription.length} / 160 chars
                    {draftMetaDescription.length > 160
                      ? ` (+${draftMetaDescription.length - 160})`
                      : ''}
                  </span>
                </div>
                <textarea
                  id="edit-meta-desc"
                  rows={3}
                  value={draftMetaDescription}
                  onChange={(e) => setDraftMetaDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090d16] border border-white/10 text-sm text-white focus:outline-none focus:border-[#63D7E8]"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-og-image" className="text-xs font-medium text-[#D5DDE3] block">
                  OG Image URL (1200 × 630)
                </label>
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  <OgThumbnail
                    src={
                      draftOgImage.trim()
                        ? sanitizeSafeUrl(draftOgImage.trim(), buildFallbackOgUrl(editingPage))
                        : buildFallbackOgUrl(editingPage)
                    }
                    alt="OG preview"
                  />
                  <div className="flex-1 w-full space-y-2">
                    <input
                      id="edit-og-image"
                      type="text"
                      value={draftOgImage}
                      onChange={(e) => setDraftOgImage(e.target.value)}
                      placeholder="/images/viztr/hero-pavilion.jpg"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#090d16] border border-white/10 text-xs font-mono text-[#63D7E8] focus:outline-none focus:border-[#63D7E8]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_OG_PRESETS.map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => setDraftOgImage(preset.url)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            draftOgImage === preset.url
                              ? 'border-[#63D7E8] bg-[#63D7E8]/15 text-[#63D7E8]'
                              : 'border-white/10 bg-[#090d16] text-[#929BA4] hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <span className="text-xs font-medium text-[#D5DDE3] block">
                  Publication Status
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090d16] border border-white/10">
                  {(['published', 'draft'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDraftStatus(st)}
                      className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        draftStatus === st
                          ? st === 'published'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'text-[#929BA4] hover:text-white border border-transparent'
                      }`}
                    >
                      {st === 'published' ? 'Published' : 'Draft'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/10 bg-[#090d16]/70 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingPageId(null)}
                className="px-4 py-2 rounded-xl border border-white/10 bg-[#0d1424] text-xs font-semibold text-[#D5DDE3] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#63D7E8] hover:bg-[#82E2F0] text-[#090d16] text-xs font-bold cursor-pointer"
              >
                Save Metadata
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
