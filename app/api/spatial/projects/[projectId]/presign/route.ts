export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit } from '@/lib/api-guard';
import { requireSpatialOperator } from '@/lib/spatial/api-auth';
import { getSpatialProjectById } from '@/lib/spatial/project-registry';
import {
  createSignedSpatialUploadUrl,
  inferSpatialMimeType,
  sanitizeObjectKey,
  type SpatialStorageProviderId,
} from '@/lib/storage/dual-storage';
import { SPATIAL_SERVICE_CATALOG, SPATIAL_SERVICE_ORDER, type SpatialServiceType } from '@/lib/spatial/types';

const VALID_PROVIDERS: SpatialStorageProviderId[] = ['supabase', 's3_r2', 'dual', 'local'];

/**
 * Issues short-lived, path-scoped presigned PUT upload URLs for direct browser-to-cloud
 * uploads of large multi-thousand-tile Pano2VR or spatial bundles.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-presign', 60, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const project = await getSpatialProjectById(projectId);
    if (!project) {
      return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const serviceType = body.serviceType as SpatialServiceType;
    if (!(SPATIAL_SERVICE_ORDER as string[]).includes(serviceType)) {
      return NextResponse.json({ success: false, error: 'Invalid serviceType.' }, { status: 400 });
    }

    const requestedProvider: SpatialStorageProviderId = VALID_PROVIDERS.includes(body.storageProvider)
      ? body.storageProvider
      : project.defaultStorageProvider;

    const files = Array.isArray(body.files) ? body.files : [];
    if (files.length === 0 || files.length > 200) {
      return NextResponse.json(
        { success: false, error: 'Provide between 1 and 200 relative file paths per presign batch.' },
        { status: 400 }
      );
    }

    const track = project.tracks[serviceType];
    const nextVersion =
      Number.isFinite(body.version) && body.version > 0
        ? Math.floor(body.version)
        : (track?.releases.reduce((m, r) => Math.max(m, r.version), 0) || 0) + 1;

    const prefix = `${project.slug}/${serviceType}/v${nextVersion}`;
    const allowedExts = SPATIAL_SERVICE_CATALOG[serviceType].allowedExtensions;

    const signedTargets = [];
    for (const item of files) {
      const rel = sanitizeObjectKey(typeof item === 'string' ? item : String(item?.relativePath || ''));
      if (!rel) {
        return NextResponse.json({ success: false, error: 'Unsafe file path in presign batch.' }, { status: 400 });
      }
      const ext = rel.includes('.') ? rel.slice(rel.lastIndexOf('.')).toLowerCase() : '';
      if (!allowedExts.includes(ext)) {
        return NextResponse.json(
          { success: false, error: `Disallowed extension "${ext}" for ${serviceType}.` },
          { status: 400 }
        );
      }
      const key = `${prefix}/${rel}`;
      const target = await createSignedSpatialUploadUrl(
        requestedProvider,
        key,
        inferSpatialMimeType(rel),
        900
      );
      if (!target) {
        return NextResponse.json({
          success: true,
          mode: 'server_multipart_fallback',
          version: nextVersion,
          storagePrefix: prefix,
          targets: [],
        });
      }
      signedTargets.push({ relativePath: rel, ...target });
    }

    return NextResponse.json({
      success: true,
      mode: 'direct_presigned',
      version: nextVersion,
      storagePrefix: prefix,
      targets: signedTargets,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unable to generate presigned URLs' },
      { status: 500 }
    );
  }
}
