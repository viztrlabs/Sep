export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import { createSpatialProject, listSpatialProjects } from '@/lib/spatial/project-registry';
import { readDriveConnectionConfig } from '@/lib/spatial/google-drive';
import { getStorageProviderStatus, type SpatialStorageProviderId } from '@/lib/storage/dual-storage';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType } from '@/lib/spatial/types';

const VALID_PROVIDERS: SpatialStorageProviderId[] = [
  'supabase',
  's3_r2',
  'dual',
  'local',
  'google_drive',
];

export async function GET(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-projects-read', 120, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const [projects, driveCfg] = await Promise.all([
      listSpatialProjects(),
      readDriveConnectionConfig(),
    ]);
    const storage = getStorageProviderStatus();
    if (driveCfg.sharedFolderId) {
      storage.google_drive.sharedFolderId = driveCfg.sharedFolderId;
    }
    return spatialJson({
      success: true,
      projects,
      storage,
    });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to load spatial projects' },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-projects-write', 30, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const body = await req.json().catch(() => ({}));
    const title = sanitizeString(body.title, 120);
    if (!title) {
      return spatialJson({ success: false, error: 'Project title is required.' }, 400);
    }

    const slug = sanitizeString(body.slug, 80) || undefined;
    const clientName = sanitizeString(body.clientName, 100) || undefined;
    const clientCompany = sanitizeString(body.clientCompany, 120) || undefined;
    const defaultStorageProvider: SpatialStorageProviderId | undefined = VALID_PROVIDERS.includes(
      body.defaultStorageProvider
    )
      ? body.defaultStorageProvider
      : undefined;

    const enabledServices = Array.isArray(body.enabledServices)
      ? (body.enabledServices.filter((s: unknown): s is SpatialServiceType =>
          typeof s === 'string' && (SPATIAL_SERVICE_ORDER as string[]).includes(s)
        ) as SpatialServiceType[])
      : undefined;

    const project = await createSpatialProject({
      title,
      slug,
      clientName,
      clientCompany,
      defaultStorageProvider,
      enabledServices,
      actor: auth.actorName,
    });

    return spatialJson({ success: true, project }, 201);
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Unable to create project' },
      500
    );
  }
}
