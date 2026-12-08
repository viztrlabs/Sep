import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getAssetTypeByExtension, getAssetTypeByMime, validateMagicBytes } from '@/lib/asset-types';
import { SUPABASE_IMMUTABLE_CACHE_CONTROL } from '@/lib/storage/cdn-headers';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export const VIZTR_PUBLIC_BUCKET = 'viztr-public';
export const VIZTR_PRIVATE_BUCKET = 'viztr-private';
export type StorageVisibility = 'public' | 'private';

export interface UploadAssetOptions {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  visibility?: StorageVisibility;
  folder: string;
  uploadedBy?: string;
  projectId?: string;
  experienceId?: string;
  upsert?: boolean;
}

export interface StoredAssetResult {
  bucket: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  visibility: StorageVisibility;
  publicUrl?: string;
  signedUrl?: string;
  assetRecordId?: string;
}

/**
 * Normalize and validate a storage object path to prevent directory traversal (`..`)
 * or absolute path injection.
 */
export function sanitizeStoragePath(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const cleaned = rawPath.replace(/\\/g, '/').trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) return null;
  if (!/^[a-zA-Z0-9/_.-]+$/.test(cleaned)) return null;
  return cleaned;
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'asset.bin';
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

export function resolveBucketName(visibility: StorageVisibility = 'private'): string {
  return visibility === 'public' ? VIZTR_PUBLIC_BUCKET : VIZTR_PRIVATE_BUCKET;
}

export async function uploadToViztrStorage(options: UploadAssetOptions): Promise<StoredAssetResult> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error('Supabase Storage is not configured on this server');
  }

  const visibility: StorageVisibility = options.visibility === 'public' ? 'public' : 'private';
  const bucket = resolveBucketName(visibility);

  const safeFolder = sanitizeStoragePath(options.folder);
  if (!safeFolder) {
    throw new Error('Invalid storage folder path');
  }

  const safeName = sanitizeFileName(options.fileName);
  const assetType = getAssetTypeByMime(options.mimeType) || getAssetTypeByExtension(safeName);
  if (!assetType) {
    throw new Error(`Unsupported file type "${options.mimeType}"`);
  }

  const maxBytes = assetType.maxSizeMB * 1024 * 1024;
  if (options.buffer.length > maxBytes) {
    throw new Error(`File exceeds ${assetType.maxSizeMB}MB limit for ${assetType.id}`);
  }

  if (!validateMagicBytes(options.buffer, assetType)) {
    throw new Error(`File content does not match declared type "${options.mimeType}"`);
  }

  const storagePath = `${safeFolder}/${Date.now()}_${safeName}`;
  const admin = getSupabaseAdmin();

  const { data, error } = await admin.storage.from(bucket).upload(storagePath, options.buffer, {
    contentType: options.mimeType,
    cacheControl: visibility === 'public' ? SUPABASE_IMMUTABLE_CACHE_CONTROL : '3600',
    upsert: Boolean(options.upsert),
  });

  if (error || !data) {
    throw new Error(error?.message || 'Storage upload failed');
  }

  let publicUrl: string | undefined;
  let signedUrl: string | undefined;

  if (visibility === 'public') {
    const { data: pub } = admin.storage.from(bucket).getPublicUrl(data.path);
    publicUrl = pub?.publicUrl ? enforceHttpsAssetUrl(pub.publicUrl) : undefined;
  } else {
    const { data: signed } = await admin.storage.from(bucket).createSignedUrl(data.path, 3600);
    signedUrl = signed?.signedUrl ? enforceHttpsAssetUrl(signed.signedUrl) : undefined;
  }

  // Record metadata row in `assets` table when projectId is supplied
  let assetRecordId: string | undefined;
  if (options.projectId) {
    const { data: assetRow } = await admin
      .from('assets')
      .insert({
        project_id: options.projectId,
        experience_id: options.experienceId || null,
        uploaded_by: options.uploadedBy || null,
        bucket,
        storage_path: data.path,
        file_name: options.fileName,
        mime_type: options.mimeType,
        size_bytes: options.buffer.length,
        asset_type: assetType.category,
        visibility,
      })
      .select('id')
      .maybeSingle();
    assetRecordId = assetRow?.id;
  }

  return {
    bucket,
    storagePath: data.path,
    fileName: options.fileName,
    mimeType: options.mimeType,
    sizeBytes: options.buffer.length,
    visibility,
    publicUrl,
    signedUrl,
    assetRecordId,
  };
}

export async function createPrivateSignedUrl(
  rawPath: string,
  expiresInSeconds = 3600,
  bucket: string = VIZTR_PRIVATE_BUCKET
): Promise<{ signedUrl: string; expiresIn: number; path: string }> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error('Supabase Storage is not configured');
  }

  const safePath = sanitizeStoragePath(rawPath);
  if (!safePath) {
    throw new Error('Invalid storage path');
  }

  const clamped = Math.min(Math.max(Math.floor(expiresInSeconds || 3600), 60), 86400);
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(safePath, clamped);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate signed URL');
  }

  return { signedUrl: data.signedUrl, expiresIn: clamped, path: safePath };
}

export async function deleteFromViztrStorage(
  rawPath: string,
  visibility: StorageVisibility = 'private'
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error('Supabase Storage is not configured');
  }

  const safePath = sanitizeStoragePath(rawPath);
  if (!safePath) {
    throw new Error('Invalid storage path');
  }

  const admin = getSupabaseAdmin();
  const bucket = resolveBucketName(visibility);
  const { error } = await admin.storage.from(bucket).remove([safePath]);
  if (error) throw new Error(error.message);
  return true;
}

/**
 * Storage provider interface expected by `/api/tour-packages` and asset pipelines.
 */
export function getStorageProvider() {
  return {
    publicBucket: VIZTR_PUBLIC_BUCKET,
    privateBucket: VIZTR_PRIVATE_BUCKET,
    isConfigured: isSupabaseAdminConfigured,
    upload: uploadToViztrStorage,
    getSignedUrl: createPrivateSignedUrl,
    delete: deleteFromViztrStorage,
    getPublicUrl(path: string): string | null {
      const safePath = sanitizeStoragePath(path);
      if (!safePath || !isSupabaseAdminConfigured()) return null;
      const { data } = getSupabaseAdmin().storage.from(VIZTR_PUBLIC_BUCKET).getPublicUrl(safePath);
      return data?.publicUrl || null;
    },
    async head(path: string): Promise<{ size: number } | null> {
      const safePath = sanitizeStoragePath(path);
      if (!safePath || !isSupabaseAdminConfigured()) return null;
      const parts = safePath.split('/');
      const fileName = parts.pop();
      const folder = parts.join('/');
      if (!fileName) return null;
      const { data, error } = await getSupabaseAdmin()
        .storage.from(VIZTR_PUBLIC_BUCKET)
        .list(folder, { search: fileName, limit: 10 });
      if (error || !data) return null;
      const match = data.find((item) => item.name === fileName);
      if (!match) return null;
      const size = Number((match.metadata as Record<string, unknown> | undefined)?.size ?? 0);
      return { size: Number.isFinite(size) ? size : 0 };
    },
  };
}
