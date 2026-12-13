export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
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

/**
 * Direct HTTP 307 Launch Endpoint (`/api/spatial/launch/[slug]`).
 * Supports `?service=virtual_tour|virtual_reality|webxr|webxr_3d|webar|tabletop_ar|vizsplat`
 * and optional `?code=` for client-only tracks.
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
          bundleKey === 'virtual_tour' &&
          requestedViewer !== 'raw_html' &&
          (requestedViewer === 'headless' || bundleViewerMode !== 'raw_html');

        if (useHeadless) {
          const qs = code ? `?code=${encodeURIComponent(code)}` : '';
          targetUrl = `/virtual-tour/${encodeURIComponent(resolvedBundle.project.slug)}${qs}`;
        } else {
          targetUrl = resolvedBundle.redirectUrl;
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

    if (!targetUrl && !locked && rawService === 'virtual_tour') {
      const vt = await resolveLiveVirtualTourBySlug(slug, code);
      if (vt) {
        locked = Boolean(vt.locked);
        targetUrl = vt.redirectUrl;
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

    const destination = targetUrl.startsWith('http')
      ? targetUrl
      : new URL(targetUrl, req.nextUrl.origin).toString();

    return NextResponse.redirect(destination, {
      status: 307,
      headers: {
        'Cache-Control': 'no-store, must-revalidate',
      },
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
