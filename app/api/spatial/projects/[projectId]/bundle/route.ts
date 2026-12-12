export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  getSpatialProjectById,
  updateBundlePublicSettings,
} from '@/lib/spatial/project-registry';
import { handleSpatialBundlePost } from '@/lib/spatial/bundle-upload-handler';
import {
  SPATIAL_BUNDLE_SERVICE_ORDER,
  type SpatialBundleServiceKey,
  type TrackVisibility,
} from '@/lib/spatial/types';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-bundle-read', 120, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const project = await getSpatialProjectById(projectId);
    if (!project) {
      return spatialJson({ success: false, error: 'Project not found.' }, 404);
    }
    return spatialJson({
      success: true,
      activeBundle: project.activeBundle || null,
      bundleHistory: project.bundleHistory || [],
    });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to load bundle.' },
      500
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  return handleSpatialBundlePost(req, projectId);
}

const VALID_VISIBILITIES: TrackVisibility[] = ['public', 'client_only', 'private'];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-bundle-mutate', 60, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    const canonicalSlug =
      typeof body.canonicalSlug === 'string' ? sanitizeString(body.canonicalSlug, 80) : undefined;
    const visibility = VALID_VISIBILITIES.includes(body.visibility as TrackVisibility)
      ? (body.visibility as TrackVisibility)
      : undefined;
    const accessCode =
      typeof body.accessCode === 'string' ? sanitizeString(body.accessCode, 40) : undefined;
    const bundleReleaseUrl =
      typeof body.bundleReleaseUrl === 'string'
        ? sanitizeString(body.bundleReleaseUrl, 500)
        : undefined;
    const enabledServices = Array.isArray(body.enabledServices)
      ? body.enabledServices.filter((k): k is SpatialBundleServiceKey =>
          (SPATIAL_BUNDLE_SERVICE_ORDER as string[]).includes(String(k))
        )
      : undefined;

    const project = await updateBundlePublicSettings({
      projectId,
      canonicalSlug,
      visibility,
      accessCode,
      bundleReleaseUrl,
      enabledServices,
      actor: auth.actorName,
    });

    return spatialJson({
      success: true,
      project,
      activeBundle: project.activeBundle || null,
    });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to update bundle settings.' },
      500
    );
  }
}
