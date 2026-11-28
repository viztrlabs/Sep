export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  requireAuth,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import {
  ALLOWED_ASSET_KINDS,
  ALLOWED_STORAGE_BUCKETS,
  createSignedAssetUpload,
  type AllowedAssetKind,
  type SegregatedBucket,
} from '@/lib/backend/supabase-storage';

/**
 * POST /api/backend/storage/sign-upload
 * Generates a short-lived server-signed Supabase Storage upload URL inside segregated
 * private buckets (viztr-masters, viztr-derivatives, viztr-tours) with strict path confinement.
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  const rateLimited = enforceRateLimit(req, 'backend:storage:sign-upload', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const bucket = sanitizeString(body.bucket, 40) as SegregatedBucket;
  const projectId = sanitizeString(body.projectId, 80);
  const projectServiceId = sanitizeString(body.projectServiceId, 80) || undefined;
  const experienceId = sanitizeString(body.experienceId, 80) || undefined;
  const assetKind = sanitizeString(body.assetKind, 40) as AllowedAssetKind;
  const fileName = sanitizeString(body.fileName, 160);
  const mimeType = sanitizeString(body.mimeType, 120);
  const sizeBytes = Number(body.sizeBytes);

  if (
    !ALLOWED_STORAGE_BUCKETS.includes(bucket) ||
    !ALLOWED_ASSET_KINDS.includes(assetKind) ||
    !projectId ||
    !fileName ||
    !mimeType
  ) {
    return NextResponse.json(
      { success: false, error: 'Missing or invalid upload signing parameters' },
      { status: 400 }
    );
  }

  const result = await createSignedAssetUpload(guard.user, {
    bucket,
    projectId,
    projectServiceId,
    experienceId,
    assetKind,
    fileName,
    mimeType,
    sizeBytes,
  });

  if ('error' in result) {
    return NextResponse.json(
      { success: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    mode: result.data.configured ? 'supabase' : 'local_preview',
    ...result.data,
  });
}
