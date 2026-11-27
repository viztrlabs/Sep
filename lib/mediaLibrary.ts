import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { deleteFromViztrStorage } from '@/lib/storage';

export interface MediaLibraryItem {
  id: string;
  fileName: string;
  storagePath: string;
  bucket: string;
  mimeType: string;
  sizeBytes: number;
  assetType: string;
  visibility: 'public' | 'private';
  projectId?: string;
  createdAt: string;
}

export async function listMediaLibrary(options?: {
  projectId?: string;
  assetType?: string;
  limit?: number;
}): Promise<MediaLibraryItem[]> {
  if (!isSupabaseAdminConfigured()) return [];

  const admin = getSupabaseAdmin();
  let query = admin
    .from('assets')
    .select('id, file_name, storage_path, bucket, mime_type, size_bytes, asset_type, visibility, project_id, created_at')
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(options?.limit ?? 100, 1), 250));

  if (options?.projectId) query = query.eq('project_id', options.projectId);
  if (options?.assetType) query = query.eq('asset_type', options.assetType);

  const { data, error } = await query;
  if (error || !Array.isArray(data)) return [];

  return data.map((row: any) => ({
    id: row.id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    bucket: row.bucket,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes ?? 0),
    assetType: row.asset_type || 'render',
    visibility: row.visibility === 'public' ? 'public' : 'private',
    projectId: row.project_id || undefined,
    createdAt: row.created_at,
  }));
}

export async function removeMediaLibrary(assetId: string): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !assetId) return false;

  const admin = getSupabaseAdmin();
  const { data: asset, error } = await admin
    .from('assets')
    .select('id, storage_path, visibility')
    .eq('id', assetId)
    .maybeSingle();

  if (error || !asset) return false;

  if (asset.storage_path) {
    try {
      await deleteFromViztrStorage(
        asset.storage_path,
        asset.visibility === 'public' ? 'public' : 'private'
      );
    } catch {
      // Continue DB cleanup even if object was already removed
    }
  }

  const { error: delError } = await admin.from('assets').delete().eq('id', assetId);
  return !delError;
}
