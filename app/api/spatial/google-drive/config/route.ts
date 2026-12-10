export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { enforceRateLimit } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  getGoogleDriveStatusSummary,
  saveDriveConnectionConfig,
} from '@/lib/spatial/google-drive';

/**
 * GET / POST /api/spatial/google-drive/config
 * Reads or updates the non-secret Shared Drive Folder ID preference and reports
 * server-side Service Account environment readiness (never accepts or stores secrets).
 */
export async function GET(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-drive-config-read', 90, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const status = await getGoogleDriveStatusSummary();
    return spatialJson({
      success: true,
      ...status,
    });
  } catch (err) {
    return spatialJson(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to read Google Drive configuration.',
      },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-drive-config-write', 30, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return spatialJson({ success: false, error: 'Invalid JSON payload.' }, 400);
    }

    const rawFolderId = typeof body.sharedFolderId === 'string' ? body.sharedFolderId : '';
    const saved = await saveDriveConnectionConfig({
      sharedFolderId: rawFolderId,
      updatedBy: auth.actorName,
    });
    const status = await getGoogleDriveStatusSummary();

    return spatialJson({
      success: true,
      ...status,
      updatedAt: saved.updatedAt,
    });
  } catch (err) {
    return spatialJson(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to save Shared Drive Folder ID.',
      },
      400
    );
  }
}
