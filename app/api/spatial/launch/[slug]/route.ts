export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createSafeRedirectResponse } from '@/lib/http/public-origin';
import {
  resolveLiveBundleServiceBySlug,
  resolveLiveServiceBySlug,
  resolveLiveVirtualTourBySlug,
} from '@/lib/spatial/project-registry';
import type { SpatialBundleServiceKey, SpatialServiceType } from '@/lib/spatial/types';

const SERVICE_QUERY_TO_BUNDLE: Record<string, SpatialBundleServiceKey> = {
  virtual_tour: 'virtual_tour',
  virtual_reality: 'virtual_reality',
  vr: 'virtual_reality',
  webxr: 'webxr',
  webxr_3d: 'webxr',
  webar: 'webar',
  tabletop_ar: 'webar',
  vizsplat: 'vizsplat',
};

const SERVICE_QUERY_TO_TRACK: Record<string, SpatialServiceType> = {
  virtual_tour: 'virtual_tour',
  virtual_reality: 'virtual_reality',
  vr: 'virtual_reality',
  webxr: 'webxr_3d',
  webxr_3d: 'webxr_3d',
  webar: 'tabletop_ar',
  tabletop_ar: 'tabletop_ar',
  vizsplat: 'vizsplat',
};

const HEADLESS_SERVICE_PARAM: Record<SpatialBundleServiceKey, string> = {
  virtual_tour: 'virtual-tour',
  virtual_reality: 'vr',
  webxr: 'webxr',
  webar: 'webar',
  vizsplat: 'vizsplat',
};

function appendQueryParam(urlStr: string, key: string, value: string): string {
  const sep = urlStr.includes('?') ? '&' : '?';
  return `${urlStr}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function buildHeadlessTargetPath(
  slug: string,
  bundleKey: SpatialBundleServiceKey,
  code?: string | null
): string {
  const params = new URLSearchParams();
  const svcParam = HEADLESS_SERVICE_PARAM[bundleKey];
  if (svcParam && svcParam !== 'virtual-tour') {
    params.set('service', svcParam);
  }
  if (code) params.set('code', code);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return `/virtual-tour/${encodeURIComponent(slug)}${qs}`;
}

/**
 * Direct HTTP 307 Launch Endpoint (`/api/spatial/launch/[slug]`).
 * Supports `?service=virtual_tour|virtual_reality|webxr|webxr_3d|webar|tabletop_ar|vizsplat`
 * and optional `?code=` for client-only tracks.
 * Resolves external origin via `x-forwarded-host`/`x-forwarded-proto` (or relative Location)
 * so reverse-proxied containers never emit `0.0.0.0:3000`.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const rawService = (req.nextUrl.searchParams.get('service') || 'virtual_tour')
      .trim()
      .toLowerCase();
    const code = req.nextUrl.searchParams.get('code');
    const requestedViewer = req.nextUrl.searchParams.get('viewer')?.trim().toLowerCase();

    const bundleKey = SERVICE_QUERY_TO_BUNDLE[rawService];
    const trackKey = SERVICE_QUERY_TO_TRACK[rawService];

    let targetUrl: string | null = null;
    let locked = false;

    if (bundleKey) {
      const resolvedBundle = await resolveLiveBundleServiceBySlug(bundleKey, slug, code);
      if (resolvedBundle) {
        locked = Boolean(resolvedBundle.locked);
        const bundleViewerMode = resolvedBundle.project.activeBundle?.viewerMode || 'headless';
        const useHeadless =
          requestedViewer !== 'raw_html' &&
          (requestedViewer === 'headless' || bundleViewerMode !== 'raw_html');

        if (useHeadless) {
          targetUrl = buildHeadlessTargetPath(resolvedBundle.project.slug, bundleKey, code);
        } else {
          const svcParam = HEADLESS_SERVICE_PARAM[bundleKey];
          targetUrl =
            svcParam && svcParam !== 'virtual-tour'
              ? appendQueryParam(resolvedBundle.redirectUrl, 'mode', svcParam)
              : resolvedBundle.redirectUrl;
        }
      }
    }

    if (!targetUrl && !locked && trackKey) {
      const resolvedTrack = await resolveLiveServiceBySlug(trackKey, slug, code);
      if (resolvedTrack) {
        locked = Boolean(resolvedTrack.locked);
        targetUrl = resolvedTrack.entryUrl;
      }
    }

    // Unified 5-service fallback: if the project has a live virtual tour release, launch it
    // directly in the requested headless spatial mode (virtual-tour / vr / webxr / webar / vizsplat).
    if (!targetUrl && !locked && bundleKey) {
      const vt = await resolveLiveVirtualTourBySlug(slug, code);
      if (vt) {
        locked = Boolean(vt.locked);
        if (requestedViewer === 'raw_html') {
          const svcParam = HEADLESS_SERVICE_PARAM[bundleKey];
          targetUrl =
            svcParam && svcParam !== 'virtual-tour'
              ? appendQueryParam(vt.redirectUrl, 'mode', svcParam)
              : vt.redirectUrl;
        } else {
          targetUrl = buildHeadlessTargetPath(vt.project.slug, bundleKey, code);
        }
      }
    }

    if (locked) {
      return NextResponse.json(
        {
          success: false,
          locked: true,
          error: 'Access code required for this client-only spatial deliverable.',
        },
        { status: 403, headers: { 'Cache-Control': 'no-store, must-revalidate' } }
      );
    }

    if (!targetUrl) {
      return NextResponse.json(
        {
          success: false,
          error: `No live ${rawService} release found for "${slug}".`,
        },
        { status: 404, headers: { 'Cache-Control': 'no-store, must-revalidate' } }
      );
    }

    return createSafeRedirectResponse(req, targetUrl, 307, {
      'Cache-Control': 'no-store, must-revalidate',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to resolve spatial launch target.',
      },
      { status: 500 }
    );
  }
}
