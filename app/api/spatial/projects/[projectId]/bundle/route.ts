export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { enforceRateLimit } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import { getSpatialProjectById } from '@/lib/spatial/project-registry';
import { handleSpatialBundlePost } from '@/lib/spatial/bundle-upload-handler';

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
