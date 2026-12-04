import fs from 'node:fs/promises';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  SUPABASE_ASSETS_BUCKET,
  SUPABASE_IMMUTABLE_CACHE_CONTROL,
} from '@/lib/storage/cdn-headers';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');
const MEDIA_INDEX_FILE = path.join(process.cwd(), '.data', 'media-library.json');
const SUPABASE_BUCKET = SUPABASE_ASSETS_BUCKET;

export interface SpatialAssetMetadata {
  validHeader: boolean;
  format: string;
  compressionType: string;
  vertexCount?: number;
  fileSizeBytes: number;
}

export interface StoredMediaResult {
  id: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  storageProvider: 'supabase' | 'local';
  fileSizeBytes: number;
  fileSize: string;
  mimeType: string;
  spatialMeta?: SpatialAssetMetadata;
  uploadedAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validate3DAssetHeader(
  filename: string,
  buffer: Buffer
): SpatialAssetMetadata {
  const ext = path.extname(filename).toLowerCase();
  const fileSizeBytes = buffer.length;

  if (ext === '.glb') {
    const isGlb =
      buffer.length >= 12 &&
      buffer.readUInt32LE(0) === 0x46546c67 && // 'glTF'
      buffer.readUInt32LE(4) === 2;
    return {
      validHeader: isGlb,
      format: 'GLB',
      compressionType: isGlb ? 'GLTF 2.0 Binary' : 'Unverified GLB',
      vertexCount: isGlb ? Math.max(100, Math.floor(fileSizeBytes / 48)) : undefined,
      fileSizeBytes,
    };
  }

  if (ext === '.spz') {
    const isGzip = buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b;
    return {
      validHeader: isGzip,
      format: 'SPZ',
      compressionType: isGzip ? 'SPZ Gzip-Compressed Splat' : 'Unverified SPZ',
      vertexCount: isGzip ? Math.max(1000, Math.floor(fileSizeBytes / 12)) : undefined,
      fileSizeBytes,
    };
  }

  if (ext === '.splat') {
    const validStride = buffer.length >= 32 && buffer.length % 32 === 0;
    return {
      validHeader: buffer.length >= 32,
      format: 'SPLAT',
      compressionType: validStride ? '3DGS 32-Byte Stride' : 'Raw Splat Buffer',
      vertexCount: Math.floor(buffer.length / 32),
      fileSizeBytes,
    };
  }

  return {
    validHeader: buffer.length > 0,
    format: ext.replace('.', '').toUpperCase() || '3D',
    compressionType: 'Standard Binary',
    fileSizeBytes,
  };
}

async function tryGenerateWebPThumbnail(buffer: Buffer): Promise<Buffer | null> {
  try {
    // Dynamic import so builds never fail if sharp is not installed
    const sharpModule = await import(/* webpackIgnore: true */ 'sharp' as string);
    const sharpFn = sharpModule.default || sharpModule;
    if (typeof sharpFn === 'function') {
      return await sharpFn(buffer)
        .resize({ width: 640, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    }
  } catch {
    // Sharp not installed; skip thumbnail generation cleanly
  }
  return null;
}

export async function readLocalMediaLibrary(): Promise<StoredMediaResult[]> {
  try {
    const raw = await fs.readFile(MEDIA_INDEX_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredMediaResult[]) : [];
  } catch {
    return [];
  }
}

async function appendLocalMediaLibrary(entry: StoredMediaResult): Promise<void> {
  try {
    await fs.mkdir(path.dirname(MEDIA_INDEX_FILE), { recursive: true });
    const existing = await readLocalMediaLibrary();
    await fs.writeFile(
      MEDIA_INDEX_FILE,
      JSON.stringify([entry, ...existing], null, 2),
      'utf8'
    );
  } catch {
    // Non-fatal in read-only environments
  }
}

export async function uploadMediaAsset(params: {
  filename: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<StoredMediaResult> {
  const safeName = params.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = path.extname(safeName).toLowerCase();
  const id = `med_${Date.now().toString(36)}`;
  const key = `${id}_${safeName}`;
  const is3D = ['.glb', '.splat', '.spz'].includes(ext);
  const isImage = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext);

  const spatialMeta = is3D ? validate3DAssetHeader(safeName, params.buffer) : undefined;
  const thumbBuffer = isImage ? await tryGenerateWebPThumbnail(params.buffer) : null;
  const thumbKey = thumbBuffer ? `${id}_thumb.webp` : undefined;

  if (isSupabaseAdminConfigured()) {
    const db = getSupabaseAdmin();
    if (db) {
      try {
        const { error: uploadErr } = await db.storage
          .from(SUPABASE_BUCKET)
          .upload(key, params.buffer, {
            contentType: params.mimeType || 'application/octet-stream',
            cacheControl: SUPABASE_IMMUTABLE_CACHE_CONTROL,
            upsert: true,
          });

        if (!uploadErr) {
          const { data: pub } = db.storage.from(SUPABASE_BUCKET).getPublicUrl(key);
          let thumbnailUrl: string | undefined;

          if (thumbBuffer && thumbKey) {
            const { error: thumbErr } = await db.storage
              .from(SUPABASE_BUCKET)
              .upload(thumbKey, thumbBuffer, {
                contentType: 'image/webp',
                cacheControl: SUPABASE_IMMUTABLE_CACHE_CONTROL,
                upsert: true,
              });
            if (!thumbErr) {
              thumbnailUrl = enforceHttpsAssetUrl(
                db.storage.from(SUPABASE_BUCKET).getPublicUrl(thumbKey).data.publicUrl
              );
            }
          }

          const record: StoredMediaResult = {
            id,
            name: safeName,
            url: enforceHttpsAssetUrl(pub.publicUrl),
            thumbnailUrl,
            storageProvider: 'supabase',
            fileSizeBytes: params.buffer.length,
            fileSize: formatBytes(params.buffer.length),
            mimeType: params.mimeType,
            spatialMeta,
            uploadedAt: new Date().toISOString(),
          };
          await appendLocalMediaLibrary(record);
          return record;
        }
      } catch {
        // Fall back to local static storage
      }
    }
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOADS_DIR, key), params.buffer);
  let thumbnailUrl: string | undefined;
  if (thumbBuffer && thumbKey) {
    await fs.writeFile(path.join(UPLOADS_DIR, thumbKey), thumbBuffer);
    thumbnailUrl = `/uploads/${thumbKey}`;
  }

  const localRecord: StoredMediaResult = {
    id,
    name: safeName,
    url: `/uploads/${key}`,
    thumbnailUrl,
    storageProvider: 'local',
    fileSizeBytes: params.buffer.length,
    fileSize: formatBytes(params.buffer.length),
    mimeType: params.mimeType,
    spatialMeta,
    uploadedAt: new Date().toISOString(),
  };

  await appendLocalMediaLibrary(localRecord);
  return localRecord;
}
