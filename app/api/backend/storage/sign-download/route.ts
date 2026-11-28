export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  requireAuth,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import {
  ALLOWED_STORAGE_BUCKETS,
  createSignedAssetDownload,
  type SegregatedBucket,
} from '@/lib/backend/supabase-storage';

/**
 * POST /api/backend/storage/sign-download
 * Generates a short-lived (120s) server-signed download URL after verifying bucket
 * permissions (viztr-masters is staff-only) and project membership isolation.
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  const rateLimited = enforceRateLimit(req, 'backend:storage:sign-download', 60, 60_000);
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
  const storagePath = sanitizeString(body.storagePath, 400);

  if (!ALLOWED_STORAGE_BUCKETS.includes(bucket) || !storagePath) {
    return NextResponse.json(
      { success: false, error: 'Missing or invalid download signing parameters' },
      { status: 400 }
    );
  }

  const result = await createSignedAssetDownload(guard.user, bucket, storagePath);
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
