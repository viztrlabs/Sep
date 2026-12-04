'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Eye,
  Globe,
  Grid3X3,
  Layers,
  List as ListIcon,
  Plus,
  QrCode,
  Search,
  Server,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { TourSummary } from '@/lib/tourCollaboration';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';

const AIFloorplanWizard = dynamic(
  () => import('@/components/editor/AIFloorplanWizard'),
  { ssr: false }
);

const INITIAL_LOCAL_TOURS: TourSummary[] = [
  {
    id: 'tour-obsidian-pavilion',
    slug: 'obsidian-pavilion-tour',
    title: 'The Obsidian Pavilion — 16K 360° Suite',
    subtitle: 'Kyoto · Kengo & Partners Architecture',
    thumbnail_url: '/images/viztr/xr-virtual-tour.jpg',
    scene_count: 8,
    is_live: true,
    access_level: 'public',
    created_at: '2026-03-14T10:00:00Z',
    updated_at: '2026-03-22T14:30:00Z',
  },
  {
    id: 'tour-solarium-penthouse',
    slug: 'solarium-sky-penthouse-tour',
    title: 'Solarium Sky Penthouse — Tribeca',
    subtitle: 'Manhattan · Grand Salon & Cantilever Terrace',
    thumbnail_url: '/images/viztr/hero-pavilion.jpg',
    scene_count: 6,
    is_live: true,
    access_level: 'public',
    created_at: '2026-03-08T09:15:00Z',
    updated_at: '2026-03-20T18:00:00Z',
  },
  {
    id: 'tour-nordic-monolith',
    slug: 'nordic-monolith-spa-tour',
    title: 'Nordic Monolith — Master Suite & Spa',
    subtitle: 'Oslo · Volcanic Stone & Timber Staging',
    thumbnail_url: '/images/viztr/studio-interior.jpg',
    scene_count: 5,
    is_live: false,
    access_level: 'unlisted',
    created_at: '2026-03-01T12:00:00Z',
    updated_at: '2026-03-18T11:45:00Z',
  },
];

export default function TourDashboardPage() {
  const { state } = useFrontendData();
  const [tours, setTours] = useState<TourSummary[]>(INITIAL_LOCAL_TOURS);
  const [serverBacked, setServerBacked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'draft' | 'published'>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTourTitle, setNewTourTitle] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showFloorplanWizard, setShowFloorplanWizard] = useState(false);

  const fallbackFromWorkspace = useMemo<TourSummary[]>(() => {
    const map = new Map<string, TourSummary>();
    for (const seed of INITIAL_LOCAL_TOURS) {
      map.set(seed.id, seed);
    }
    for (const exp of state.experiences) {
      if (exp.serviceKey !== 'virtual-tour') continue;
      if (!map.has(exp.id)) {
        map.set(exp.id, {
          id: exp.id,
          slug: exp.slug,
          title: exp.title,
          subtitle: exp.engine,
          thumbnail_url: exp.thumbnailUrl || '/images/viztr/xr-virtual-tour.jpg',
          scene_count: Math.max(1, exp.config.hotspots.length),
          is_live: exp.status === 'published',
          access_level: exp.status === 'published' ? 'public' : 'unlisted',
          created_at: exp.updatedAt,
          updated_at: exp.updatedAt,
        });
      }
    }
    return Array.from(map.values());
  }, [state.experiences]);

  const fetchTours = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/tours', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { tours?: TourSummary[] };
        if (Array.isArray(data.tours)) {
          setTours(data.tours);
          setServerBacked(true);
          setError(null);
          return;
        }
      }
      // Graceful standalone preview fallback when unauthenticated
      setServerBacked(false);
      setTours(fallbackFromWorkspace);
    } catch {
      setServerBacked(false);
      setTours(fallbackFromWorkspace);
    } finally {
      setLoading(false);
    }
  }, [fallbackFromWorkspace]);

  useEffect(() => {
    fetchTours();
  }, [fetchTours]);

  const handleCreateTour = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTourTitle.trim();
    if (!cleanTitle) return;
    setError(null);

    if (serverBacked) {
      try {
        const res = await fetch('/api/tours', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: cleanTitle }),
        });
        const data = (await res.json().catch(() => null)) as {
          tour?: TourSummary;
          error?: string;
        } | null;
        if (!res.ok) throw new Error(data?.error || 'Could not create tour');
        setNotice(`Created "${cleanTitle}". Open it in the Tour Studio to add 360° nodes.`);
        setNewTourTitle('');
        setShowCreateForm(false);
        await fetchTours();
        return;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to create tour');
        return;
      }
    }

    const now = new Date().toISOString();
    const localSlug =
      cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || `tour-${Date.now().toString(36)}`;
    const localTour: TourSummary = {
      id: `tour-local-${Date.now().toString(36)}`,
      slug: localSlug,
      title: cleanTitle,
      subtitle: 'VizTR Marzipano 360° Tour',
      thumbnail_url: '/images/viztr/xr-virtual-tour.jpg',
      scene_count: 1,
      is_live: false,
      access_level: 'unlisted',
      created_at: now,
      updated_at: now,
    };
    setTours((prev) => [localTour, ...prev]);
    setNewTourTitle('');
    setShowCreateForm(false);
    setNotice(`Created "${cleanTitle}" in workspace preview.`);
  };

  const handleConfirmDelete = async (tour: TourSummary) => {
    setError(null);
    if (serverBacked) {
      try {
        const res = await fetch(`/api/tours?id=${encodeURIComponent(tour.id)}`, {
          method: 'DELETE',
        });
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) throw new Error(data?.error || 'Could not delete tour');
        setPendingDeleteId(null);
        setNotice(`Deleted "${tour.title}".`);
        await fetchTours();
        return;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Delete failed');
        setPendingDeleteId(null);
        return;
      }
    }

    setTours((prev) => prev.filter((item) => item.id !== tour.id));
    setPendingDeleteId(null);
    setNotice(`Removed "${tour.title}".`);
  };

  const handleTogglePublish = async (tour: TourSummary) => {
    setError(null);
    const nextLive = !tour.is_live;

    if (serverBacked) {
      try {
        const res = await fetch(`/api/tours?id=${encodeURIComponent(tour.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            nextLive ? { is_live: true, access_level: 'public' } : { is_live: false }
          ),
        });
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) throw new Error(data?.error || 'Update failed');
        setNotice(
          nextLive
            ? `"${tour.title}" published to /virtual-tour/${tour.slug || tour.id}.`
            : `"${tour.title}" returned to draft.`
        );
        await fetchTours();
        return;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Update failed');
        return;
      }
    }

    setTours((prev) =>
      prev.map((item) =>
        item.id === tour.id
          ? {
              ...item,
              is_live: nextLive,
              access_level: nextLive ? 'public' : 'unlisted',
              updated_at: new Date().toISOString(),
            }
          : item
      )
    );
    setNotice(
      nextLive
        ? `"${tour.title}" published for preview.`
        : `"${tour.title}" returned to draft.`
    );
  };

  const handleDuplicate = async (tour: TourSummary) => {
    setError(null);
    if (serverBacked) {
      try {
        const res = await fetch(`/api/tours?id=${encodeURIComponent(tour.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'duplicate' }),
        });
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) throw new Error(data?.error || 'Duplicate failed');
        setNotice(`Duplicated "${tour.title}".`);
        await fetchTours();
        return;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Duplicate failed');
        return;
      }
    }

    const now = new Date().toISOString();
    const copy: TourSummary = {
      ...tour,
      id: `tour-copy-${Date.now().toString(36)}`,
      slug: `${tour.slug}-copy`,
      title: `${tour.title} (Copy)`,
      is_live: false,
      created_at: now,
      updated_at: now,
    };
    setTours((prev) => [copy, ...prev]);
    setNotice(`Duplicated "${tour.title}".`);
  };

  const handleShare = async (tour: TourSummary) => {
    const url = `${window.location.origin}/virtual-tour/${tour.slug || tour.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(`Copied public tour link: ${url}`);
    } catch {
      setNotice(`Tour link: ${url}`);
    }
  };

  const filteredTours = useMemo(() => {
    return tours.filter((tour) => {
      if (filter === 'published' && !tour.is_live) return false;
      if (filter === 'draft' && tour.is_live) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${tour.title} ${tour.subtitle || ''} ${tour.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tours, filter, search]);

  const publishedCount = tours.filter((t) => t.is_live).length;
  const totalScenes = tours.reduce((sum, t) => sum + (t.scene_count || 0), 0);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-20">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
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
            <span>360° Tour Manager</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                Virtual Tour Library &amp; Publishing Console
              </h1>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
                Create, organize, and publish 16K Marzipano spherical tours with floorplan overlays and shareable client links.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>New 360° Tour</span>
              </button>

              <Link
                href="/xr-world/virtual-tour/editor"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Open Tour Editor</span>
              </Link>

              <Link
                href="/xr-world/virtual-tour/hosting"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <Server className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Hosting</span>
              </Link>
            </div>
          </div>

          {/* SUMMARY METRICS */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-2 text-xs font-mono text-[var(--vz-text-secondary)]">
            <div>
              <span className="text-[var(--vz-text-tertiary)]">Total Tours · </span>
              <span className="font-bold text-[var(--vz-text-primary)] tabular-nums">
                {tours.length}
              </span>
            </div>
            <div>
              <span className="text-[var(--vz-text-tertiary)]">Published · </span>
              <span className="font-bold text-[var(--vz-accent)] tabular-nums">
                {publishedCount}
              </span>
            </div>
            <div>
              <span className="text-[var(--vz-text-tertiary)]">Panorama Nodes · </span>
              <span className="font-bold text-[var(--vz-text-primary)] tabular-nums">
                {totalScenes}
              </span>
            </div>
          </div>
        </header>

        {/* INLINE CREATE TOUR FORM (NO window.prompt) */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateTour}
            className="rounded-xl border border-[var(--vz-accent)]/60 bg-[var(--vz-bg-surface)] p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-4"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="new-tour-title"
                className="block text-xs font-mono text-[var(--vz-accent)]"
              >
                New 360° Tour Title
              </label>
              <input
                id="new-tour-title"
                type="text"
                required
                maxLength={120}
                value={newTourTitle}
                onChange={(e) => setNewTourTitle(e.target.value)}
                placeholder="e.g. Marina Bay Penthouse — Twilight 360° Suite"
                className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-display font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Create Tour</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewTourTitle('');
                }}
                className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg border border-[var(--vz-border)] text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          </form>
        )}

        {/* FEEDBACK BANNERS */}
        {notice && (
          <div
            role="status"
            className="px-4 py-3 rounded-lg border border-[var(--vz-accent)]/40 bg-[var(--vz-bg-surface)] flex items-center justify-between gap-3 text-xs font-mono text-[var(--vz-accent)]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="text-[var(--vz-text-tertiary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg border border-rose-500/40 bg-rose-500/10 flex items-center justify-between gap-3 text-xs font-mono text-rose-400"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* FILTER & SEARCH TOOLBAR */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-none sm:w-72">
              <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tours by title or slug..."
                className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] pl-9 pr-3.5 py-2 text-xs text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
              {(['all', 'published', 'draft'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilter(status)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    filter === status
                      ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] font-semibold'
                      : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFloorplanWizard((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              <span>Floorplan Wizard</span>
            </button>

            <Link
              href="/xr-world/link-generator"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              <span>QR Links</span>
            </Link>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded cursor-pointer ${
                  view === 'grid'
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)]'
                    : 'text-[var(--vz-text-secondary)]'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                aria-label="List view"
                className={`p-1.5 rounded cursor-pointer ${
                  view === 'list'
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)]'
                    : 'text-[var(--vz-text-secondary)]'
                }`}
              >
                <ListIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* FLOORPLAN WIZARD DRAWER */}
        {showFloorplanWizard && (
          <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-4">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--vz-border)]">
              <h2 className="font-display text-sm font-bold">
                2D Floorplan Alignment Wizard
              </h2>
              <button
                type="button"
                onClick={() => setShowFloorplanWizard(false)}
                className="text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
              >
                Close
              </button>
            </div>
            <AIFloorplanWizard
              onCancel={() => setShowFloorplanWizard(false)}
              onGenerate={() => {
                setShowFloorplanWizard(false);
                setNotice('Floorplan geometry generated. Open the Tour Editor to bind panorama nodes.');
              }}
            />
          </div>
        )}

        {/* TOUR LISTING */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-72 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : filteredTours.length === 0 ? (
          <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-12 text-center space-y-4">
            <p className="font-display text-lg font-bold">No matching virtual tours</p>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Create a new 360° tour or adjust your search and status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilter('all');
                setShowCreateForm(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] text-xs font-display font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Tour</span>
            </button>
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTours.map((tour) => (
              <motion.article
                key={tour.id}
                whileHover={{ y: -4 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)]/50 hover:shadow-lg transition-colors duration-200 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full bg-[#0A0D10]">
                    <Image
                      src={tour.thumbnail_url || '/images/viztr/xr-virtual-tour.jpg'}
                      alt={tour.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
                      <span
                        className={
                          tour.is_live ? 'text-emerald-500 font-semibold' : 'text-amber-500 font-semibold'
                        }
                      >
                        {tour.is_live ? 'Published' : 'Draft'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{tour.scene_count} Nodes</span>
                    </p>
                    <h2 className="font-display text-lg font-bold text-[var(--vz-text-primary)] leading-snug">
                      {tour.title}
                    </h2>
                    {tour.subtitle && (
                      <p className="text-xs text-[var(--vz-text-secondary)]">
                        {tour.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[var(--vz-border)] space-y-3">
                  {pendingDeleteId === tour.id ? (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-rose-400 font-medium">Confirm delete?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(tour)}
                          className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2.5 py-1 rounded border border-[var(--vz-border)] text-[var(--vz-text-secondary)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/xr-world/virtual-tour/editor?tourId=${encodeURIComponent(tour.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)]"
                        >
                          <Edit3 className="w-3 h-3 text-[var(--vz-accent)]" />
                          <span>Edit</span>
                        </Link>
                        <Link
                          href={`/virtual-tour/${encodeURIComponent(tour.slug || tour.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)]"
                        >
                          <Eye className="w-3 h-3 text-[var(--vz-accent)]" />
                          <span>View</span>
                        </Link>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(tour)}
                          title={tour.is_live ? 'Unpublish tour' : 'Publish tour'}
                          className="p-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] cursor-pointer"
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShare(tour)}
                          title="Copy public tour URL"
                          className="p-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(tour)}
                          title="Duplicate tour"
                          className="p-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(tour.id)}
                          title="Delete tour"
                          className="p-1.5 rounded-md border border-[var(--vz-border)] hover:border-rose-500 text-[var(--vz-text-secondary)] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--vz-border)] text-xs font-mono text-[var(--vz-text-tertiary)]">
                  <th className="text-left px-5 py-3 font-medium">Tour</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                  <th className="text-right px-5 py-3 font-medium">Nodes</th>
                  <th className="text-right px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--vz-border)]">
                {filteredTours.map((tour) => (
                  <tr key={tour.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--vz-text-primary)]">{tour.title}</p>
                      <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                        /virtual-tour/{tour.slug}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono">
                      <span
                        className={
                          tour.is_live
                            ? 'text-emerald-500 font-semibold'
                            : 'text-amber-500 font-semibold'
                        }
                      >
                        {tour.is_live ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[var(--vz-text-secondary)]">
                      {tour.scene_count}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/xr-world/virtual-tour/editor?tourId=${encodeURIComponent(tour.id)}`}
                          className="text-xs font-medium text-[var(--vz-accent)] hover:underline"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(tour)}
                          className="text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
                        >
                          {tour.is_live ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShare(tour)}
                          className="text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
                        >
                          Copy URL
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}