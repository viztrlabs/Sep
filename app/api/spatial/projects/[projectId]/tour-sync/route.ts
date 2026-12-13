export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import { syncTourStateWithProject } from '@/lib/spatial/project-registry';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireSpatialOperator(req);
  if (auth instanceof Response) return auth;

  try {
    const { projectId } = await context.params;
    const result = await syncTourStateWithProject({ projectId });
    return spatialJson({ success: true, data: result });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to load spatial tour sync.' },
      404
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireSpatialOperator(req);
  if (auth instanceof Response) return auth;

  try {
    const { projectId } = await context.params;
    const body = (await req.json()) as { tourState?: Record<string, unknown> };
    if (!body || typeof body.tourState !== 'object' || !body.tourState) {
      return spatialJson({ success: false, error: 'Missing tourState object.' }, 400);
    }

    const result = await syncTourStateWithProject({
      projectId,
      tourState: body.tourState,
      actorEmail: auth.actorName || undefined,
    });

    return spatialJson({ success: true, data: result });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to sync tour state.' },
      500
    );
  }
}
