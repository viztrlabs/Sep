export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator } from '@/lib/spatial/api-auth';
import {
  deleteSpatialRelease,
  getSpatialProjectById,
  switchActiveRelease,
  updateReleaseEntryOrNotes,
} from '@/lib/spatial/project-registry';
import { verifySpatialEntryExists } from '@/lib/storage/dual-storage';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType, type TrackVisibility } from '@/lib/spatial/types';

function isValidServiceType(v: unknown): v is SpatialServiceType {
  return typeof v === 'string' && (SPATIAL_SERVICE_ORDER as string[]).includes(v);
}

const VALID_VISIBILITIES: TrackVisibility[] = ['public', 'client_only', 'private'];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; releaseId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-releases-mutate', 60, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId, releaseId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const serviceType = body.serviceType;

    if (!isValidServiceType(serviceType)) {
      return NextResponse.json({ success: false, error: 'Valid serviceType is required.' }, { status: 400 });
    }

    const action = String(body.action || 'update');

    if (action === 'promote' || action === 'rollback') {
      const result = await switchActiveRelease({
        projectId,
        serviceType,
        releaseId,
        mode: action,
        actor: auth.actorName,
      });
      return NextResponse.json({ success: true, project: result.project, release: result.release });
    }

    if (action === 'verifyHealth') {
      const project = await getSpatialProjectById(projectId);
      const release = project?.tracks[serviceType]?.releases.find((r) => r.id === releaseId);
      if (!release) {
        return NextResponse.json({ success: false, error: 'Release not found.' }, { status: 404 });
      }
      const health = await verifySpatialEntryExists(
        release.storageProvider,
        release.storagePrefix,
        release.entryFile,
        release.publicEntryUrl
      );
      return NextResponse.json({ success: true, health });
    }

    const visibility = VALID_VISIBILITIES.includes(body.visibility) ? body.visibility : undefined;
    const entryFile = typeof body.entryFile === 'string' ? sanitizeString(body.entryFile, 200) : undefined;
    const releaseNotes =
      typeof body.releaseNotes === 'string' ? sanitizeString(body.releaseNotes, 400) : undefined;

    const updated = await updateReleaseEntryOrNotes({
      projectId,
      serviceType,
      releaseId,
      entryFile,
      releaseNotes,
      visibility,
      actor: auth.actorName,
    });
    return NextResponse.json({ success: true, project: updated.project, release: updated.release });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unable to update release' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; releaseId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-releases-delete', 30, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId, releaseId } = await context.params;
    const serviceType = req.nextUrl.searchParams.get('serviceType');
    if (!isValidServiceType(serviceType)) {
      return NextResponse.json({ success: false, error: 'serviceType query parameter required.' }, { status: 400 });
    }

    const result = await deleteSpatialRelease({
      projectId,
      serviceType,
      releaseId,
      actor: auth.actorName,
    });
    return NextResponse.json({ success: true, project: result.project });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to delete release';
    const status = message.includes('currently live') ? 409 : 400;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
