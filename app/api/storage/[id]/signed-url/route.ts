export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync, requireAuth } from '@/lib/api-guard';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { verifyResourceAccess } from '@/lib/auth/project-access';
import { VIZTR_PRIVATE_BUCKET, createPrivateSignedUrl, getStorageProvider } from '@/lib/storage';

// GET /api/storage/[id]/signed-url - Generate signed download URL by asset UUID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await enforceRateLimitAsync(request, 'storage:asset-signed-url', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(request);
  if (guard.error || !guard.user) return guard.error!;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Supabase Storage is not configured on this server' },
      { status: 503 }
    );
  }

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const expiresIn = parseInt(searchParams.get('expiresIn') || '3600', 10);

  const access = await verifyResourceAccess(guard.userId, 'assets', id, 'project_id', guard.role, 'read');
  if (!access.allowed || !access.resource) {
    return NextResponse.json({ success: false, error: 'Forbidden or asset not found' }, { status: 403 });
  }

  const asset = access.resource;
  if (asset.visibility === 'public') {
    const publicUrl = getStorageProvider().getPublicUrl(asset.storage_path);
    return NextResponse.json({
      success: true,
      assetId: asset.id,
      visibility: 'public',
      url: publicUrl,
      signedUrl: publicUrl,
    });
  }

  try {
    const signed = await createPrivateSignedUrl(
      asset.storage_path,
      expiresIn,
      asset.bucket || VIZTR_PRIVATE_BUCKET
    );
    return NextResponse.json({
      success: true,
      assetId: asset.id,
      visibility: 'private',
      signedUrl: signed.signedUrl,
      expiresIn: signed.expiresIn,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to generate signed asset URL' }, { status: 500 });
  }
}
