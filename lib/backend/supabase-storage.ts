import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import type { AuthenticatedUser } from '@/lib/api-guard';
import { verifyUserProjectAccess } from '@/lib/backend/supabase-workspace-repo';

export type SegregatedBucket = 'viztr-masters' | 'viztr-derivatives' | 'viztr-tours';

export const ALLOWED_STORAGE_BUCKETS: readonly SegregatedBucket[] = [
  'viztr-masters',
  'viztr-derivatives',
  'viztr-tours',
];

export const ALLOWED_ASSET_KINDS = [
  'still_render',
  'video',
  'glb',
  'usdz',
  'panorama',
  'splat',
  'cad',
  'document',
  'thumbnail',
] as const;

export type AllowedAssetKind = (typeof ALLOWED_ASSET_KINDS)[number];

const ALLOWED_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'model/gltf-binary',
  'model/gltf+json',
  'model/vnd.usdz+zip',
  'application/octet-stream',
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/html',
  'application/json',
];

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB cap
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Strips path separators, traversal sequences, and unsafe characters from uploaded filenames.
 */
export function sanitizeUploadFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'asset.bin';
  const cleaned = base
    .replace(/\0/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 120);
  return cleaned || 'asset.bin';
}

/**
 * Validates that a storage object path stays strictly confined within `<projectUuid>/...`
 * with zero traversal segments.
 */
export function extractProjectIdFromStoragePath(storagePath: string): string | null {
  if (!storagePath || storagePath.includes('..') || storagePath.includes('\\') || storagePath.startsWith('/')) {
    return null;
  }
  const segments = storagePath.split('/').filter(Boolean);
  if (segments.length < 2) return null;
  const candidateProjectId = segments[0];
  return UUID_RE.test(candidateProjectId) ? candidateProjectId : null;
}

export interface SignedUploadRequest {
  bucket: SegregatedBucket;
  projectId: string;
  projectServiceId?: string;
  experienceId?: string;
  assetKind: AllowedAssetKind;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface SignedUploadResult {
  configured: boolean;
  bucket: SegregatedBucket;
  storagePath: string;
  signedUrl?: string;
  token?: string;
  assetId?: string;
  expiresInSeconds: number;
}

export async function createSignedAssetUpload(
  user: AuthenticatedUser,
  input: SignedUploadRequest
): Promise<{ ok: true; data: SignedUploadResult } | { ok: false; status: number; error: string }> {
  const isStaff =
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    user.role === 'editor' ||
    user.role === 'team';

  if (!isStaff) {
    return { ok: false, status: 403, error: 'Only studio staff may upload project assets' };
  }

  if (!ALLOWED_STORAGE_BUCKETS.includes(input.bucket)) {
    return { ok: false, status: 400, error: 'Unsupported storage bucket' };
  }

  if (!UUID_RE.test(input.projectId)) {
    return { ok: false, status: 400, error: 'Invalid project identifier' };
  }

  if (!ALLOWED_ASSET_KINDS.includes(input.assetKind)) {
    return { ok: false, status: 400, error: 'Unsupported asset kind' };
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 400, error: 'File size must be between 1 byte and 500 MB' };
  }

  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (!ALLOWED_MIME_PREFIXES.includes(normalizedMime)) {
    return { ok: false, status: 400, error: 'Unsupported file MIME type' };
  }

  const safeFileName = sanitizeUploadFileName(input.fileName);
  const storagePath = `${input.projectId}/${input.assetKind}/${Date.now()}-${safeFileName}`;

  if (!isSupabaseAdminConfigured()) {
    return {
      ok: true,
      data: {
        configured: false,
        bucket: input.bucket,
        storagePath,
        expiresInSeconds: 120,
      },
    };
  }

  const hasAccess = await verifyUserProjectAccess(user, input.projectId);
  if (!hasAccess) {
    return { ok: false, status: 403, error: 'Forbidden for target project' };
  }

  const admin = getSupabaseAdmin();
  const { data: signed, error: signErr } = await admin.storage
    .from(input.bucket)
    .createSignedUploadUrl(storagePath);

  if (signErr || !signed?.signedUrl) {
    return { ok: false, status: 500, error: 'Failed to generate upload URL' };
  }

  const { data: assetRow } = await admin
    .from('assets')
    .insert({
      project_id: input.projectId,
      project_service_id:
        input.projectServiceId && UUID_RE.test(input.projectServiceId)
          ? input.projectServiceId
          : null,
      experience_id:
        input.experienceId && UUID_RE.test(input.experienceId) ? input.experienceId : null,
      bucket_id: input.bucket,
      storage_path: storagePath,
      file_name: safeFileName,
      asset_kind: input.assetKind,
      mime_type: normalizedMime,
      size_bytes: Math.round(input.sizeBytes),
      visibility: 'private',
      uploaded_by: UUID_RE.test(user.id) ? user.id : null,
    })
    .select('id')
    .maybeSingle();

  return {
    ok: true,
    data: {
      configured: true,
      bucket: input.bucket,
      storagePath,
      signedUrl: signed.signedUrl,
      token: signed.token,
      assetId: assetRow?.id,
      expiresInSeconds: 120,
    },
  };
}

export async function createSignedAssetDownload(
  user: AuthenticatedUser,
  bucket: SegregatedBucket,
  storagePath: string
): Promise<
  | { ok: true; data: { configured: boolean; signedUrl?: string; expiresInSeconds: number } }
  | { ok: false; status: number; error: string }
> {
  if (!ALLOWED_STORAGE_BUCKETS.includes(bucket)) {
    return { ok: false, status: 400, error: 'Unsupported storage bucket' };
  }

  const projectId = extractProjectIdFromStoragePath(storagePath);
  if (!projectId) {
    return { ok: false, status: 400, error: 'Invalid storage path' };
  }

  const isStaff =
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    user.role === 'editor' ||
    user.role === 'team';

  // Master source files are strictly restricted to studio staff — never accessible to clients
  if (bucket === 'viztr-masters' && !isStaff) {
    return { ok: false, status: 403, error: 'Master assets are restricted to studio staff' };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      ok: true,
      data: {
        configured: false,
        expiresInSeconds: 120,
      },
    };
  }

  const hasAccess = await verifyUserProjectAccess(user, projectId);
  if (!hasAccess) {
    return { ok: false, status: 403, error: 'Forbidden for target project asset' };
  }

  const admin = getSupabaseAdmin();
  const { data: signed, error } = await admin.storage
    .from(bucket)
    .createSignedUrl(storagePath, 120);

  if (error || !signed?.signedUrl) {
    return { ok: false, status: 404, error: 'Unable to sign asset download URL' };
  }

  return {
    ok: true,
    data: {
      configured: true,
      signedUrl: signed.signedUrl,
      expiresInSeconds: 120,
    },
  };
}
