export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import {
  VIZTR_PRIVATE_BUCKET,
  VIZTR_PUBLIC_BUCKET,
  deleteFromViztrStorage,
  resolveBucketName,
  sanitizeStoragePath,
  uploadToViztrStorage,
  type StorageVisibility,
} from '@/lib/storage';

const MAX_FILE_SIZE_MB = 500;

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'storage:upload', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Supabase Storage is not configured on this server' },
      { status: 503 }
    );
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { success: false, error: 'multipart/form-data payload required for file upload' },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
    }

    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > MAX_FILE_SIZE_MB) {
      return NextResponse.json(
        { success: false, error: `File exceeds ${MAX_FILE_SIZE_MB}MB upload limit` },
        { status: 413 }
      );
    }

    const requestedVisibility = sanitizeString(formData.get('visibility'), 16);
    const isAdmin = guard.role === 'super_admin' || guard.role === 'admin' || guard.role === 'editor';
    const visibility: StorageVisibility =
      requestedVisibility === 'public' && isAdmin ? 'public' : 'private';

    const projectId = sanitizeString(formData.get('projectId'), 128) || undefined;
    const experienceId = sanitizeString(formData.get('experienceId'), 128) || undefined;

    if (projectId) {
      const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'write');
      if (!access.allowed) {
        return NextResponse.json({ success: false, error: 'Forbidden: no write access to target project' }, { status: 403 });
      }
    }

    const folder = projectId ? `projects/${projectId}` : `users/${guard.userId}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || 'application/octet-stream';

    const stored = await uploadToViztrStorage({
      buffer,
      fileName: file.name,
      mimeType,
      visibility,
      folder,
      uploadedBy: guard.userId,
      projectId,
      experienceId,
    });

    return NextResponse.json(
      {
        success: true,
        file: {
          id: stored.assetRecordId || stored.storagePath,
          bucket: stored.bucket,
          storagePath: stored.storagePath,
          fileName: stored.fileName,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          visibility: stored.visibility,
          publicUrl: stored.publicUrl,
          signedUrl: stored.signedUrl,
          uploadedBy: guard.userId,
          uploadedAt: new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    const message = err?.message || 'Upload failed';
    const status = message.includes('Unsupported file type')
      ? 415
      : message.includes('exceeds')
        ? 413
        : message.includes('does not match') || message.includes('Invalid')
          ? 400
          : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'storage:list', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const { searchParams } = new URL(req.url);
  const visibility: StorageVisibility = searchParams.get('visibility') === 'public' ? 'public' : 'private';
  const projectId = sanitizeString(searchParams.get('projectId'), 128) || '';
  const isAdmin = guard.role === 'super_admin' || guard.role === 'admin';

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      success: true,
      configured: false,
      files: [],
      storage: {
        publicBucket: VIZTR_PUBLIC_BUCKET,
        privateBucket: VIZTR_PRIVATE_BUCKET,
        backend: 'supabase-storage',
      },
    });
  }

  let folder = `users/${guard.userId}`;
  if (projectId) {
    const access = await verifyProjectAccess(guard.userId, projectId, guard.role);
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    folder = `projects/${projectId}`;
  } else if (isAdmin) {
    const requestedFolder = sanitizeStoragePath(searchParams.get('folder') || '');
    folder = requestedFolder || '';
  }

  const bucket = resolveBucketName(visibility);
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(bucket).list(folder, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) {
    return NextResponse.json({ success: false, error: 'Unable to list storage objects' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    configured: true,
    bucket,
    folder,
    files: data || [],
  });
}

export async function DELETE(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'storage:delete', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const { searchParams } = new URL(req.url);
  const rawPath = searchParams.get('path') || '';
  const visibility: StorageVisibility = searchParams.get('visibility') === 'public' ? 'public' : 'private';
  const safePath = sanitizeStoragePath(rawPath);

  if (!safePath) {
    return NextResponse.json({ success: false, error: 'Valid storage path is required' }, { status: 400 });
  }

  const isAdmin = guard.role === 'super_admin' || guard.role === 'admin';
  const ownsUserPath = safePath.startsWith(`users/${guard.userId}/`) || safePath.startsWith(`${guard.userId}/`);

  if (!isAdmin && !ownsUserPath) {
    if (safePath.startsWith('projects/')) {
      const projectId = safePath.split('/')[1];
      const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'delete');
      if (!access.allowed) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
      }
    } else {
      return NextResponse.json({ success: false, error: 'Forbidden: cannot delete another user file' }, { status: 403 });
    }
  }

  try {
    await deleteFromViztrStorage(safePath, visibility);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to delete storage object' }, { status: 500 });
  }
}