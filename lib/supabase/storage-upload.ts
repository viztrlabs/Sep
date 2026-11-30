/**
 * Supabase Storage Upload Pipeline for SPHR Space Assets ('spaces-assets' bucket)
 *
 * Supports direct uploads (<= 6 MB) and TUS 1.0.0 resumable chunked uploads (> 6 MB)
 * for 360 panoramas (.webp, .jpg, .jpeg, .png), dollhouse meshes (.glb, .gltf),
 * Gaussian splats (.spz, .ply, .splat, .ksplat, .sog), and Mattertag media attachments.
 */

import { createClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';

export const SPACES_ASSETS_BUCKET = 'spaces-assets';
export const DEFAULT_CHUNK_SIZE_BYTES = 6 * 1024 * 1024; // 6 MB (Supabase TUS standard chunk size)
export const IMMUTABLE_CACHE_CONTROL_SECONDS = '31536000';

export type SpaceAssetLayer = 'panorama' | 'mesh' | 'splat' | 'tag-media';

export interface SpaceAssetValidation {
  valid: boolean;
  extension: string;
  fileType: string;
  contentType: string;
  error?: string;
}

export interface SpaceAssetUploadOptions {
  file: File;
  spaceId: string;
  layer: SpaceAssetLayer;
  onProgress?: (percent: number) => void;
  chunkSizeBytes?: number;
  signal?: AbortSignal;
}

export interface SpaceAssetUploadResult {
  ok: boolean;
  bucket: string;
  storagePath: string;
  publicUrl: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  uploadMode: 'direct' | 'chunked' | 'local-fallback';
  isLocalFallback?: boolean;
  error?: string;
}

const LAYER_RULES: Record<
  SpaceAssetLayer,
  {
    allowedExtensions: string[];
    maxBytes: number;
    label: string;
  }
> = {
  panorama: {
    allowedExtensions: ['.webp', '.jpg', '.jpeg', '.png'],
    maxBytes: 60 * 1024 * 1024, // 60 MB
    label: '360° Panorama (.webp, .jpg, .png)',
  },
  mesh: {
    allowedExtensions: ['.glb', '.gltf'],
    maxBytes: 250 * 1024 * 1024, // 250 MB
    label: 'Dollhouse Mesh (.glb, .gltf)',
  },
  splat: {
    allowedExtensions: ['.spz', '.ply', '.splat', '.ksplat', '.sog'],
    maxBytes: 500 * 1024 * 1024, // 500 MB
    label: 'Gaussian Splat (.spz, .ply, .splat, .ksplat, .sog)',
  },
  'tag-media': {
    allowedExtensions: ['.webp', '.jpg', '.jpeg', '.png', '.mp4', '.webm'],
    maxBytes: 60 * 1024 * 1024, // 60 MB
    label: 'Mattertag Media (.webp, .jpg, .png, .mp4, .webm)',
  },
};

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.spz': 'application/octet-stream',
  '.ply': 'application/octet-stream',
  '.splat': 'application/octet-stream',
  '.ksplat': 'application/octet-stream',
  '.sog': 'application/octet-stream',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/**
 * Validates that a dynamic asset/media URL uses a safe scheme (https:, http:, relative /,
 * or same-origin blob: preview created in local dev fallback mode).
 * Blocks javascript:, data:, vbscript:, and protocol-relative strings.
 */
export function isSafeMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return true;
    if (parsed.protocol === 'blob:') {
      if (typeof window !== 'undefined' && window.location?.origin) {
        return trimmed.startsWith(`blob:${window.location.origin}/`);
      }
      return /^blob:https?:\/\//.test(trimmed);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Sanitizes a path segment to prevent directory traversal or invalid Supabase Storage keys.
 */
export function sanitizeStorageSegment(raw: string, fallback = 'space'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/\.\./g, '')
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function extractFileExtension(fileName: string): string {
  const clean = String(fileName || '').split('?')[0].split('#')[0].trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return clean.slice(dotIdx).toLowerCase();
}

export function validateSpaceAssetFile(file: File, layer: SpaceAssetLayer): SpaceAssetValidation {
  const rule = LAYER_RULES[layer];
  const ext = extractFileExtension(file.name);

  if (!ext || !rule.allowedExtensions.includes(ext)) {
    return {
      valid: false,
      extension: ext,
      fileType: ext.replace(/^\./, ''),
      contentType: 'application/octet-stream',
      error: `Unsupported file "${file.name}". Expected ${rule.label}.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      extension: ext,
      fileType: ext.replace(/^\./, ''),
      contentType: EXTENSION_CONTENT_TYPES[ext] || 'application/octet-stream',
      error: 'Selected file is empty.',
    };
  }

  if (file.size > rule.maxBytes) {
    const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
    return {
      valid: false,
      extension: ext,
      fileType: ext.replace(/^\./, ''),
      contentType: EXTENSION_CONTENT_TYPES[ext] || 'application/octet-stream',
      error: `File exceeds the ${limitMb} MB limit for ${rule.label}.`,
    };
  }

  return {
    valid: true,
    extension: ext,
    fileType: ext.replace(/^\./, ''),
    contentType: EXTENSION_CONTENT_TYPES[ext] || file.type || 'application/octet-stream',
  };
}

function encodeBase64Utf8(value: string): string {
  if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }
  return Buffer.from(value, 'utf-8').toString('base64');
}

function buildTusMetadataHeader(entries: Record<string, string>): string {
  return Object.entries(entries)
    .map(([k, v]) => `${k} ${encodeBase64Utf8(v)}`)
    .join(',');
}

/**
 * Resumable chunked upload via Supabase Storage's native TUS 1.0.0 endpoint.
 */
async function uploadViaSupabaseTus(params: {
  supabaseUrl: string;
  authToken: string;
  apiKey: string;
  bucket: string;
  storagePath: string;
  file: File;
  contentType: string;
  chunkSizeBytes: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const endpoint = `${params.supabaseUrl.replace(/\/+$/, '')}/storage/v1/upload/resumable`;
  const metadata = buildTusMetadataHeader({
    bucketName: params.bucket,
    objectName: params.storagePath,
    contentType: params.contentType,
    cacheControl: IMMUTABLE_CACHE_CONTROL_SECONDS,
  });

  const createRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.authToken}`,
      apikey: params.apiKey,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(params.file.size),
      'Upload-Metadata': metadata,
      'x-upsert': 'true',
    },
    signal: params.signal,
  });

  if (!createRes.ok) {
    throw new Error(`TUS initialization failed (${createRes.status})`);
  }

  const location = createRes.headers.get('location') || createRes.headers.get('Location');
  if (!location) {
    throw new Error('TUS server did not return upload Location header');
  }

  const uploadUrl = location.startsWith('http')
    ? location
    : new URL(location, params.supabaseUrl).toString();

  let offset = 0;
  const total = params.file.size;

  while (offset < total) {
    if (params.signal?.aborted) {
      throw new Error('Upload canceled');
    }
    const nextEnd = Math.min(total, offset + params.chunkSizeBytes);
    const chunk = params.file.slice(offset, nextEnd);

    const patchRes = await fetch(uploadUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${params.authToken}`,
        apikey: params.apiKey,
        'Tus-Resumable': '1.0.0',
        'Upload-Offset': String(offset),
        'Content-Type': 'application/offset+octet-stream',
      },
      body: chunk,
      signal: params.signal,
    });

    if (!patchRes.ok) {
      throw new Error(`Chunk upload failed at byte ${offset} (${patchRes.status})`);
    }

    const serverOffset = Number.parseInt(patchRes.headers.get('upload-offset') || '', 10);
    offset = Number.isFinite(serverOffset) && serverOffset > offset ? serverOffset : nextEnd;
    const pct = Math.min(98, Math.round((offset / total) * 95) + 2);
    params.onProgress?.(pct);
  }
}

/**
 * Uploads a 360 panorama, dollhouse GLB mesh, Gaussian splat (.spz/.ply), or tag media file
 * to the Supabase 'spaces-assets' bucket and returns its persistent public URL.
 *
 * Uses direct SDK upload for files <= 6 MB and TUS resumable chunked uploads for larger files.
 */
export async function uploadSpaceAsset(
  options: SpaceAssetUploadOptions
): Promise<SpaceAssetUploadResult> {
  const { file, spaceId, layer, onProgress, signal } = options;
  const chunkSizeBytes = Math.max(1024 * 1024, options.chunkSizeBytes ?? DEFAULT_CHUNK_SIZE_BYTES);

  const validation = validateSpaceAssetFile(file, layer);
  if (!validation.valid) {
    return {
      ok: false,
      bucket: SPACES_ASSETS_BUCKET,
      storagePath: '',
      publicUrl: '',
      fileName: file.name,
      fileType: validation.fileType,
      sizeBytes: file.size,
      uploadMode: 'direct',
      error: validation.error,
    };
  }

  const safeSpace = sanitizeStorageSegment(spaceId, 'space');
  const baseName = file.name.slice(0, Math.max(0, file.name.length - validation.extension.length));
  const safeBaseName = sanitizeStorageSegment(baseName, layer);
  const storagePath = `${safeSpace}/${layer}/${Date.now()}-${safeBaseName}${validation.extension}`;

  if (!isSupabaseBrowserAuthReady()) {
    onProgress?.(25);
    const localUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : `/uploads/${storagePath}`;
    onProgress?.(100);
    return {
      ok: true,
      bucket: SPACES_ASSETS_BUCKET,
      storagePath,
      publicUrl: localUrl,
      fileName: file.name,
      fileType: validation.fileType,
      sizeBytes: file.size,
      uploadMode: 'local-fallback',
      isLocalFallback: true,
    };
  }

  const supabase = createClient();
  const useChunked = file.size > chunkSizeBytes;

  onProgress?.(5);

  try {
    let actualMode: 'direct' | 'chunked' = useChunked ? 'chunked' : 'direct';

    if (useChunked) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
      const apiKey =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
        '';
      const { data: sessionData } = await supabase.auth.getSession();
      const authToken = sessionData.session?.access_token || apiKey;

      try {
        await uploadViaSupabaseTus({
          supabaseUrl,
          authToken,
          apiKey,
          bucket: SPACES_ASSETS_BUCKET,
          storagePath,
          file,
          contentType: validation.contentType,
          chunkSizeBytes,
          onProgress,
          signal,
        });
      } catch (tusErr) {
        if (signal?.aborted) throw tusErr;
        // Fallback to direct Supabase upload if TUS endpoint is unavailable on this instance
        actualMode = 'direct';
        onProgress?.(25);
        const { error: directErr } = await supabase.storage
          .from(SPACES_ASSETS_BUCKET)
          .upload(storagePath, file, {
            cacheControl: IMMUTABLE_CACHE_CONTROL_SECONDS,
            contentType: validation.contentType,
            upsert: true,
          });
        if (directErr) throw directErr;
      }
    } else {
      onProgress?.(35);
      const { error: uploadError } = await supabase.storage
        .from(SPACES_ASSETS_BUCKET)
        .upload(storagePath, file, {
          cacheControl: IMMUTABLE_CACHE_CONTROL_SECONDS,
          contentType: validation.contentType,
          upsert: true,
        });
      if (uploadError) {
        throw uploadError;
      }
    }

    const { data: urlData } = supabase.storage
      .from(SPACES_ASSETS_BUCKET)
      .getPublicUrl(storagePath);

    const publicUrl = urlData?.publicUrl || '';
    if (!publicUrl || !isSafeMediaUrl(publicUrl)) {
      throw new Error('Failed to generate persistent public URL for uploaded asset.');
    }

    onProgress?.(100);

    return {
      ok: true,
      bucket: SPACES_ASSETS_BUCKET,
      storagePath,
      publicUrl,
      fileName: file.name,
      fileType: validation.fileType,
      sizeBytes: file.size,
      uploadMode: actualMode,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to upload asset to Supabase Storage.';
    return {
      ok: false,
      bucket: SPACES_ASSETS_BUCKET,
      storagePath,
      publicUrl: '',
      fileName: file.name,
      fileType: validation.fileType,
      sizeBytes: file.size,
      uploadMode: useChunked ? 'chunked' : 'direct',
      error: message,
    };
  }
}
