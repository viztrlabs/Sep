'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Box,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSuperAdminStore } from '@/lib/super-admin-store';

interface SplatFleetRecord {
  id: string;
  slug: string;
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  scale: number;
  projectId?: string;
  format: string;
  createdAt: string;
}

export default function GaussianSplatFleet() {
  const superAdmin = useSuperAdminStore();
  const [splats, setSplats] = useState<SplatFleetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [splatUrl, setSplatUrl] = useState('');
  const [colliderUrl, setColliderUrl] = useState('');
  const [scale, setScale] = useState('1');
  const [projectId, setProjectId] = useState('proj_smart_luxury_villa');

  const [embedSplat, setEmbedSplat] = useState<SplatFleetRecord | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [qrSplat, setQrSplat] = useState<SplatFleetRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const splatToggle = superAdmin.featureToggles.find((f) => f.key === 'ENABLE_GAUSSIAN_SPLAT');
  const isBetaEnabled = splatToggle ? splatToggle.enabled : true;

  const loadSplats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/splats', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to load splat fleet');
      }
      setSplats(Array.isArray(data.splats) ? data.splats : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load splat fleet');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSplats();
    if (superAdmin.featureToggles.length === 0) {
      void superAdmin.fetchFeatureToggles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSplats]);

  const handleFileUpload = async (file: File, target: 'splat' | 'collider') => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/splats/upload', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || 'Upload failed');
      }
      if (target === 'splat') {
        setSplatUrl(json.url);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
        }
      } else {
        setColliderUrl(json.url);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !splatUrl.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/splats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          splatUrl: splatUrl.trim(),
          colliderUrl: colliderUrl.trim() || undefined,
          scale: Number(scale) || 1,
          projectId: projectId.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to register splat');
      }
      setTitle('');
      setSplatUrl('');
      setColliderUrl('');
      setScale('1');
      await loadSplats();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to register splat');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/splats?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setSplats((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const openQrModal = async (splat: SplatFleetRecord) => {
    setQrSplat(splat);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://viztr.vercel.app';
    const dataUrl = await QRCode.toDataURL(`${origin}/xr-world/vizsplat/${splat.slug}`, {
      width: 240,
      margin: 2,
    });
    setQrDataUrl(dataUrl);
  };

  const getEmbedSnippet = (slug: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://viztr.vercel.app';
    return `<iframe src="${origin}/xr-world/vizsplat/${slug}" width="100%" height="600" frameborder="0" allowfullscreen allow="xr-spatial-tracking; gyroscope; accelerometer"></iframe>`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#dbfcff] font-bold uppercase">
            <Box className="w-4 h-4" />
            <span>XR REAL-TIME ENGINE · SPARKJS 2.0</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
            Gaussian Splat Engine Fleet
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Ingest `.spz` / `.ply` world models to Supabase `viztr-assets/splats/`, bind `.glb` collision hulls, and dispatch public WebXR showcases.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void superAdmin.toggleFeature('ENABLE_GAUSSIAN_SPLAT')}
            className={`px-3 py-2 rounded-lg border text-xs font-mono font-bold transition-colors cursor-pointer ${
              isBetaEnabled
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-rose-950/60 border-rose-700/60 text-rose-300'
            }`}
          >
            Gaussian Splatting Beta: {isBetaEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => void loadSplats()}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/40 text-xs font-mono text-[#A1A1AA] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs font-mono text-rose-300">
          {error}
        </div>
      )}

      {/* Ingestion & Metadata Registry Form */}
      <form
        onSubmit={handleRegister}
        className="p-5 rounded-2xl bg-[#201f20] border border-[#353436] space-y-4"
      >
        <div className="flex flex-col md:flex-row gap-4">
          <label className="flex-1 flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-[#dbfcff]/40 bg-[#131314] hover:bg-[#131314]/80 cursor-pointer text-center space-y-1">
            <Upload className="w-5 h-5 text-[#dbfcff]" />
            <span className="text-xs font-mono font-bold text-white">
              {uploading ? 'Uploading to viztr-assets/splats/...' : 'Drop or Upload .spz / .ply World Model'}
            </span>
            <span className="text-[10px] font-mono text-[#71717A]">
              Supports SparkJS 2.0 `.spz`, `.ply`, `.splat`, `.sog`
            </span>
            <input
              type="file"
              accept=".spz,.ply,.splat,.sog"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f, 'splat');
              }}
            />
          </label>

          <label className="md:w-72 flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-[#353436] bg-[#131314] hover:border-[#dbfcff]/40 cursor-pointer text-center space-y-1">
            <Upload className="w-4 h-4 text-[#A1A1AA]" />
            <span className="text-xs font-mono text-white">Optional Collision .glb</span>
            <span className="text-[10px] font-mono text-[#71717A]">
              {colliderUrl ? 'Collider attached ✓' : 'Floorplan hull for WebXR snap'}
            </span>
            <input
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f, 'collider');
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Obsidian Atrium)"
            className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
            required
          />
          <input
            type="text"
            value={splatUrl}
            onChange={(e) => setSplatUrl(e.target.value)}
            placeholder="Splat URL (.spz / .ply)"
            className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
            required
          />
          <input
            type="text"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="Project ID (editor_projects)"
            className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
          <div className="flex gap-2">
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={scale}
              onChange={(e) => setScale(e.target.value)}
              placeholder="Scale (1m)"
              className="w-24 px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
            />
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-1 px-3 py-2 rounded-lg bg-[#dbfcff] hover:bg-cyan-300 text-[#090d16] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Register Splat'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Fleet Table */}
      <div className="rounded-2xl bg-[#201f20] border border-[#353436] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#353436] bg-[#131314] text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Format</th>
                <th className="py-3 px-4">Scale</th>
                <th className="py-3 px-4">Project ID</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#353436] text-xs font-mono">
              {splats.map((splat) => (
                <tr key={splat.id} className="hover:bg-[#131314]/60 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-white">{splat.title}</td>
                  <td className="py-3.5 px-4 text-[#A1A1AA]">{splat.slug}</td>
                  <td className="py-3.5 px-4 uppercase text-[#dbfcff]">{splat.format}</td>
                  <td className="py-3.5 px-4 text-white">{splat.scale}x</td>
                  <td className="py-3.5 px-4 text-[#71717A]">{splat.projectId || '—'}</td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/xr-world/vizsplat/${splat.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-[#dbfcff]/10 hover:bg-[#dbfcff]/20 border border-[#dbfcff]/30 text-[#dbfcff] text-[11px] flex items-center gap-1"
                      >
                        <span>Launch</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void openQrModal(splat)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#131314] hover:bg-[#353436] border border-[#353436] text-white text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <QrCode className="w-3 h-3" />
                        <span>QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmbedSplat(splat);
                          setCopiedEmbed(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#131314] hover:bg-[#353436] border border-[#353436] text-[#A1A1AA] hover:text-white text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Code2 className="w-3 h-3" />
                        <span>Embed</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(splat.id)}
                        className="p-1.5 rounded-lg bg-[#131314] hover:bg-rose-950/60 border border-[#353436] text-[#71717A] hover:text-rose-400 cursor-pointer"
                        title="Remove from registry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Embed Modal */}
      {embedSplat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#201f20] border border-[#353436] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-mono font-bold text-white">
                Embed Splat — {embedSplat.title}
              </h3>
              <button
                type="button"
                onClick={() => setEmbedSplat(null)}
                className="p-1.5 rounded-lg bg-[#131314] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-[#131314] border border-[#353436] text-[11px] font-mono text-[#dbfcff] overflow-x-auto whitespace-pre-wrap break-all">
              {getEmbedSnippet(embedSplat.slug)}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(getEmbedSnippet(embedSplat.slug));
                  setCopiedEmbed(true);
                  setTimeout(() => setCopiedEmbed(false), 2000);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#dbfcff] text-[#090d16] text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmbed ? 'Copied!' : 'Copy Snippet'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {qrSplat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#201f20] border border-[#353436] p-5 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-mono font-bold text-white">
                WebXR QR — {qrSplat.title}
              </h3>
              <button
                type="button"
                onClick={() => setQrSplat(null)}
                className="p-1.5 rounded-lg bg-[#131314] text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR code for ${qrSplat.title}`}
                className="mx-auto rounded-xl border border-[#353436]"
              />
            )}
            <p className="text-[11px] font-mono text-[#A1A1AA] break-all">
              /xr-world/vizsplat/{qrSplat.slug}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
