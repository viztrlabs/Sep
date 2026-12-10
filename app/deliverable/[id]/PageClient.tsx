'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';

const ModelCanvas = dynamic(
  () => import('@/components/viewers/ModelViewer').then((m) => m.ModelCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="absolute inset-0 flex items-center justify-center bg-[#0A0D10]">
        <Loader2 className="w-6 h-6 text-[#63D7E8] animate-spin" />
      </div>
    ),
  }
);

interface DeliverableData {
  id: string;
  title: string;
  description: string;
  url: string;
  mime_type: string;
  file_size: number;
  type: string;
  project_name: string;
  created_at: string;
}

function isSafeMediaUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Standard Deliverable';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let size = bytes;
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx++;
  }
  return `${size.toFixed(1)} ${units[idx]}`;
}

function MediaRenderer({ deliverable }: { deliverable: DeliverableData }) {
  const mime = deliverable.mime_type || '';
  const safeUrl = isSafeMediaUrl(deliverable.url) ? deliverable.url : '';

  if (!safeUrl) {
    return (
      <div className="w-full bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-xl p-12 text-center space-y-2">
        <AlertCircle className="w-8 h-8 text-[var(--vz-text-tertiary)] mx-auto" />
        <p className="text-sm text-[var(--vz-text-secondary)]">
          This deliverable link is unavailable for browser preview.
        </p>
      </div>
    );
  }

  if (mime.startsWith('model/') || /\.(glb|gltf)$/i.test(safeUrl)) {
    return (
      <div className="relative w-full h-[60vh] min-h-[400px] bg-[#0A0D10] rounded-xl overflow-hidden border border-[var(--vz-border)]">
        <ModelCanvas
          url={safeUrl}
          rotX={25}
          rotY={45}
          zoom={1}
          renderMode="pbr"
          lighting="sunset"
          showGrid={true}
        />
      </div>
    );
  }

  if (mime.startsWith('video/') || /\.(mp4|webm|ogg)$/i.test(safeUrl)) {
    return (
      <div className="relative w-full bg-[#0A0D10] rounded-xl overflow-hidden border border-[var(--vz-border)]">
        <video
          src={safeUrl}
          controls
          className="w-full max-h-[70vh] mx-auto"
          preload="metadata"
        >
          Your browser does not support video playback.
        </video>
      </div>
    );
  }

  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|flac|aac)$/i.test(safeUrl)) {
    return (
      <div className="w-full bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-xl p-8">
        <audio src={safeUrl} controls className="w-full" preload="metadata" />
      </div>
    );
  }

  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|avif|svg)$/i.test(safeUrl)) {
    return (
      <div className="relative w-full h-[65vh] min-h-[360px] bg-[#0A0D10] rounded-xl overflow-hidden border border-[var(--vz-border)]">
        <Image
          src={safeUrl}
          alt={deliverable.title}
          fill
          sizes="(max-width: 1024px) 100vw, 1024px"
          referrerPolicy="no-referrer"
          className="object-contain p-4"
        />
      </div>
    );
  }

  return (
    <div className="w-full bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-xl p-12 text-center space-y-4">
      <AlertCircle className="w-10 h-10 text-[var(--vz-text-tertiary)] mx-auto" />
      <p className="text-sm text-[var(--vz-text-secondary)]">
        Inline preview is not available for this file format ({mime || 'binary'}).
      </p>
      <a
        href={safeUrl}
        download
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] text-xs font-display font-bold hover:opacity-90 transition-opacity"
      >
        <Download className="w-4 h-4" />
        <span>Download File</span>
      </a>
    </div>
  );
}

export default function DeliverablePage({
  resolvedParams,
}: {
  resolvedParams: { id: string };
}) {
  const { id } = resolvedParams;
  const { state } = useFrontendData();
  const [deliverable, setDeliverable] = useState<DeliverableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/deliverables/public/${encodeURIComponent(id)}`);
        if (!cancelled && res.ok) {
          const data = (await res.json()) as DeliverableData;
          setDeliverable(data);
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to standalone workspace asset lookup
      }

      if (cancelled) return;

      // Standalone local fallback against workspace assets / experiences
      const asset = state.assets.find((a) => a.id === id);
      if (asset) {
        const project = state.projects.find((p) => p.id === asset.projectId);
        const fallbackPreview = project?.heroImage || '/images/viztr/studio-exterior.jpg';
        setDeliverable({
          id: asset.id,
          title: asset.name,
          description: `${asset.classification} · Version ${asset.version} · ${asset.storageBucket}`,
          url: fallbackPreview,
          mime_type: 'image/jpeg',
          file_size: Math.round(asset.sizeMb * 1024 * 1024),
          type: asset.format.toUpperCase(),
          project_name: project?.title || 'VizTR Project',
          created_at: asset.uploadedAt,
        });
        setLoading(false);
        return;
      }

      setError('This deliverable does not exist or is not currently public.');
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, state.assets, state.projects]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 text-[var(--vz-accent)] animate-spin" />
          <span className="text-xs font-mono text-[var(--vz-text-secondary)]">
            Loading deliverable...
          </span>
        </div>
      </main>
    );
  }

  if (error || !deliverable) {
    return (
      <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4 py-24">
        <div className="max-w-md w-full rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-8 text-center space-y-4">
          <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
          <h1 className="text-xl font-display font-bold text-[var(--vz-text-primary)]">
            Deliverable Not Found
          </h1>
          <p className="text-sm text-[var(--vz-text-secondary)]">
            {error || 'This deliverable does not exist or is not public.'}
          </p>
          <div className="pt-2">
            <Link
              href="/app/client"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-contrast)] text-xs font-display font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Client Portal</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const safeUrl = isSafeMediaUrl(deliverable.url) ? deliverable.url : '';

  return (
    <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="space-y-2 border-b border-[var(--vz-border)] pb-6">
          <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span className="text-[var(--vz-accent)] font-semibold">
              {deliverable.type || 'Deliverable'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatFileSize(deliverable.file_size)}</span>
            <span aria-hidden="true">·</span>
            <span>{deliverable.project_name}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            {deliverable.title || 'Untitled Deliverable'}
          </h1>
          {deliverable.description && (
            <p className="text-sm text-[var(--vz-text-secondary)] max-w-2xl">
              {deliverable.description}
            </p>
          )}
        </header>

        <MediaRenderer deliverable={deliverable} />

        {safeUrl && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={safeUrl}
              download
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] text-xs font-display font-bold transition-opacity whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download Deliverable</span>
            </a>
            {safeUrl.startsWith('http') && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-[var(--vz-accent)]" />
                <span>Open Direct File</span>
              </a>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
