'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Pencil,
  Code2,
  RefreshCw,
  Layers,
  Plus,
  Copy,
  Check,
  X,
} from 'lucide-react';
import { buildPublicHttpsUrl } from '@/lib/utils/url';

interface TourFleetItem {
  id: string;
  title: string;
  slug: string;
  scenesCount: number;
  hotspotsCount: number;
  presenter: string;
  createdAt: string;
  published: boolean;
  source: 'local' | 'supabase';
}

export default function TourShowcaseFleet() {
  const [tours, setTours] = useState<TourFleetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [embedTour, setEmbedTour] = useState<TourFleetItem | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const loadFleet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tours/fleet', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to load tours fleet');
      }
      setTours(Array.isArray(data.tours) ? data.tours : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load tours fleet');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFleet();
  }, [loadFleet]);

  const getEmbedSnippet = (slug: string) => {
    const embedUrl = buildPublicHttpsUrl(`/virtual-tour/${encodeURIComponent(slug)}`);
    return `<iframe src="${embedUrl}" width="100%" height="600" frameborder="0" allowfullscreen allow="xr-spatial-tracking; gyroscope; accelerometer"></iframe>`;
  };

  const handleCopyEmbed = () => {
    if (!embedTour) return;
    navigator.clipboard.writeText(getEmbedSnippet(embedTour.slug));
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#dbfcff] font-bold uppercase">
            <Layers className="w-4 h-4" />
            <span>XR REAL-TIME ENGINE</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
            Tour Showcase Fleet
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Manage saved 360° virtual tours, launch public showcase viewers, open in the builder, or copy embed snippets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadFleet()}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/40 text-xs font-mono text-[#A1A1AA] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/xr-world/virtual-tour/tour-builder"
            className="px-3.5 py-2 rounded-lg bg-[#dbfcff] hover:bg-cyan-300 text-[#090d16] text-xs font-mono font-bold flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Open Tour Builder</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs font-mono text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-[#201f20] border border-[#353436] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#353436] bg-[#131314] text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Tour Title</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Scenes Count</th>
                <th className="py-3 px-4">Hotspots</th>
                <th className="py-3 px-4">Presenter</th>
                <th className="py-3 px-4">Created At</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#353436] text-xs font-mono">
              {loading && tours.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#71717A]">
                    Loading saved tours...
                  </td>
                </tr>
              ) : tours.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#71717A]">
                    No saved tours found.
                  </td>
                </tr>
              ) : (
                tours.map((tour) => (
                  <tr key={tour.id} className="hover:bg-[#131314]/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{tour.title}</span>
                        {tour.published && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 text-[9px] uppercase">
                            Live
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#A1A1AA]">{tour.slug}</td>
                    <td className="py-3.5 px-4 text-[#dbfcff] font-bold">{tour.scenesCount}</td>
                    <td className="py-3.5 px-4 text-white">{tour.hotspotsCount}</td>
                    <td className="py-3.5 px-4 text-[#A1A1AA]">{tour.presenter}</td>
                    <td className="py-3.5 px-4 text-[#71717A]" suppressHydrationWarning>
                      {new Date(tour.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/virtual-tour/${tour.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-[#dbfcff]/10 hover:bg-[#dbfcff]/20 border border-[#dbfcff]/30 text-[#dbfcff] text-[11px] flex items-center gap-1 transition-colors"
                        >
                          <span>Launch Viewer</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <Link
                          href={`/xr-world/virtual-tour/tour-builder?tour=${encodeURIComponent(tour.slug)}`}
                          className="px-2.5 py-1.5 rounded-lg bg-[#131314] hover:bg-[#353436] border border-[#353436] text-white text-[11px] flex items-center gap-1 transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit in Builder</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setEmbedTour(tour);
                            setCopiedEmbed(false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#131314] hover:bg-[#353436] border border-[#353436] text-[#A1A1AA] hover:text-white text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Code2 className="w-3 h-3" />
                          <span>Embed Code</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {embedTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#201f20] border border-[#353436] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-mono font-bold text-white">
                  Embed Code — {embedTour.title}
                </h3>
                <p className="text-[11px] font-mono text-[#71717A]">
                  Paste this iframe snippet into any external site or CMS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmbedTour(null)}
                className="p-1.5 rounded-lg bg-[#131314] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="p-3 rounded-xl bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#dbfcff] overflow-x-auto whitespace-pre-wrap break-all">
              {getEmbedSnippet(embedTour.slug)}
            </pre>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmbedTour(null)}
                className="px-3 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="px-3.5 py-1.5 rounded-lg bg-[#dbfcff] hover:bg-cyan-300 text-[#090d16] text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmbed ? 'Copied!' : 'Copy Snippet'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
