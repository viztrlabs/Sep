export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { resolveLiveVirtualTourBySlug } from '@/lib/spatial/project-registry';

/**
 * Pure server-side HTTP 307 Temporary Redirect launcher for canonical Pano2VR tours.
 * Zero HTML shell, zero iframes, instant browser redirect straight to hosted index.html.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const code = req.nextUrl.searchParams.get('code');
  const resolved = await resolveLiveVirtualTourBySlug(slug, code);

  if (!resolved) {
    return new NextResponse(null, {
      status: 307,
      headers: {
        Location: `/virtual-tour/${encodeURIComponent(slug)}`,
        'Cache-Control': 'no-store, must-revalidate',
      },
    });
  }

  if (resolved.locked) {
    return new NextResponse(null, {
      status: 307,
      headers: {
        Location: `/virtual-tour/${encodeURIComponent(slug)}?locked=1`,
        'Cache-Control': 'no-store, must-revalidate',
      },
    });
  }

  return new NextResponse(null, {
    status: 307,
    headers: {
      Location: resolved.redirectUrl,
      'Cache-Control': 'no-store, must-revalidate',
    },
  });
}
