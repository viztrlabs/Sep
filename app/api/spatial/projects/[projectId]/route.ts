export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator } from '@/lib/spatial/api-auth';
import {
  createProjectMilestone,
  deleteProjectMilestone,
  getSpatialProjectById,
  updateTrackSettings,
} from '@/lib/spatial/project-registry';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType, type TrackVisibility } from '@/lib/spatial/types';

const VALID_VISIBILITIES: TrackVisibility[] = ['public', 'client_only', 'private'];

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-project-detail', 120, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  const { projectId } = await context.params;
  const project = await getSpatialProjectById(projectId);
  if (!project) {
    return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, project });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-project-mutate', 60, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'updateTrack');

    if (action === 'createMilestone') {
      const label = sanitizeString(body.label, 120);
      if (!label) {
        return NextResponse.json({ success: false, error: 'Milestone label is required.' }, { status: 400 });
      }
      const project = await createProjectMilestone({
        projectId,
        label,
        actor: auth.actorName,
      });
      return NextResponse.json({ success: true, project });
    }

    if (action === 'deleteMilestone') {
      const milestoneId = sanitizeString(body.milestoneId, 80);
      if (!milestoneId) {
        return NextResponse.json({ success: false, error: 'milestoneId is required.' }, { status: 400 });
      }
      const project = await deleteProjectMilestone({
        projectId,
        milestoneId,
        actor: auth.actorName,
      });
      return NextResponse.json({ success: true, project });
    }

    // Default: update track visibility / access code / slug
    const serviceType = body.serviceType as SpatialServiceType;
    if (!(SPATIAL_SERVICE_ORDER as string[]).includes(serviceType)) {
      return NextResponse.json({ success: false, error: 'Valid serviceType is required.' }, { status: 400 });
    }

    const visibility = VALID_VISIBILITIES.includes(body.visibility) ? body.visibility : undefined;
    const accessCode = typeof body.accessCode === 'string' ? sanitizeString(body.accessCode, 40) : undefined;
    const canonicalSlug =
      typeof body.canonicalSlug === 'string' ? sanitizeString(body.canonicalSlug, 80) : undefined;

    const project = await updateTrackSettings({
      projectId,
      serviceType,
      visibility,
      accessCode,
      enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      canonicalSlug,
      actor: auth.actorName,
    });

    return NextResponse.json({ success: true, project });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unable to update project' },
      { status: 400 }
    );
  }
}
