import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { redirect, RedirectType } from 'next/navigation';
import HeadlessSpatialViewer from '@/components/spatial/HeadlessSpatialViewer';
import {
  getBundleManifest,
  listSpatialProjects,
  resolveLiveVirtualTourBySlug,
} from '@/lib/spatial/project-registry';
import type { Pano2VrHotspotLink, Pano2VrParsedNode } from '@/lib/spatial/types';
import type { TourShowcasePayload } from '@/types/tour';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string; viewer?: string; preview?: string; service?: string }>;
}

type HeadlessServiceMode = 'virtual-tour' | 'webxr' | 'webar' | 'vr' | 'vizsplat';

function normalizeHeadlessServiceParam(raw?: string): HeadlessServiceMode {
  const s = (raw || '').trim().toLowerCase();
  if (s === 'vr' || s === 'virtual_reality') return 'vr';
  if (s === 'webxr' || s === 'webxr_3d') return 'webxr';
  if (s === 'webar' || s === 'tabletop_ar') return 'webar';
  if (s === 'vizsplat') return 'vizsplat';
  return 'virtual-tour';
}

function overlaySyncedTourStateOnNodes(
  manifestNodes: Pano2VrParsedNode[],
  syncedTourState: Record<string, unknown> | null | undefined
): {
  nodes: Pano2VrParsedNode[];
  tourSettings?: {
    navigationConfig?: Record<string, unknown>;
    showBrandWatermark?: boolean;
    brandWatermarkLogoUrl?: string;
    floorplanImageUrl?: string;
  };
} {
  if (!syncedTourState || typeof syncedTourState !== 'object') {
    return { nodes: manifestNodes };
  }
  const rawScenes = Array.isArray((syncedTourState as { scenes?: unknown[] }).scenes)
    ? ((syncedTourState as { scenes: Array<Record<string, unknown>> }).scenes)
    : [];
  const tourSettings = (syncedTourState as {
    tourSettings?: {
      navigationConfig?: Record<string, unknown>;
      showBrandWatermark?: boolean;
      brandWatermarkLogoUrl?: string;
      floorplanImageUrl?: string;
    };
  }).tourSettings;

  if (rawScenes.length === 0) {
    return { nodes: manifestNodes, tourSettings };
  }

  const manifestByNodeId = new Map<string, Pano2VrParsedNode>();
  for (const n of manifestNodes) {
    manifestByNodeId.set(n.nodeId, n);
  }

  const mapped: Pano2VrParsedNode[] = rawScenes.map((s, idx) => {
    const panoNodeId = typeof s.panoNodeId === 'string' && s.panoNodeId ? s.panoNodeId : undefined;
    const rawId = typeof s.id === 'string' && s.id ? s.id : `room-${idx + 1}`;
    const matched =
      (panoNodeId ? manifestByNodeId.get(panoNodeId) : undefined) ||
      manifestByNodeId.get(rawId) ||
      manifestByNodeId.get(rawId.replace(/^pano-/, ''));

    const tileSource = s.tileSource as
      | {
          mode?: 'cube_tiles' | 'equirectangular';
          tileUrlTemplate?: string;
          previewUrl?: string;
          levelSize?: number;
          tileSize?: number;
          maxLevel?: number;
        }
      | undefined;
    const equirect =
      (typeof s.url === 'string' && s.url) ||
      (typeof s.imageUrl === 'string' && s.imageUrl) ||
      matched?.previewUrl ||
      '/images/viztr/hero-pavilion.jpg';
    const useCube = Boolean(matched?.tileUrlTemplate || tileSource?.mode === 'cube_tiles');

    const rawHotspots = Array.isArray(s.hotspots) ? (s.hotspots as Array<Record<string, unknown>>) : [];
    const pos = s.position as { x?: number; y?: number } | undefined;
    const fpPin = s.floorplanPin as { fx: number; fy: number } | undefined;

    return {
      nodeId: matched?.nodeId || panoNodeId || rawId,
      title: (typeof s.name === 'string' && s.name.trim()) || matched?.title || rawId,
      yaw: typeof s.initialYaw === 'number' ? -s.initialYaw : (matched?.yaw ?? 0),
      pitch: typeof s.initialPitch === 'number' ? s.initialPitch : (matched?.pitch ?? 0),
      fov: typeof s.initialFov === 'number' ? s.initialFov : (matched?.fov ?? 75),
      northOffset: typeof s.northOffset === 'number' ? s.northOffset : (matched?.northOffset ?? 0),
      floorplanPin:
        fpPin ||
        (pos && typeof pos.x === 'number' && typeof pos.y === 'number'
          ? { fx: pos.x, fy: pos.y }
          : matched?.floorplanPin),
      tileUrlTemplate: useCube
        ? tileSource?.tileUrlTemplate || matched?.tileUrlTemplate
        : '__equirectangular__',
      previewUrl: useCube
        ? tileSource?.previewUrl || matched?.previewUrl
        : equirect,
      thumbnailUrl:
        (typeof s.thumbnailUrl === 'string' && !s.thumbnailUrl.startsWith('blob:')
          ? s.thumbnailUrl
          : undefined) ||
        matched?.thumbnailUrl ||
        equirect,
      levelSize: tileSource?.levelSize ?? matched?.levelSize,
      tileSize: tileSource?.tileSize ?? matched?.tileSize,
      maxLevel: tileSource?.maxLevel ?? matched?.maxLevel,
      hotspots: rawHotspots.map((h, hIdx) => {
        const targetSceneId = typeof h.targetSceneId === 'string' ? h.targetSceneId : '';
        const targetNodeMatch = targetSceneId
          ? manifestByNodeId.get(targetSceneId.replace(/^pano-/, ''))?.nodeId || targetSceneId
          : '';
        const targetService =
          (typeof h.targetService === 'string' && h.targetService) ||
          (typeof h.spatialServiceTarget === 'string' && h.spatialServiceTarget) ||
          undefined;
        const modelUrl = typeof h.modelUrl === 'string' ? h.modelUrl : undefined;
        const rawYaw = typeof h.yaw === 'number' ? h.yaw : 0;
        const rawPitch = typeof h.pitch === 'number' ? h.pitch : 0;
        return {
          id: typeof h.id === 'string' ? h.id : `hs-${hIdx}`,
          targetNodeId: targetNodeMatch,
          yaw: (-rawYaw * 180) / Math.PI,
          pitch: (rawPitch * 180) / Math.PI,
          title:
            (typeof h.title === 'string' && h.title) ||
            (typeof h.label === 'string' && h.label) ||
            undefined,
          description: typeof h.description === 'string' ? h.description : undefined,
          isInfoPin: h.type !== 'navigation' && !targetSceneId && !targetService && !modelUrl,
          ...(targetService
            ? {
                targetService: targetService as Pano2VrHotspotLink['targetService'],
                targetAssetUrl:
                  typeof h.targetAssetUrl === 'string' ? h.targetAssetUrl : undefined,
              }
            : {}),
          ...(modelUrl
            ? {
                modelUrl,
                modelFormat: typeof h.modelFormat === 'string' ? h.modelFormat : undefined,
              }
            : {}),
        };
      }),
    };
  });

  return { nodes: mapped, tourSettings };
}

async function loadTourSafely(slug: string): Promise<TourShowcasePayload | null> {
  try {
    const safeSlug = slug.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(process.cwd(), '.data', 'tours', `${safeSlug}.json`);
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as TourShowcasePayload;
  } catch {
    return null;
  }
}

/**
 * Canonical Public Virtual Tour Entry (`/virtual-tour/[slug]`).
 *
 * Zero-Iframe Direct Delivery Pipeline:
 * 1. Resolves the project's currently promoted Pano2VR release and checks visibility/access code.
 * 2. If client-gated and locked, renders an Obsidian Charcoal access-code prompt.
 * 3. Renders the unified Headless VizTR Three.js/WebXR Viewer (with optional Tour Builder
 *    syncedTourState overlays and ?service= mode), or falls back to raw Pano2VR HTML when requested.
 */
export default async function PublicVirtualTourPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const providedCode = typeof sp?.code === 'string' ? sp.code : null;
  const requestedViewer = typeof sp?.viewer === 'string' ? sp.viewer.toLowerCase() : null;
  const initialService = normalizeHeadlessServiceParam(sp?.service);

  const livePano2Vr = await resolveLiveVirtualTourBySlug(slug, providedCode);
  if (livePano2Vr?.locked) {
    return (
      <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex items-center justify-center px-6">
        <form
          method="GET"
          action={`/virtual-tour/${encodeURIComponent(slug)}`}
          className="w-full max-w-md rounded-xl border border-[#353436] bg-[#201f20] p-6 space-y-4"
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#dbfcff]">
            Client-Only Pano2VR Tour
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-white">
              {livePano2Vr.project.title}
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              Enter your project access code to open the direct full-screen Pano2VR product page.
            </p>
          </div>
          <input
            type="password"
            name="code"
            required
            placeholder="Project access code"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
          />
          {providedCode && (
            <p className="text-xs font-mono text-rose-300">
              Invalid access code. Please verify and try again.
            </p>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer hover:opacity-90"
          >
            Open Direct Pano2VR Tour
          </button>
        </form>
      </main>
    );
  }

  if (livePano2Vr?.redirectUrl) {
    const manifest = await getBundleManifest(livePano2Vr.project.id);
    const syncedOverlay = overlaySyncedTourStateOnNodes(
      manifest?.panoNodes || [],
      livePano2Vr.project.syncedTourState
    );
    const effectiveNodes = syncedOverlay.nodes;
    const useRawHtml =
      requestedViewer === 'raw_html' ||
      manifest?.viewerMode === 'raw_html' ||
      !manifest ||
      effectiveNodes.length === 0;

    if (useRawHtml) {
      redirect(livePano2Vr.redirectUrl, RedirectType.replace);
    }

    const baseUrl = livePano2Vr.redirectUrl.replace(/\/[^/]*$/, '');
    const allProjects = await listSpatialProjects().catch(() => []);
    const relatedSpaces = allProjects
      .filter((p) => p.slug !== livePano2Vr.project.slug && Boolean(p.activeBundle))
      .slice(0, 4)
      .map((p) => ({
        slug: p.slug,
        title: p.title,
        company: p.clientCompany || 'VizTR Spatial Studio',
        thumbnailUrl: p.activeBundle?.bundleReleaseUrl
          ? `${p.activeBundle.bundleReleaseUrl.replace(/\/[^/]*$/, '')}/tiles/node1/cf_0/l_0/c_0/tile_0.webp`
          : '/images/viztr/hero-pavilion.jpg',
      }));

    const allFiles = manifest.files.map((f) => f.relativePath);
    const glbRel = allFiles.find((p) => /\.glb$/i.test(p) && !/mobile/i.test(p)) || allFiles.find((p) => /\.glb$/i.test(p));
    const mobileGlbRel = allFiles.find((p) => /mobile.*\.glb$/i.test(p)) || glbRel;
    const usdzRel = allFiles.find((p) => /\.usdz$/i.test(p));
    const splatRel = allFiles.find((p) => /\.(splat|spz|ply|ksplat)$/i.test(p));
    const cleanBase = baseUrl.replace(/\/+$/, '');

    return (
      <HeadlessSpatialViewer
        projectTitle={livePano2Vr.project.title}
        slug={livePano2Vr.project.slug}
        baseUrl={baseUrl}
        panoNodes={effectiveNodes}
        disabledNodeIds={manifest.disabledNodeIds}
        allowRawHtmlToggle={manifest.allowRawHtmlToggle}
        rawHtmlUrl={livePano2Vr.redirectUrl}
        studioName={livePano2Vr.project.clientCompany || 'VizTR Spatial Studio'}
        relatedSpaces={relatedSpaces}
        initialNavigationConfig={syncedOverlay.tourSettings?.navigationConfig}
        floorplanImageUrl={syncedOverlay.tourSettings?.floorplanImageUrl}
        showBrandWatermark={syncedOverlay.tourSettings?.showBrandWatermark !== false}
        brandWatermarkLogoUrl={syncedOverlay.tourSettings?.brandWatermarkLogoUrl}
        projectAssets={{
          glbUrl: glbRel ? `${cleanBase}/${glbRel.replace(/^\/+/, '')}` : undefined,
          mobileGlbUrl: mobileGlbRel ? `${cleanBase}/${mobileGlbRel.replace(/^\/+/, '')}` : undefined,
          usdzUrl: usdzRel ? `${cleanBase}/${usdzRel.replace(/^\/+/, '')}` : undefined,
          splatUrl: splatRel ? `${cleanBase}/${splatRel.replace(/^\/+/, '')}` : undefined,
        }}
        initialService={initialService}
        isPreviewMode={sp?.preview === '1'}
      />
    );
  }

  const loaded = await loadTourSafely(slug);

  const initialTour: TourShowcasePayload = loaded || {
    id: slug,
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    published: true,
    scenes: [
      {
        id: '01-atrium',
        name: '01 Grand Atrium',
        url: '/images/viztr/hero-pavilion.jpg',
        thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
      },
    ],
    presenter: {
      name: 'Elena Rostova',
      title: 'VizTR Studio Showcase',
      phone: '+44 20 7946 0912',
      email: 'studio@viztr.com',
    },
    floorRings: [],
    mattertags: [],
    measurements: [],
    updatedAt: new Date().toISOString(),
  };

  const parsedNodes: Pano2VrParsedNode[] = (initialTour.scenes || []).map((s, idx) => {
    const raw = s as unknown as {
      id: string;
      name?: string;
      url?: string;
      imageUrl?: string;
      thumbnailUrl?: string;
      initialYaw?: number;
      initialPitch?: number;
      initialFov?: number;
      northOffset?: number;
      floorplanPin?: { fx: number; fy: number };
      position?: { x: number; y: number; z?: number };
      tileSource?: {
        mode?: 'cube_tiles' | 'equirectangular';
        baseUrl?: string;
        tileUrlTemplate?: string;
        previewUrl?: string;
        levelSize?: number;
        tileSize?: number;
        maxLevel?: number;
      };
      hotspots?: Array<{
        id: string;
        type?: string;
        yaw: number;
        pitch: number;
        title?: string;
        label?: string;
        description?: string;
        targetSceneId?: string;
        targetService?: string;
        targetAssetUrl?: string;
        modelUrl?: string;
        modelFormat?: string;
        spatialServiceTarget?: string;
      }>;
    };
    const isCube = raw.tileSource?.mode === 'cube_tiles';
    const equirect = raw.url || raw.imageUrl || '/images/viztr/hero-pavilion.jpg';
    return {
      nodeId: raw.id || `room-${idx + 1}`,
      title: raw.name || `Room ${idx + 1}`,
      yaw: -(raw.initialYaw ?? 0),
      pitch: raw.initialPitch ?? 0,
      fov: raw.initialFov ?? 75,
      northOffset: raw.northOffset ?? 0,
      floorplanPin:
        raw.floorplanPin ||
        (raw.position && typeof raw.position.x === 'number' && typeof raw.position.y === 'number'
          ? { fx: raw.position.x, fy: raw.position.y }
          : undefined),
      tileUrlTemplate: isCube ? raw.tileSource?.tileUrlTemplate : '__equirectangular__',
      previewUrl: isCube ? raw.tileSource?.previewUrl : equirect,
      thumbnailUrl: raw.thumbnailUrl || equirect,
      levelSize: raw.tileSource?.levelSize,
      tileSize: raw.tileSource?.tileSize,
      maxLevel: raw.tileSource?.maxLevel,
      hotspots: (raw.hotspots || []).map((h) => ({
        id: h.id,
        targetNodeId: h.targetSceneId || '',
        yaw: (-h.yaw * 180) / Math.PI,
        pitch: (h.pitch * 180) / Math.PI,
        title: h.title || h.label,
        description: h.description,
        isInfoPin: h.type !== 'navigation' && !h.targetSceneId && !h.targetService && !h.modelUrl,
        ...(h.targetService ? { targetService: h.targetService as Pano2VrHotspotLink['targetService'], targetAssetUrl: h.targetAssetUrl } : {}),
        ...(h.modelUrl ? { modelUrl: h.modelUrl, modelFormat: h.modelFormat, ...(h.spatialServiceTarget ? { targetService: h.spatialServiceTarget as Pano2VrHotspotLink['targetService'] } : {}) } : {}),
      })),
    };
  });

  const tourSettings = (
    loaded as unknown as {
      tourSettings?: {
        navigationConfig?: Record<string, unknown>;
        showBrandWatermark?: boolean;
        brandWatermarkLogoUrl?: string;
        floorplanImageUrl?: string;
      };
    }
  )?.tourSettings;

  return (
    <HeadlessSpatialViewer
      projectTitle={initialTour.title}
      slug={slug}
      baseUrl=""
      panoNodes={parsedNodes}
      allowRawHtmlToggle={false}
      studioName={initialTour.presenter?.title || 'VizTR Spatial Studio'}
      initialNavigationConfig={tourSettings?.navigationConfig}
      floorplanImageUrl={tourSettings?.floorplanImageUrl}
      showBrandWatermark={tourSettings?.showBrandWatermark !== false}
      brandWatermarkLogoUrl={tourSettings?.brandWatermarkLogoUrl}
      initialService={initialService}
      isPreviewMode={sp?.preview === '1'}
    />
  );
}
