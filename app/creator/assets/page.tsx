'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Compass,
  Image as ImageIcon,
  Lock,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useDashboardAnalytics } from '@/hooks/use-dashboard-analytics';

type AssetKind = 'all' | '3d' | 'panorama' | 'splat' | 'render';

interface VaultAsset {
  id: string;
  name: string;
  kind: Exclude<AssetKind, 'all'>;
  format: string;
  size: string;
  bucket: 'viztr-private' | 'viztr-public';
  project: string;
  updated: string;
}

const INITIAL_ASSETS: VaultAsset[] = [
  { id: 'ast-01', name: 'nordic-pavilion-v3.glb', kind: '3d', format: 'Draco GLB', size: '24.8 MB', bucket: 'viztr-private', project: 'VIZTR-882', updated: '2h ago' },
  { id: 'ast-02', name: 'monolith-tower-scale.usdz', kind: '3d', format: 'iOS USDZ', size: '19.4 MB', bucket: 'viztr-public', project: 'VIZTR-884', updated: '6h ago' },
  { id: 'ast-03', name: 'atrium-lobby-8k-equirect.jpg', kind: 'panorama', format: '8K 360° JPEG', size: '16.2 MB', bucket: 'viztr-public', project: 'VIZTR-883', updated: '1d ago' },
  { id: 'ast-04', name: 'heritage-courtyard-sh2.spz', kind: 'splat', format: 'Gaussian Splat .SPZ', size: '41.6 MB', bucket: 'viztr-private', project: 'VIZTR-885', updated: '1d ago' },
  { id: 'ast-05', name: 'dusk-exterior-master-01.png', kind: 'render', format: '8K Still Render', size: '32.1 MB', bucket: 'viztr-private', project: 'VIZTR-882', updated: '2d ago' },
];

export default function CreatorAssetsPage() {
  const [assets, setAssets] = useState<VaultAsset[]>(INITIAL_ASSETS);
  const [kindFilter, setKindFilter] = useState<AssetKind>('all');
  const [query, setQuery] = useState('');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useDashboardAnalytics({ role: 'user', activeSection: 'creator-assets' });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (q && !`${a.name} ${a.format} ${a.project} ${a.bucket}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assets, kindFilter, query]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNotice(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('projectId', 'VIZTR-882');
      formData.append('visibility', 'private');

      const res = await fetch('/api/storage', {
        method: 'POST',
        body: formData,
      });

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const inferredKind: Exclude<AssetKind, 'all'> =
        ext === 'splat' || ext === 'ply' || ext === 'spz'
          ? 'splat'
          : ext === 'glb' || ext === 'gltf' || ext === 'usdz'
            ? '3d'
            : ext === 'hdr' || ext === 'exr'
              ? 'panorama'
              : 'render';

      if (res.ok) {
        setAssets((prev) => [
          {
            id: `ast-${Date.now()}`,
            name: file.name,
            kind: inferredKind,
            format: ext.toUpperCase() || 'ASSET',
            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
            bucket: 'viztr-private',
            project: 'VIZTR-882',
            updated: 'Just now',
          },
          ...prev,
        ]);
        setUploadNotice(`Uploaded "${file.name}" to viztr-private with magic-byte validation.`);
      } else if (res.status === 401) {
        setUploadNotice('Sign in to upload files to Supabase Storage (viztr-private).');
      } else {
        const errJson = await res.json().catch(() => null);
        setUploadNotice(errJson?.error || 'Upload rejected by storage policy.');
      }
    } catch {
      setUploadNotice('Unable to reach storage upload service.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8]">
      <header className="border-b border-black/10 dark:border-white/10 bg-white/85 dark:bg-[#161A1E]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/creator"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-500 hover:text-[#14171A] dark:hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Creator Hub
            </Link>
            <span className="text-neutral-400">/</span>
            <span className="text-sm font-display font-semibold">Asset Vault</span>
          </div>

          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] cursor-pointer hover:opacity-90">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading…' : 'Upload Asset'}</span>
            <input
              type="file"
              className="hidden"
              accept=".glb,.gltf,.usdz,.splat,.ply,.spz,.png,.jpg,.jpeg,.webp,.hdr"
              onChange={handleFileSelect}
              disabled={uploading}
            />
          </label>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
              Supabase Storage · viztr-private &amp; viztr-public
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">
              3D, Panorama &amp; VizSplat Asset Vault
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Manage Draco GLB models, USDZ packages, 8K 360° panoramas, Gaussian Splats, and Still Renders.
            </p>
          </div>
          <Link
            href="/creator/publish"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline"
          >
            Open XR Publishing Workbench <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {uploadNotice && (
          <div className="rounded-xl px-4 py-3 text-xs font-mono bg-white dark:bg-[#161A1E] border border-[#0B7A8C]/40 dark:border-[#63D7E8]/40">
            {uploadNotice}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 overflow-x-auto">
            {(
              [
                { key: 'all', label: 'All Assets' },
                { key: '3d', label: '3D Models' },
                { key: 'panorama', label: '360° Tours' },
                { key: 'splat', label: 'VizSplats' },
                { key: 'render', label: 'Still Renders' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setKindFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer whitespace-nowrap ${
                  kindFilter === tab.key
                    ? 'bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] font-semibold'
                    : 'text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename, format, project…"
              className="w-full pl-8 pr-3 py-2 rounded-lg text-xs font-mono bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
            />
          </div>
        </div>

        {/* Asset Table */}
        <div className="rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/10 text-[11px] font-mono text-neutral-500">
                  <th className="py-3 px-5 font-medium">Asset</th>
                  <th className="py-3 px-4 font-medium">Format</th>
                  <th className="py-3 px-4 font-medium">Storage Bucket</th>
                  <th className="py-3 px-4 font-medium">Project</th>
                  <th className="py-3 px-4 font-medium text-right">Size</th>
                  <th className="py-3 px-5 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5 text-xs">
                {filtered.map((asset) => {
                  const Icon =
                    asset.kind === '3d'
                      ? Box
                      : asset.kind === 'panorama'
                        ? Compass
                        : asset.kind === 'splat'
                          ? Sparkles
                          : ImageIcon;
                  return (
                    <tr key={asset.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8] shrink-0" />
                          <span className="font-mono font-semibold">{asset.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-300">
                        {asset.format}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                          {asset.bucket === 'viztr-private' && <Lock className="w-3 h-3 text-amber-500" />}
                          {asset.bucket}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-neutral-500">{asset.project}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">{asset.size}</td>
                      <td className="py-3.5 px-5 text-right font-mono text-neutral-500">{asset.updated}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
