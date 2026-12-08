'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import SplatViewport from '@/components/spatial/SplatViewport';
import { useShowcaseTelemetry } from '@/lib/xr/telemetry-client';
import { Loader2, AlertTriangle } from 'lucide-react';

interface PublicSplatRecord {
  slug: string;
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  scale?: number;
  presenter?: { name: string; title?: string };
  featureEnabled?: boolean;
}

const FALLBACK_SPLAT_URL =
  'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat';

export default function VizSplatPublicSlugPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || 'obsidian-pavilion');
  const [record, setRecord] = useState<PublicSplatRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useShowcaseTelemetry({
    slug,
    serviceType: 'SPLAT',
    enabled: Boolean(record && record.featureEnabled !== false),
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Priority 1: Check unified multi-service spatial release registry
        const unifiedRes = await fetch(
          `/api/spatial/resolve/vizsplat/${encodeURIComponent(slug)}`,
          { cache: 'no-store' }
        );
        if (unifiedRes.ok) {
          const unifiedJson = await unifiedRes.json();
          if (!cancelled && unifiedJson?.success && unifiedJson?.data?.entryUrl) {
            setRecord({
              slug,
              title: unifiedJson.data.projectTitle || slug,
              splatUrl: unifiedJson.data.entryUrl,
              scale: 1,
              presenter: {
                name: unifiedJson.data.clientCompany || 'VizTR Studio',
                title: `VizSplat v${unifiedJson.data.version}`,
              },
              featureEnabled: true,
            });
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fall through to legacy splats API
      }

      try {
        const res = await fetch(`/api/splats/${encodeURIComponent(slug)}`, { cache: 'no-store' });
        const json = await res.json();
        if (cancelled) return;
        if (json?.success && json?.data) {
          setRecord(json.data);
        } else {
          setRecord({
            slug,
            title: slug
              .split('-')
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' '),
            splatUrl: FALLBACK_SPLAT_URL,
            scale: 1,
            presenter: { name: 'VizTR Studio', title: 'Spatial 3D Twin' },
            featureEnabled: true,
          });
        }
      } catch {
        if (!cancelled) {
          setRecord({
            slug,
            title: 'Obsidian Pavilion Splat',
            splatUrl: FALLBACK_SPLAT_URL,
            scale: 1,
            presenter: { name: 'VizTR Studio', title: 'Spatial 3D Twin' },
            featureEnabled: true,
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading || !record) {
    return (
      <div className="w-screen h-screen bg-[#090d16] flex items-center justify-center text-white">
        <Loader2 className="w-8 h-8 text-[#63D7E8] animate-spin" />
      </div>
    );
  }

  if (record.featureEnabled === false) {
    return (
      <div className="w-screen h-screen bg-[#090d16] flex flex-col items-center justify-center text-white p-6 text-center space-y-3">
        <AlertTriangle className="w-10 h-10 text-amber-400" />
        <h1 className="text-lg font-bold">Gaussian Splatting Engine Disabled</h1>
        <p className="text-xs font-mono text-[#A1A1AA] max-w-md">
          This spatial viewer is currently paused via the Super Admin Feature Switchboard (`ENABLE_GAUSSIAN_SPLAT`).
        </p>
      </div>
    );
  }

  return (
    <main className="w-screen h-screen overflow-hidden bg-[#090d16]">
      <SplatViewport
        title={record.title}
        splatUrl={record.splatUrl}
        colliderUrl={record.colliderUrl}
        scale={record.scale ?? 1}
        presenter={record.presenter}
      />
    </main>
  );
}
