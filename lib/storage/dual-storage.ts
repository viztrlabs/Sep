import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { SUPABASE_IMMUTABLE_CACHE_CONTROL } from '@/lib/storage/cdn-headers';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export type SpatialStorageProviderId = 'supabase' | 's3_r2' | 'dual' | 'local' | 'google_drive';

export interface SpatialUploadObjectInput {
  key: string; // relative immutable key e.g. "azure-sky-villa/virtual-tour/v2/index.html"
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}

export interface SpatialUploadObjectResult {
  key: string;
  providerUsed: SpatialStorageProviderId;
  primaryUrl: string;
  mirrorUrl?: string;
  sizeBytes: number;
  warnings?: string[];
}

export interface StorageProviderHealth {
  supabase: {
    configured: boolean;
    bucket: string;
    label: string;
  };
  s3_r2: {
    configured: boolean;
    bucket: string;
    endpoint: string;
    publicBaseUrl: string;
    label: string;
  };
  dual: {
    configured: boolean;
    label: string;
  };
  local: {
    configured: boolean;
    rootPath: string;
    label: string;
  };
  google_drive: {
    configured: boolean;
    serviceAccountConfigured: boolean;
    sharedFolderId: string;
    label: string;
  };
  recommendedProvider: SpatialStorageProviderId;
}

const LOCAL_HOSTING_ROOT = path.join(process.cwd(), 'public', 'hosted-spatial');
const LEGACY_HOSTING_ROOT = path.join(process.cwd(), '.data', 'spatial-hosting');

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.usdz': 'model/vnd.usdz+zip',
  '.bin': 'application/octet-stream',
  '.ktx2': 'image/ktx2',
  '.hdr': 'image/vnd.radiance',
  '.exr': 'image/x-exr',
  '.sog': 'application/octet-stream',
  '.splat': 'application/octet-stream',
  '.spz': 'application/octet-stream',
  '.ksplat': 'application/octet-stream',
  '.ply': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

export function inferSpatialMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export function sanitizeObjectKey(rawKey: string): string | null {
  if (!rawKey || typeof rawKey !== 'string') return null;
  const cleaned = rawKey.replace(/\\/g, '/').trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) return null;
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length === 0) return null;
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || !/^[a-zA-Z0-9._@()\- ]+$/.test(seg)) {
      return null;
    }
  }
  return segments.join('/');
}

function getSupabaseSpatialBucket(): string {
  return process.env.SUPABASE_SPATIAL_BUCKET?.trim() || 'viztr-public';
}

interface S3R2Config {
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  region: string;
  endpoint: string; // e.g. https://<account>.r2.cloudflarestorage.com
  publicBaseUrl: string;
  isR2: boolean;
}

function getS3R2Config(): S3R2Config | null {
  // Priority 1: Cloudflare R2 env vars
  const r2Account = process.env.CLOUDFLARE_R2_ACCOUNT_ID?.trim();
  const r2Key = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID?.trim();
  const r2Secret = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY?.trim();
  const r2Bucket = process.env.CLOUDFLARE_R2_BUCKET_NAME?.trim();

  if (r2Account && r2Key && r2Secret && r2Bucket) {
    const endpoint = `https://${r2Account}.r2.cloudflarestorage.com`;
    const publicBaseUrl = (
      process.env.CLOUDFLARE_R2_PUBLIC_URL?.trim() ||
      `https://${r2Bucket}.${r2Account}.r2.dev`
    ).replace(/\/+$/, '');
    return {
      accessKeyId: r2Key,
      secretAccessKey: r2Secret,
      bucket: r2Bucket,
      region: 'auto',
      endpoint,
      publicBaseUrl,
      isR2: true,
    };
  }

  // Priority 2: Standard S3 / S3-compatible env vars
  const s3Key = process.env.S3_ACCESS_KEY_ID?.trim();
  const s3Secret = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const s3Bucket = process.env.S3_BUCKET?.trim();
  const s3Region = process.env.S3_REGION?.trim() || 'us-east-1';
  const s3Endpoint =
    process.env.S3_ENDPOINT?.trim() ||
    (s3Bucket ? `https://s3.${s3Region}.amazonaws.com` : '');

  if (s3Key && s3Secret && s3Bucket && s3Endpoint) {
    const publicBaseUrl = (
      process.env.S3_PUBLIC_BASE_URL?.trim() ||
      `https://${s3Bucket}.s3.${s3Region}.amazonaws.com`
    ).replace(/\/+$/, '');
    return {
      accessKeyId: s3Key,
      secretAccessKey: s3Secret,
      bucket: s3Bucket,
      region: s3Region,
      endpoint: s3Endpoint.replace(/\/+$/, ''),
      publicBaseUrl,
      isR2: false,
    };
  }

  return null;
}

export function getStorageProviderStatus(): StorageProviderHealth {
  const supabaseConfigured = isSupabaseAdminConfigured();
  const supabaseBucket = getSupabaseSpatialBucket();
  const s3 = getS3R2Config();
  const s3Configured = Boolean(s3);
  const dualConfigured = supabaseConfigured && s3Configured;

  let recommendedProvider: SpatialStorageProviderId = 'local';
  if (dualConfigured) recommendedProvider = 'dual';
  else if (s3Configured) recommendedProvider = 's3_r2';
  else if (supabaseConfigured) recommendedProvider = 'supabase';

  const driveEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim() || '';
  const drivePrivateKey = process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim() || '';
  const driveServiceAccountConfigured = Boolean(driveEmail && drivePrivateKey);
  const driveSharedFolderId = process.env.GOOGLE_DRIVE_SHARED_FOLDER_ID?.trim() || '';

  return {
    supabase: {
      configured: supabaseConfigured,
      bucket: supabaseBucket,
      label: 'Supabase Storage',
    },
    s3_r2: {
      configured: s3Configured,
      bucket: s3?.bucket || 'unconfigured',
      endpoint: s3?.endpoint || '',
      publicBaseUrl: s3?.publicBaseUrl || '',
      label: s3?.isR2 ? 'Cloudflare R2 CDN' : 'AWS S3 / Cloudflare R2',
    },
    dual: {
      configured: dualConfigured,
      label: 'Dual Sync (Supabase + S3/R2)',
    },
    local: {
      configured: true,
      rootPath: '/hosted-spatial',
      label: 'Hosting Server Direct Storage',
    },
    google_drive: {
      configured: driveServiceAccountConfigured,
      serviceAccountConfigured: driveServiceAccountConfigured,
      sharedFolderId: driveSharedFolderId,
      label: 'Google Drive (Shared Fleet)',
    },
    recommendedProvider,
  };
}

// =====================================================================
// ZERO-DEPENDENCY AWS SIGV4 SIGNER (CLOUDFLARE R2 + AWS S3)
// =====================================================================

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeS3UriPath(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
}

async function signedS3Request(
  cfg: S3R2Config,
  method: 'PUT' | 'HEAD' | 'DELETE',
  key: string,
  body?: Buffer,
  contentType?: string,
  cacheControl?: string
): Promise<Response> {
  const endpointUrl = new URL(cfg.endpoint);
  const canonicalUri = `/${encodeURIComponent(cfg.bucket)}/${encodeS3UriPath(key)}`;
  const targetUrl = `${endpointUrl.origin}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body || Buffer.alloc(0));

  const headersMap: Record<string, string> = {
    host: endpointUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headersMap['content-type'] = contentType;
  if (cacheControl) headersMap['cache-control'] = cacheControl;

  const sortedHeaderKeys = Object.keys(headersMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersMap[k].trim()}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, cfg.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: authorization,
  };
  if (contentType) fetchHeaders['Content-Type'] = contentType;
  if (cacheControl) fetchHeaders['Cache-Control'] = cacheControl;

  return fetch(targetUrl, {
    method,
    headers: fetchHeaders,
    body: body ? new Uint8Array(body) : undefined,
  });
}

// =====================================================================
// PROVIDER-SPECIFIC OPERATIONS
// =====================================================================

async function putSupabaseObject(input: SpatialUploadObjectInput): Promise<string> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error('Supabase Storage is not configured on this server.');
  }
  const bucket = getSupabaseSpatialBucket();
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(bucket).upload(input.key, input.body, {
    contentType: input.contentType,
    cacheControl: input.cacheControl || SUPABASE_IMMUTABLE_CACHE_CONTROL,
    upsert: true,
  });
  if (error || !data) {
    throw new Error(error?.message || `Supabase upload failed for ${input.key}`);
  }
  const { data: pub } = admin.storage.from(bucket).getPublicUrl(data.path);
  if (!pub?.publicUrl) {
    throw new Error('Supabase did not return a public URL for uploaded object.');
  }
  return enforceHttpsAssetUrl(pub.publicUrl);
}

async function putS3R2Object(input: SpatialUploadObjectInput): Promise<string> {
  const cfg = getS3R2Config();
  if (!cfg) {
    throw new Error('S3 / Cloudflare R2 credentials are not configured on this server.');
  }
  const res = await signedS3Request(
    cfg,
    'PUT',
    input.key,
    input.body,
    input.contentType,
    input.cacheControl || 'public, max-age=31536000, immutable'
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`S3/R2 upload failed (${res.status}): ${errText.slice(0, 180)}`);
  }
  return `${cfg.publicBaseUrl}/${encodeS3UriPath(input.key)}`;
}

async function putLocalHostingObject(input: SpatialUploadObjectInput): Promise<string> {
  const targetPath = path.resolve(LOCAL_HOSTING_ROOT, input.key);
  if (!targetPath.startsWith(LOCAL_HOSTING_ROOT + path.sep)) {
    throw new Error('Blocked unsafe storage path outside hosting root.');
  }
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, input.body);
  return `/hosted-spatial/${encodeS3UriPath(input.key)}`;
}

/**
 * Upload an object to the requested storage provider (`supabase`, `s3_r2`, `dual`, or `local`).
 * If a cloud provider is requested but not configured in the current environment, falls back
 * safely to Hosting Server Direct Storage (`local`) with an explicit warning so studio uploads
 * remain testable end-to-end without silently dropping data.
 */
export async function uploadSpatialObject(
  requestedProvider: SpatialStorageProviderId,
  input: SpatialUploadObjectInput
): Promise<SpatialUploadObjectResult> {
  const safeKey = sanitizeObjectKey(input.key);
  if (!safeKey) {
    throw new Error(`Invalid object key: ${input.key}`);
  }
  const normalizedInput: SpatialUploadObjectInput = {
    ...input,
    key: safeKey,
    contentType: input.contentType || inferSpatialMimeType(safeKey),
  };

  const status = getStorageProviderStatus();
  const warnings: string[] = [];

  if (requestedProvider === 'dual') {
    if (status.supabase.configured && status.s3_r2.configured) {
      const [r2Url, sbUrl] = await Promise.all([
        putS3R2Object(normalizedInput),
        putSupabaseObject(normalizedInput),
      ]);
      return {
        key: safeKey,
        providerUsed: 'dual',
        primaryUrl: r2Url,
        mirrorUrl: sbUrl,
        sizeBytes: normalizedInput.body.length,
      };
    }
    if (status.s3_r2.configured) {
      const r2Url = await putS3R2Object(normalizedInput);
      warnings.push('Supabase Storage not configured; uploaded to S3/R2 only.');
      return {
        key: safeKey,
        providerUsed: 's3_r2',
        primaryUrl: r2Url,
        sizeBytes: normalizedInput.body.length,
        warnings,
      };
    }
    if (status.supabase.configured) {
      const sbUrl = await putSupabaseObject(normalizedInput);
      warnings.push('S3/R2 not configured; uploaded to Supabase Storage only.');
      return {
        key: safeKey,
        providerUsed: 'supabase',
        primaryUrl: sbUrl,
        sizeBytes: normalizedInput.body.length,
        warnings,
      };
    }
    const localUrl = await putLocalHostingObject(normalizedInput);
    warnings.push('Cloud credentials not configured yet; stored on Hosting Server direct storage.');
    return {
      key: safeKey,
      providerUsed: 'local',
      primaryUrl: localUrl,
      sizeBytes: normalizedInput.body.length,
      warnings,
    };
  }

  if (requestedProvider === 's3_r2') {
    if (status.s3_r2.configured) {
      const primaryUrl = await putS3R2Object(normalizedInput);
      return {
        key: safeKey,
        providerUsed: 's3_r2',
        primaryUrl,
        sizeBytes: normalizedInput.body.length,
      };
    }
    const localUrl = await putLocalHostingObject(normalizedInput);
    warnings.push('S3/R2 credentials not configured yet; stored on Hosting Server direct storage.');
    return {
      key: safeKey,
      providerUsed: 'local',
      primaryUrl: localUrl,
      sizeBytes: normalizedInput.body.length,
      warnings,
    };
  }

  if (requestedProvider === 'supabase') {
    if (status.supabase.configured) {
      const primaryUrl = await putSupabaseObject(normalizedInput);
      return {
        key: safeKey,
        providerUsed: 'supabase',
        primaryUrl,
        sizeBytes: normalizedInput.body.length,
      };
    }
    const localUrl = await putLocalHostingObject(normalizedInput);
    warnings.push('Supabase Storage credentials not configured yet; stored on Hosting Server direct storage.');
    return {
      key: safeKey,
      providerUsed: 'local',
      primaryUrl: localUrl,
      sizeBytes: normalizedInput.body.length,
      warnings,
    };
  }

  const localUrl = await putLocalHostingObject(normalizedInput);
  return {
    key: safeKey,
    providerUsed: 'local',
    primaryUrl: localUrl,
    sizeBytes: normalizedInput.body.length,
  };
}

export async function verifySpatialEntryExists(
  provider: SpatialStorageProviderId,
  storagePrefix: string,
  entryFile: string,
  publicEntryUrl: string
): Promise<{ reachable: boolean; statusCode?: number; detail?: string }> {
  const safeKey = sanitizeObjectKey(`${storagePrefix.replace(/\/+$/, '')}/${entryFile.replace(/^\/+/, '')}`);
  if (!safeKey) {
    return { reachable: false, detail: 'Invalid entry file path.' };
  }

  if (provider === 'local' || publicEntryUrl.startsWith('/hosted-spatial/')) {
    const resolved = await resolveLocalSpatialFile(safeKey);
    if (resolved) {
      return {
        reachable: resolved.sizeBytes > 0,
        statusCode: 200,
        detail: `Verified on hosting server (${resolved.sizeBytes} bytes)`,
      };
    }
    return { reachable: false, statusCode: 404, detail: 'Entry file not found on hosting server.' };
  }

  if (!validateSpatialRedirectTarget(publicEntryUrl)) {
    return { reachable: false, detail: 'Entry URL is not on an allowlisted hosting domain.' };
  }

  try {
    const res = await fetch(publicEntryUrl, { method: 'HEAD', redirect: 'follow' });
    return {
      reachable: res.ok,
      statusCode: res.status,
      detail: res.ok ? `HTTP ${res.status} OK` : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      reachable: false,
      detail: err instanceof Error ? err.message : 'Unable to reach remote entry URL.',
    };
  }
}

export async function deleteSpatialPrefix(
  provider: SpatialStorageProviderId,
  storagePrefix: string,
  relativeFiles: string[]
): Promise<void> {
  const cleanPrefix = sanitizeObjectKey(storagePrefix);
  if (!cleanPrefix) return;

  // Always clean both public/hosted-spatial and legacy .data/spatial-hosting directories if present
  for (const baseRoot of [LOCAL_HOSTING_ROOT, LEGACY_HOSTING_ROOT]) {
    const localDir = path.resolve(baseRoot, cleanPrefix);
    if (localDir.startsWith(baseRoot + path.sep)) {
      await fs.rm(localDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  const keys = relativeFiles
    .map((f) => sanitizeObjectKey(`${cleanPrefix}/${f.replace(/^\/+/, '')}`))
    .filter((k): k is string => Boolean(k));

  if ((provider === 'supabase' || provider === 'dual') && isSupabaseAdminConfigured() && keys.length > 0) {
    const admin = getSupabaseAdmin();
    const bucket = getSupabaseSpatialBucket();
    // Batch removals by 100
    for (let i = 0; i < keys.length; i += 100) {
      await admin.storage.from(bucket).remove(keys.slice(i, i + 100)).catch(() => {});
    }
  }

  if (provider === 's3_r2' || provider === 'dual') {
    const cfg = getS3R2Config();
    if (cfg) {
      for (const k of keys.slice(0, 500)) {
        await signedS3Request(cfg, 'DELETE', k).catch(() => {});
      }
    }
  }
}

/**
 * Validates that a Pano2VR redirect destination is safe and belongs only to:
 * 1) Same-origin `/hosted-spatial/...` path on this hosting server, OR
 * 2) HTTPS URL on Supabase Storage, Cloudflare R2, AWS S3, or explicitly
 *    configured `ALLOWED_SPATIAL_REDIRECT_HOSTS`.
 */
export function validateSpatialRedirectTarget(targetUrl: string): boolean {
  if (!targetUrl || typeof targetUrl !== 'string') return false;
  const trimmed = targetUrl.trim();

  // Same-origin hosted spatial asset route
  if (trimmed.startsWith('/hosted-spatial/') && !trimmed.includes('..') && !trimmed.includes('\\')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase();
    const allowedHosts = new Set<string>();

    // Supabase project host
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    if (supabaseUrl) {
      try {
        allowedHosts.add(new URL(supabaseUrl).hostname.toLowerCase());
      } catch {
        /* ignore */
      }
    }

    // Cloudflare R2 / S3 public hosts
    const r2Public = process.env.CLOUDFLARE_R2_PUBLIC_URL?.trim();
    if (r2Public) {
      try {
        allowedHosts.add(new URL(r2Public).hostname.toLowerCase());
      } catch {
        /* ignore */
      }
    }
    const s3Public = process.env.S3_PUBLIC_BASE_URL?.trim();
    if (s3Public) {
      try {
        allowedHosts.add(new URL(s3Public).hostname.toLowerCase());
      } catch {
        /* ignore */
      }
    }

    // Explicit custom CDN domains
    const extra = process.env.ALLOWED_SPATIAL_REDIRECT_HOSTS?.trim();
    if (extra) {
      for (const entry of extra.split(',')) {
        const clean = entry.trim().toLowerCase();
        if (clean) allowedHosts.add(clean);
      }
    }

    if (allowedHosts.has(host)) return true;

    // Standard verified cloud storage suffixes for Supabase / R2 / S3
    if (
      host.endsWith('.supabase.co') ||
      host.endsWith('.r2.dev') ||
      host.endsWith('.r2.cloudflarestorage.com') ||
      host.endsWith('.amazonaws.com')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function getLocalHostingRoot(): string {
  return LOCAL_HOSTING_ROOT;
}

/**
 * Resolves a sanitized spatial object key against `public/hosted-spatial` first,
 * then falls back to legacy `.data/spatial-hosting` for previously published versions.
 * Enforces strict path confinement on both roots.
 */
export async function resolveLocalSpatialFile(
  rawKey: string
): Promise<{ absolutePath: string; sizeBytes: number } | null> {
  const safeKey = sanitizeObjectKey(rawKey);
  if (!safeKey) return null;

  for (const baseRoot of [LOCAL_HOSTING_ROOT, LEGACY_HOSTING_ROOT]) {
    const absPath = path.resolve(baseRoot, safeKey);
    if (!absPath.startsWith(baseRoot + path.sep)) continue;
    const stat = await fs.stat(absPath).catch(() => null);
    if (stat && stat.isFile()) {
      return { absolutePath: absPath, sizeBytes: stat.size };
    }
  }
  return null;
}

/**
 * Writes a single byte chunk for a file into Hosting Server Direct Storage (`public/hosted-spatial`),
 * enforcing strict path confinement inside `LOCAL_HOSTING_ROOT`.
 * `chunkIndex === 0` creates/overwrites the file; subsequent chunks append in order.
 */
export async function writeLocalSpatialChunk(input: {
  key: string;
  body: Buffer;
  chunkIndex: number;
  chunkOffset?: number;
}): Promise<{ key: string; publicUrl: string; sizeBytes: number }> {
  const safeKey = sanitizeObjectKey(input.key);
  if (!safeKey) {
    throw new Error(`Invalid object key: ${input.key}`);
  }
  const targetPath = path.resolve(LOCAL_HOSTING_ROOT, safeKey);
  if (!targetPath.startsWith(LOCAL_HOSTING_ROOT + path.sep)) {
    throw new Error('Blocked unsafe storage path outside hosting root.');
  }
  await fs.mkdir(path.dirname(targetPath), { recursive: true });

  const hasValidOffset =
    typeof input.chunkOffset === 'number' &&
    Number.isFinite(input.chunkOffset) &&
    input.chunkOffset >= 0;

  if (input.chunkIndex <= 0) {
    await fs.writeFile(targetPath, input.body);
  } else if (hasValidOffset) {
    // Idempotent positional write: retrying a dropped chunk overwrites the exact offset cleanly
    // instead of duplicating bytes with appendFile, with zero whole-file heap buffering.
    let fh: fs.FileHandle | null = null;
    try {
      fh = await fs.open(targetPath, 'r+');
    } catch {
      fh = await fs.open(targetPath, 'w+');
    }
    try {
      await fh.write(input.body, 0, input.body.length, Math.floor(input.chunkOffset!));
    } finally {
      await fh.close();
    }
  } else {
    await fs.appendFile(targetPath, input.body);
  }
  return {
    key: safeKey,
    publicUrl: `/hosted-spatial/${encodeS3UriPath(safeKey)}`,
    sizeBytes: input.body.length,
  };
}

// Disk-backed staging directory on the project filesystem (excluded in .gitignore and watchOptions)
// Keeps 233+ MB of staged bundle files out of RAM-backed /tmp and enables zero-copy atomic fs.rename
// onto public/hosted-spatial/ on the same filesystem.
const SPATIAL_STAGING_ROOT = path.join(process.cwd(), '.viztr-staging');

function sanitizeUploadId(rawUploadId: string): string {
  const clean = String(rawUploadId || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  if (!clean || clean === '.' || clean === '..' || clean.includes('..')) {
    throw new Error('Invalid spatial upload staging ID.');
  }
  return clean;
}

function resolveStagingDir(uploadId: string): string {
  const safeId = sanitizeUploadId(uploadId);
  const dir = path.resolve(SPATIAL_STAGING_ROOT, safeId);
  if (!dir.startsWith(SPATIAL_STAGING_ROOT + path.sep)) {
    throw new Error('Blocked unsafe spatial staging path.');
  }
  return dir;
}

/**
 * Prepares a clean disk-backed staging folder under `.viztr-staging/[uploadId]`
 * (excluded from `.gitignore`, `public/`, and webpack/Turbopack watchers) so large
 * bundles do not consume RAM-backed `/tmp` and promote via zero-copy `fs.rename`.
 */
export async function initSpatialStaging(uploadId: string): Promise<string> {
  const dir = resolveStagingDir(uploadId);
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

/**
 * Writes a file or positional byte slice into `/tmp/viztr-spatial-staging/[uploadId]/[relativePath]`
 * using direct file-handle writes (zero whole-file heap buffering, 100% retry-idempotent).
 */
export async function writeStagedSpatialChunk(input: {
  uploadId: string;
  storagePrefix: string;
  relativePath: string;
  body: Buffer;
  chunkIndex: number;
  chunkOffset?: number;
}): Promise<{ key: string; publicUrl: string; sizeBytes: number }> {
  const stagingDir = resolveStagingDir(input.uploadId);
  const safeRel = sanitizeObjectKey(input.relativePath);
  const safePrefix = sanitizeObjectKey(input.storagePrefix);
  if (!safeRel || !safePrefix) {
    throw new Error(`Invalid staged file path: ${input.relativePath}`);
  }

  const targetPath = path.resolve(stagingDir, safeRel);
  if (!targetPath.startsWith(stagingDir + path.sep)) {
    throw new Error('Blocked unsafe staged file path outside staging directory.');
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });

  const hasValidOffset =
    typeof input.chunkOffset === 'number' &&
    Number.isFinite(input.chunkOffset) &&
    input.chunkOffset >= 0;

  if (input.chunkIndex <= 0) {
    await fs.writeFile(targetPath, input.body);
  } else if (hasValidOffset) {
    let fh: fs.FileHandle | null = null;
    try {
      fh = await fs.open(targetPath, 'r+');
    } catch {
      fh = await fs.open(targetPath, 'w+');
    }
    try {
      await fh.write(input.body, 0, input.body.length, Math.floor(input.chunkOffset!));
    } finally {
      await fh.close();
    }
  } else {
    await fs.appendFile(targetPath, input.body);
  }

  const finalKey = `${safePrefix}/${safeRel}`;
  return {
    key: finalKey,
    publicUrl: `/hosted-spatial/${encodeS3UriPath(finalKey)}`,
    sizeBytes: input.body.length,
  };
}

/**
 * Streams a raw `ReadableStream<Uint8Array>` directly into
 * `/tmp/viztr-spatial-staging/[uploadId]/[relativePath]` at an exact byte offset
 * using a single bounded FileHandle (`try/finally { await fh.close(); }`).
 * Peak memory per request stays ~64 KB even across hundreds of 900 KB `.sog` slices.
 */
export async function writeStagedSpatialStream(input: {
  uploadId: string;
  storagePrefix: string;
  relativePath: string;
  stream: ReadableStream<Uint8Array> | null;
  chunkIndex: number;
  chunkOffset?: number;
  maxBytes?: number;
}): Promise<{ key: string; publicUrl: string; sizeBytes: number; nextOffset: number }> {
  const stagingDir = resolveStagingDir(input.uploadId);
  const safeRel = sanitizeObjectKey(input.relativePath);
  const safePrefix = sanitizeObjectKey(input.storagePrefix);
  if (!safeRel || !safePrefix) {
    throw new Error(`Invalid staged file path: ${input.relativePath}`);
  }

  const targetPath = path.resolve(stagingDir, safeRel);
  if (!targetPath.startsWith(stagingDir + path.sep)) {
    throw new Error('Blocked unsafe staged file path outside staging directory.');
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });

  const hasValidOffset =
    typeof input.chunkOffset === 'number' &&
    Number.isFinite(input.chunkOffset) &&
    input.chunkOffset >= 0;
  const maxBytes = input.maxBytes ?? 16 * 1024 * 1024;

  let fh: fs.FileHandle | null = null;
  let currentOffset = 0;

  if (input.chunkIndex <= 0 && (!hasValidOffset || input.chunkOffset === 0)) {
    // Truncate/create on first chunk
    fh = await fs.open(targetPath, 'w');
    currentOffset = 0;
  } else if (hasValidOffset) {
    try {
      fh = await fs.open(targetPath, 'r+');
    } catch {
      fh = await fs.open(targetPath, 'w+');
    }
    currentOffset = Math.floor(input.chunkOffset!);
  } else {
    fh = await fs.open(targetPath, 'a');
    const stat = await fh.stat();
    currentOffset = stat.size;
  }

  let bytesWritten = 0;
  const reader = input.stream ? input.stream.getReader() : null;

  try {
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;

        bytesWritten += value.byteLength;
        if (bytesWritten > maxBytes) {
          throw new Error(
            `Chunk exceeded maximum allowed transfer size (${Math.round(maxBytes / (1024 * 1024))} MB).`
          );
        }

        let writtenFromSlice = 0;
        while (writtenFromSlice < value.byteLength) {
          const res = await fh.write(
            value,
            writtenFromSlice,
            value.byteLength - writtenFromSlice,
            currentOffset
          );
          if (res.bytesWritten <= 0) {
            throw new Error('Short disk write while streaming spatial chunk.');
          }
          writtenFromSlice += res.bytesWritten;
          currentOffset += res.bytesWritten;
        }
      }
    }
  } finally {
    if (reader) {
      await reader.cancel().catch(() => {});
    }
    await fh.close().catch(() => {});
  }

  const finalKey = `${safePrefix}/${safeRel}`;
  return {
    key: finalKey,
    publicUrl: `/hosted-spatial/${encodeS3UriPath(finalKey)}`,
    sizeBytes: bytesWritten,
    nextOffset: currentOffset,
  };
}

/**
 * Inspects `/tmp/viztr-spatial-staging/[uploadId]` and returns the exact committed
 * byte size of every staged file so clients can resume seamlessly after a proxy drop.
 */
export async function listStagedSpatialFiles(uploadId: string): Promise<{
  exists: boolean;
  fileCount: number;
  totalBytes: number;
  files: Record<string, number>;
}> {
  const stagingDir = resolveStagingDir(uploadId);
  const stat = await fs.stat(stagingDir).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    return { exists: false, fileCount: 0, totalBytes: 0, files: {} };
  }

  const files: Record<string, number> = {};
  let fileCount = 0;
  let totalBytes = 0;

  async function walk(currentDir: string, relBase: string) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.resolve(currentDir, entry.name);
      if (!fullPath.startsWith(stagingDir + path.sep)) continue;
      const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(fullPath, relPath);
      } else if (entry.isFile()) {
        const st = await fs.stat(fullPath).catch(() => null);
        if (st) {
          files[relPath] = st.size;
          fileCount += 1;
          totalBytes += st.size;
        }
      }
    }
  }

  await walk(stagingDir, '');
  return { exists: true, fileCount, totalBytes, files };
}

/**
 * Removes abandoned staging folders in `/tmp/viztr-spatial-staging/` older than `maxAgeMs`
 * (and any prior abandoned staging folders for the same project slug) so RAM-backed `/tmp`
 * never accumulates orphaned partial uploads.
 */
export async function pruneStaleSpatialStaging(opts?: {
  maxAgeMs?: number;
  keepUploadId?: string;
  projectSlug?: string;
}): Promise<number> {
  const maxAgeMs = opts?.maxAgeMs ?? 30 * 60 * 1000;
  const keepSafe = opts?.keepUploadId ? sanitizeUploadId(opts.keepUploadId) : '';
  const slugPrefix = opts?.projectSlug ? `${opts.projectSlug}-v` : '';
  let removed = 0;

  let entries;
  try {
    entries = await fs.readdir(SPATIAL_STAGING_ROOT, { withFileTypes: true });
  } catch {
    return 0;
  }

  const now = Date.now();
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (keepSafe && entry.name === keepSafe) continue;
    const fullPath = path.resolve(SPATIAL_STAGING_ROOT, entry.name);
    if (!fullPath.startsWith(SPATIAL_STAGING_ROOT + path.sep)) continue;
    const st = await fs.stat(fullPath).catch(() => null);
    if (!st) continue;

    const isExpired = now - st.mtimeMs > maxAgeMs;
    const isSameProjectAbandoned =
      Boolean(slugPrefix) && entry.name.startsWith(slugPrefix) && now - st.mtimeMs > 5 * 60 * 1000;

    if (isExpired || isSameProjectAbandoned) {
      await fs.rm(fullPath, { recursive: true, force: true }).catch(() => {});
      removed += 1;
    }
  }

  return removed;
}

/**
 * Atomically promotes a completed `/tmp/viztr-spatial-staging/[uploadId]` directory
 * into `public/hosted-spatial/[storagePrefix]` during `finalize`.
 * Falls back to `fs.cp` + `fs.rm` cleanly if `/tmp` and `public/` span different mounts (`EXDEV`).
 */
export async function commitStagedSpatialBundle(input: {
  uploadId: string;
  storagePrefix: string;
}): Promise<{ committed: boolean; destinationPath: string }> {
  const stagingDir = resolveStagingDir(input.uploadId);
  const safePrefix = sanitizeObjectKey(input.storagePrefix);
  if (!safePrefix) {
    throw new Error(`Invalid storage prefix: ${input.storagePrefix}`);
  }

  const destDir = path.resolve(LOCAL_HOSTING_ROOT, safePrefix);
  if (!destDir.startsWith(LOCAL_HOSTING_ROOT + path.sep)) {
    throw new Error('Blocked unsafe destination path outside hosting root.');
  }

  const stat = await fs.stat(stagingDir).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    return { committed: false, destinationPath: destDir };
  }

  await fs.mkdir(path.dirname(destDir), { recursive: true });
  await fs.rm(destDir, { recursive: true, force: true }).catch(() => {});

  try {
    await fs.rename(stagingDir, destDir);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EXDEV' || code === 'EPERM' || code === 'EACCES') {
      await fs.cp(stagingDir, destDir, { recursive: true, force: true });
      await fs.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    } else {
      throw err;
    }
  }

  return { committed: true, destinationPath: destDir };
}

export async function cleanupSpatialStaging(uploadId: string): Promise<void> {
  try {
    const stagingDir = resolveStagingDir(uploadId);
    await fs.rm(stagingDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Recursively lists all uploaded files under a local storage prefix with exact byte sizes
 * directly from disk (`public/hosted-spatial`, with fallback to legacy `.data/spatial-hosting`).
 */
export async function listLocalSpatialPrefixFiles(
  storagePrefix: string
): Promise<Array<{ relativePath: string; sizeBytes: number; contentType: string }>> {
  const safePrefix = sanitizeObjectKey(storagePrefix);
  if (!safePrefix) return [];

  let activeRootDir: string | null = null;
  for (const baseRoot of [LOCAL_HOSTING_ROOT, LEGACY_HOSTING_ROOT]) {
    const candidate = path.resolve(baseRoot, safePrefix);
    if (!candidate.startsWith(baseRoot + path.sep)) continue;
    const stat = await fs.stat(candidate).catch(() => null);
    if (stat && stat.isDirectory()) {
      activeRootDir = candidate;
      break;
    }
  }
  if (!activeRootDir) return [];

  const rootDir = activeRootDir;
  const collected: Array<{ relativePath: string; sizeBytes: number; contentType: string }> = [];

  async function walk(currentDir: string, relBase: string) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.resolve(currentDir, entry.name);
      if (!fullPath.startsWith(rootDir + path.sep)) continue;
      const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(fullPath, relPath);
      } else if (entry.isFile()) {
        const stat = await fs.stat(fullPath);
        collected.push({
          relativePath: relPath,
          sizeBytes: stat.size,
          contentType: inferSpatialMimeType(relPath),
        });
      }
    }
  }

  await walk(rootDir, '');
  collected.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return collected;
}

export interface PresignedUploadTarget {
  key: string;
  provider: SpatialStorageProviderId;
  uploadUrl: string;
  publicUrl: string;
  method: 'PUT';
  expiresInSeconds: number;
  headers: Record<string, string>;
}

/**
 * Creates a short-lived, path-scoped presigned upload URL for direct browser-to-storage
 * uploads (supports Cloudflare R2 / AWS S3 via SigV4 query signing and Supabase Storage).
 * Keeps all storage secrets strictly on the server.
 */
export async function createSignedSpatialUploadUrl(
  requestedProvider: SpatialStorageProviderId,
  rawKey: string,
  contentType?: string,
  expiresInSeconds = 900
): Promise<PresignedUploadTarget | null> {
  const safeKey = sanitizeObjectKey(rawKey);
  if (!safeKey) return null;

  const ttl = Math.min(Math.max(Math.floor(expiresInSeconds), 60), 3600);
  const mime = contentType || inferSpatialMimeType(safeKey);

  // S3 / Cloudflare R2 SigV4 query-string presigned PUT
  if (requestedProvider === 's3_r2' || requestedProvider === 'dual') {
    const cfg = getS3R2Config();
    if (cfg) {
      const endpointUrl = new URL(cfg.endpoint);
      const canonicalUri = `/${encodeURIComponent(cfg.bucket)}/${encodeS3UriPath(safeKey)}`;
      const now = new Date();
      const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
      const dateStamp = amzDate.slice(0, 8);
      const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
      const credential = `${cfg.accessKeyId}/${credentialScope}`;

      const queryParams = new URLSearchParams({
        'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
        'X-Amz-Credential': credential,
        'X-Amz-Date': amzDate,
        'X-Amz-Expires': String(ttl),
        'X-Amz-SignedHeaders': 'host',
      });
      // Sort query params canonically for SigV4
      const sortedEntries = Array.from(queryParams.entries()).sort(([a], [b]) => a.localeCompare(b));
      const canonicalQuery = sortedEntries
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');

      const canonicalRequest = [
        'PUT',
        canonicalUri,
        canonicalQuery,
        `host:${endpointUrl.host}\n`,
        'host',
        'UNSIGNED-PAYLOAD',
      ].join('\n');

      const stringToSign = [
        'AWS4-HMAC-SHA256',
        amzDate,
        credentialScope,
        sha256Hex(canonicalRequest),
      ].join('\n');

      const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
      const kRegion = hmacSha256(kDate, cfg.region);
      const kService = hmacSha256(kRegion, 's3');
      const kSigning = hmacSha256(kService, 'aws4_request');
      const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

      return {
        key: safeKey,
        provider: 's3_r2',
        uploadUrl: `${endpointUrl.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
        publicUrl: `${cfg.publicBaseUrl}/${encodeS3UriPath(safeKey)}`,
        method: 'PUT',
        expiresInSeconds: ttl,
        headers: { 'Content-Type': mime },
      };
    }
  }

  // Supabase Storage signed upload URL
  if ((requestedProvider === 'supabase' || requestedProvider === 'dual') && isSupabaseAdminConfigured()) {
    const bucket = getSupabaseSpatialBucket();
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(safeKey);
    if (!error && data?.signedUrl) {
      const { data: pub } = admin.storage.from(bucket).getPublicUrl(safeKey);
      return {
        key: safeKey,
        provider: 'supabase',
        uploadUrl: data.signedUrl,
        publicUrl: pub?.publicUrl ? enforceHttpsAssetUrl(pub.publicUrl) : '',
        method: 'PUT',
        expiresInSeconds: ttl,
        headers: { 'Content-Type': mime },
      };
    }
  }

  return null;
}
