export const dynamic = 'force-dynamic';

import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  getLocalHostingRoot,
  inferSpatialMimeType,
  sanitizeObjectKey,
} from '@/lib/storage/dual-storage';

/**
 * Direct static hosting route for Pano2VR Web Output bundles and spatial assets
 * stored on the hosting server (`.data/spatial-hosting/...`).
 *
 * Serves `index.html`, `pano.xml`, `pano2vr_player.js`, `skin.js`, and `tiles/...`
 * directly as top-level resources with zero iframes and strict path sanitization.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await context.params;
    if (!Array.isArray(segments) || segments.length === 0) {
      return NextResponse.json({ error: 'Asset path required' }, { status: 400 });
    }

    const decoded = segments.map((s) => decodeURIComponent(s)).join('/');
    const safeKey = sanitizeObjectKey(decoded);
    if (!safeKey) {
      return NextResponse.json({ error: 'Invalid asset path' }, { status: 400 });
    }

    const root = getLocalHostingRoot();
    const absolutePath = path.resolve(root, safeKey);
    if (!absolutePath.startsWith(root + path.sep)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const stat = await fs.stat(absolutePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return NextResponse.json({ error: 'Hosted spatial file not found' }, { status: 404 });
    }

    const data = await fs.readFile(absolutePath);
    const contentType = inferSpatialMimeType(absolutePath);
    const isHtml = contentType.startsWith('text/html');

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(data.length),
        'X-Content-Type-Options': 'nosniff',
        // Immutable cache for versioned tiles/JS/assets; short revalidation for entry HTML
        'Cache-Control': isHtml
          ? 'public, max-age=60, stale-while-revalidate=300'
          : 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to serve spatial asset' },
      { status: 500 }
    );
  }
}
