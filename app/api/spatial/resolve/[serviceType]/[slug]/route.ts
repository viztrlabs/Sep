export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit } from '@/lib/api-guard';
import { resolveLiveServiceBySlug } from '@/lib/spatial/project-registry';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType } from '@/lib/spatial/types';

/**
 * Public resolver for canonical direct-route spatial pages:
 * GET /api/spatial/resolve/[serviceType]/[slug]?code=...
 * Returns ONLY published release metadata (never private drafts or storage secrets).
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ serviceType: string; slug: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-public-resolve', 180, 60_000);
  if (rl) return rl;

  const { serviceType, slug } = await context.params;
  if (!(SPATIAL_SERVICE_ORDER as string[]).includes(serviceType)) {
    return NextResponse.json({ success: false, error: 'Unknown spatial serviceType' }, { status: 400 });
  }

  const code = req.nextUrl.searchParams.get('code');
  const resolved = await resolveLiveServiceBySlug(serviceType as SpatialServiceType, slug, code);
  if (!resolved) {
    return NextResponse.json({ success: false, error: 'No published release found' }, { status: 404 });
  }

  if (resolved.locked) {
    return NextResponse.json(
      {
        success: false,
        locked: true,
        projectTitle: resolved.project.title,
        error: 'Client access code required for this experience.',
      },
      { status: 403 }
    );
  }

  const { project, release, entryUrl } = resolved;
  // Derive companion USDZ / GLB URLs for Tabletop AR if present
  const basePrefix = entryUrl.slice(0, entryUrl.lastIndexOf('/') + 1);
  const usdzFile = release.files.find((f) => f.relativePath.toLowerCase().endsWith('.usdz'));
  const glbFile = release.files.find((f) => /\.(glb|gltf)$/i.test(f.relativePath));

  return NextResponse.json({
    success: true,
    data: {
      projectId: project.id,
      projectTitle: project.title,
      clientCompany: project.clientCompany,
      slug: resolved.track.canonicalSlug,
      serviceType,
      version: release.version,
      storageProvider: release.storageProvider,
      entryUrl,
      mirrorEntryUrl: release.mirrorEntryUrl || null,
      usdzUrl: usdzFile ? `${basePrefix}${usdzFile.relativePath}` : null,
      glbUrl: glbFile ? `${basePrefix}${glbFile.relativePath}` : null,
      releaseNotes: release.releaseNotes,
      parsedMetadata: release.parsedMetadata,
      promotedAt: release.promotedAt || release.createdAt,
    },
  });
}
