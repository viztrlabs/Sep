export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { resolveLiveServiceBySlug } from '@/lib/spatial/project-registry';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType } from '@/lib/spatial/types';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ serviceType: string; slug: string }> }
) {
  try {
    const { serviceType, slug } = await context.params;
    const normalizedService = serviceType.trim().toLowerCase() as SpatialServiceType;

    if (!(SPATIAL_SERVICE_ORDER as string[]).includes(normalizedService)) {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported spatial service type: "${serviceType}".`,
        },
        { status: 400 }
      );
    }

    const code = req.nextUrl.searchParams.get('code');
    const resolved = await resolveLiveServiceBySlug(normalizedService, slug, code);

    if (!resolved) {
      return NextResponse.json(
        {
          success: false,
          error: `No live ${normalizedService} release found for "${slug}".`,
        },
        { status: 404, headers: { 'Cache-Control': 'no-store, must-revalidate' } }
      );
    }

    if (resolved.locked) {
      return NextResponse.json(
        {
          success: false,
          locked: true,
          projectTitle: resolved.project.title,
          error: 'Access code required for this client-only spatial deliverable.',
        },
        { status: 403, headers: { 'Cache-Control': 'no-store, must-revalidate' } }
      );
    }

    const baseDirUrl = resolved.entryUrl.replace(/[^/]+$/, '');
    const usdzEntry = resolved.release.files.find((f) => /\.usdz$/i.test(f.relativePath));
    const glbEntry = resolved.release.files.find((f) => /\.(glb|gltf)$/i.test(f.relativePath));

    return NextResponse.json(
      {
        success: true,
        data: {
          projectId: resolved.project.id,
          projectTitle: resolved.project.title,
          clientCompany: resolved.project.clientCompany,
          slug: resolved.track.canonicalSlug || resolved.project.slug,
          serviceType: normalizedService,
          version: resolved.release.version,
          storageProvider: resolved.release.storageProvider,
          entryUrl: resolved.entryUrl,
          usdzUrl: usdzEntry ? `${baseDirUrl}${usdzEntry.relativePath}` : null,
          glbUrl: glbEntry ? `${baseDirUrl}${glbEntry.relativePath}` : null,
          releaseNotes: resolved.release.releaseNotes,
          promotedAt: resolved.release.promotedAt || resolved.release.createdAt,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, must-revalidate',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to resolve spatial release.',
      },
      { status: 500 }
    );
  }
}
