export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator } from '@/lib/spatial/api-auth';
import { finalizePresignedSpatialRelease } from '@/lib/spatial/project-registry';
import { MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, validateServiceBundle } from '@/lib/spatial/pano-xml';
import {
  inferSpatialMimeType,
  sanitizeObjectKey,
  type SpatialStorageProviderId,
} from '@/lib/storage/dual-storage';
import {
  SPATIAL_SERVICE_ORDER,
  type SpatialReleaseFileEntry,
  type SpatialServiceType,
} from '@/lib/spatial/types';

const VALID_PROVIDERS: SpatialStorageProviderId[] = ['supabase', 's3_r2', 'dual', 'local'];

/**
 * Commits a direct browser-to-cloud presigned upload batch into an immutable release record.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-releases-finalize', 40, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const body = await req.json().catch(() => ({}));

    const serviceType = body.serviceType as SpatialServiceType;
    if (!(SPATIAL_SERVICE_ORDER as string[]).includes(serviceType)) {
      return NextResponse.json({ success: false, error: 'Invalid serviceType.' }, { status: 400 });
    }

    const storageProvider: SpatialStorageProviderId = VALID_PROVIDERS.includes(body.storageProvider)
      ? body.storageProvider
      : 's3_r2';

    const storagePrefix = sanitizeObjectKey(String(body.storagePrefix || ''));
    const entryFile = sanitizeObjectKey(String(body.entryFile || ''));
    const publicEntryUrl = String(body.publicEntryUrl || '').trim();
    if (!storagePrefix || !entryFile || !publicEntryUrl) {
      return NextResponse.json(
        { success: false, error: 'storagePrefix, entryFile, and publicEntryUrl are required.' },
        { status: 400 }
      );
    }

    const rawFiles = Array.isArray(body.files) ? body.files : [];
    if (rawFiles.length === 0 || rawFiles.length > MAX_BUNDLE_FILES) {
      return NextResponse.json(
        { success: false, error: `Provide between 1 and ${MAX_BUNDLE_FILES} uploaded file entries.` },
        { status: 400 }
      );
    }

    const normalizedFiles: SpatialReleaseFileEntry[] = [];
    let totalBytes = 0;
    for (const item of rawFiles) {
      const rel = sanitizeObjectKey(String(item?.relativePath || ''));
      if (!rel) {
        return NextResponse.json({ success: false, error: 'Unsafe file path in manifest.' }, { status: 400 });
      }
      const sizeBytes = Math.max(0, Number(item?.sizeBytes) || 0);
      totalBytes += sizeBytes;
      if (totalBytes > MAX_BUNDLE_BYTES) {
        return NextResponse.json({ success: false, error: 'Bundle exceeds 2 GB limit.' }, { status: 400 });
      }
      normalizedFiles.push({
        relativePath: rel,
        sizeBytes,
        contentType:
          typeof item?.contentType === 'string' && item.contentType
            ? item.contentType
            : inferSpatialMimeType(rel),
      });
    }

    const validation = validateServiceBundle(
      serviceType,
      normalizedFiles.map((f) => ({ relativePath: f.relativePath, sizeBytes: f.sizeBytes })),
      typeof body.panoXmlContent === 'string' ? body.panoXmlContent : null,
      entryFile
    );

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.errors[0] || 'Manifest validation failed.' },
        { status: 400 }
      );
    }

    const result = await finalizePresignedSpatialRelease({
      projectId,
      serviceType,
      version: Number(body.version) || 0,
      storageProvider,
      storagePrefix,
      entryFile: validation.entryFile || entryFile,
      publicEntryUrl,
      mirrorEntryUrl: typeof body.mirrorEntryUrl === 'string' ? body.mirrorEntryUrl : undefined,
      files: normalizedFiles,
      parsedMetadata: validation.metadata,
      checksumSha256: typeof body.checksumSha256 === 'string' ? body.checksumSha256 : undefined,
      releaseNotes: sanitizeString(body.releaseNotes, 400),
      uploadedBy: auth.actorName,
      autoPromote: Boolean(body.autoPromote),
    });

    return NextResponse.json(
      {
        success: true,
        project: result.project,
        release: result.release,
        warnings: [...validation.warnings, ...result.warnings],
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unable to finalize upload.' },
      { status: 400 }
    );
  }
}
