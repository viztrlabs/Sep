export const dynamic = 'force-dynamic';

import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';
import {
  inferSpatialMimeType,
  resolveLocalSpatialFile,
  sanitizeObjectKey,
} from '@/lib/storage/dual-storage';

/**
 * Direct static hosting route for Pano2VR Web Output bundles and spatial assets
 * stored under `public/hosted-spatial/...` (with read fallback to legacy `.data/spatial-hosting/...`).
 *
 * Serves `index.html`, `pano.xml`, `pano2vr_player.js`, `skin.js`, `tiles/...`, and binary
 * `models/...` (`.sog`, `.glb`, `.ply`, `.mp4`) directly with HTTP Range support and strict path confinement.
 */
export async function GET(
  req: NextRequest,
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

    const resolved = await resolveLocalSpatialFile(safeKey);
    if (!resolved) {
      return NextResponse.json({ error: 'Hosted spatial file not found' }, { status: 404 });
    }

    const { absolutePath, sizeBytes } = resolved;
    const contentType = inferSpatialMimeType(absolutePath);
    const isHtml = contentType.startsWith('text/html');
    const cacheControl = isHtml
      ? 'public, max-age=60, stale-while-revalidate=300'
      : 'public, max-age=31536000, immutable';

    // Support HTTP Range requests for large binary assets (.mp4, .sog, .glb, .ply)
    const rangeHeader = req.headers.get('range');
    if (rangeHeader && rangeHeader.startsWith('bytes=') && sizeBytes > 0) {
      const [rawStart, rawEnd] = rangeHeader.slice(6).split('-');
      const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
      const end = rawEnd ? Math.min(sizeBytes - 1, Number.parseInt(rawEnd, 10)) : sizeBytes - 1;

      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && end < sizeBytes) {
        const chunkLength = end - start + 1;
        const handle = await fs.open(absolutePath, 'r');
        try {
          const buf = Buffer.allocUnsafe(chunkLength);
          const { bytesRead } = await handle.read(buf, 0, chunkLength, start);
          const slice = bytesRead === chunkLength ? buf : buf.subarray(0, bytesRead);
          return new NextResponse(new Uint8Array(slice), {
            status: 206,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(slice.length),
              'Content-Range': `bytes ${start}-${start + slice.length - 1}/${sizeBytes}`,
              'Accept-Ranges': 'bytes',
              'X-Content-Type-Options': 'nosniff',
              'Cache-Control': cacheControl,
            },
          });
        } finally {
          await handle.close();
        }
      }
    }

    const stream = Readable.toWeb(fsSync.createReadStream(absolutePath)) as ReadableStream;
    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(sizeBytes),
        'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': cacheControl,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to serve spatial asset' },
      { status: 500 }
    );
  }
}
