import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, normalizeBundlePaths } from '@/lib/spatial/pano-xml';
import { SPATIAL_BUNDLE_ALLOWED_EXTENSIONS } from '@/lib/spatial/types';
import {
  getLocalHostingRoot,
  sanitizeObjectKey,
  writeStagedSpatialChunk,
} from '@/lib/storage/dual-storage';

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{5,128}$/;
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_CONFIG_PATH = path.join(process.cwd(), '.data', 'spatial-google-drive-config.json');
const MAX_RECURSION_DEPTH = 12;

export interface GoogleDriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  isZip: boolean;
  sizeBytes: number;
  modifiedTime: string;
  webViewLink?: string;
  shared?: boolean;
  parents?: string[];
}

export interface GoogleDriveConnectionConfig {
  sharedFolderId: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface GoogleDriveStatusSummary {
  serviceAccountConfigured: boolean;
  serviceAccountEmail?: string;
  sharedFolderId: string;
  envSharedFolderId: string;
}

/**
 * Validates a Google Drive File or Folder ID strictly against `^[a-zA-Z0-9_-]{5,128}$`.
 * Also extracts a Drive ID if the user pasted a full `drive.google.com` URL.
 */
export function parseAndValidateDriveId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (DRIVE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  // Extract from common Google Drive URL formats:
  // - https://drive.google.com/drive/folders/<ID>
  // - https://drive.google.com/drive/u/0/folders/<ID>
  // - https://drive.google.com/file/d/<ID>/view
  // - https://drive.google.com/open?id=<ID>
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{5,128})/);
      if (folderMatch && DRIVE_ID_RE.test(folderMatch[1])) return folderMatch[1];

      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{5,128})/);
      if (fileMatch && DRIVE_ID_RE.test(fileMatch[1])) return fileMatch[1];

      const idParam = parsed.searchParams.get('id');
      if (idParam && DRIVE_ID_RE.test(idParam)) return idParam;
    }
  } catch {
    // Not a URL
  }

  return null;
}

export function isValidDriveId(raw: unknown): raw is string {
  return typeof raw === 'string' && DRIVE_ID_RE.test(raw.trim());
}

/**
 * Persists only the non-secret Shared Drive Folder ID preference on disk.
 * Private keys / OAuth secrets are NEVER persisted to local files.
 */
export async function readDriveConnectionConfig(): Promise<GoogleDriveConnectionConfig> {
  const envFolder = parseAndValidateDriveId(process.env.GOOGLE_DRIVE_SHARED_FOLDER_ID || '') || '';
  try {
    const raw = await fs.readFile(DRIVE_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<GoogleDriveConnectionConfig>;
    const savedId = parseAndValidateDriveId(parsed.sharedFolderId || '') || '';
    return {
      sharedFolderId: savedId || envFolder,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : undefined,
    };
  } catch {
    return { sharedFolderId: envFolder };
  }
}

export async function saveDriveConnectionConfig(input: {
  sharedFolderId: string;
  updatedBy?: string;
}): Promise<GoogleDriveConnectionConfig> {
  const cleanId = input.sharedFolderId.trim()
    ? parseAndValidateDriveId(input.sharedFolderId)
    : '';
  if (input.sharedFolderId.trim() && !cleanId) {
    throw new Error('Invalid Google Drive Folder ID format. Expected alphanumeric ID (letters, numbers, _ or -).');
  }

  const record: GoogleDriveConnectionConfig = {
    sharedFolderId: cleanId || '',
    updatedAt: new Date().toISOString(),
    updatedBy: input.updatedBy || 'Studio Admin',
  };
  await fs.mkdir(path.dirname(DRIVE_CONFIG_PATH), { recursive: true });
  await fs.writeFile(DRIVE_CONFIG_PATH, JSON.stringify(record, null, 2), 'utf8');
  return record;
}

export async function getGoogleDriveStatusSummary(): Promise<GoogleDriveStatusSummary> {
  const email = process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim() || '';
  const privateKey = process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim() || '';
  const envFolder = parseAndValidateDriveId(process.env.GOOGLE_DRIVE_SHARED_FOLDER_ID || '') || '';
  const cfg = await readDriveConnectionConfig();

  return {
    serviceAccountConfigured: Boolean(email && privateKey),
    serviceAccountEmail: email || undefined,
    sharedFolderId: cfg.sharedFolderId || envFolder,
    envSharedFolderId: envFolder,
  };
}

// =====================================================================
// ZERO-DEPENDENCY GOOGLE SERVICE ACCOUNT JWT ACCESS TOKEN EXCHANGE
// =====================================================================

let cachedSaToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function getServiceAccountAccessToken(): Promise<string | null> {
  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim();
  if (!clientEmail || !rawKey) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedSaToken && cachedSaToken.expiresAt > nowSec + 60) {
    return cachedSaToken.token;
  }

  const privateKey = rawKey.replace(/\\n/g, '\n');
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      aud: GOOGLE_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`Google Service Account token exchange failed (${tokenRes.status}): ${errText.slice(0, 160)}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error('Google OAuth token endpoint did not return an access_token.');
  }

  cachedSaToken = {
    token: tokenJson.access_token,
    expiresAt: nowSec + (Number(tokenJson.expires_in) || 3500),
  };
  return cachedSaToken.token;
}

/**
 * Resolves a Google Drive Bearer token either from the authenticated client's
 * Google Workspace OAuth header (`X-Google-Drive-Token` or `Authorization: Bearer ...`)
 * or from configured server-side Service Account env credentials.
 */
export async function resolveGoogleDriveAccessToken(
  reqHeaders: Headers
): Promise<{ token: string; source: 'oauth' | 'service_account' } | null> {
  const explicitDriveHeader = reqHeaders.get('x-google-drive-token')?.trim();
  if (explicitDriveHeader && explicitDriveHeader.length >= 16) {
    return { token: explicitDriveHeader, source: 'oauth' };
  }

  const authHeader = reqHeaders.get('authorization')?.trim();
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    // Google OAuth access tokens typically start with `ya29.` (avoid treating 3-part JWTs as Drive tokens)
    if (bearer.length >= 16 && bearer.split('.').length !== 3) {
      return { token: bearer, source: 'oauth' };
    }
  }

  const saToken = await getServiceAccountAccessToken();
  if (saToken) {
    return { token: saToken, source: 'service_account' };
  }

  return null;
}

// =====================================================================
// GOOGLE DRIVE V3 API OPERATIONS
// =====================================================================

interface RawDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  shared?: boolean;
  parents?: string[];
}

function mapDriveFile(f: RawDriveFile): GoogleDriveItem {
  const isFolder = f.mimeType === DRIVE_FOLDER_MIME;
  const lower = (f.name || '').toLowerCase();
  const isZip =
    lower.endsWith('.zip') ||
    f.mimeType === 'application/zip' ||
    f.mimeType === 'application/x-zip-compressed';
  return {
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder,
    isZip,
    sizeBytes: Number(f.size || 0) || 0,
    modifiedTime: f.modifiedTime || '',
    webViewLink: f.webViewLink,
    shared: Boolean(f.shared),
    parents: f.parents,
  };
}

export async function listGoogleDriveSpatialItems(input: {
  accessToken: string;
  folderId?: string;
  search?: string;
}): Promise<GoogleDriveItem[]> {
  const clauses: string[] = ['trashed = false'];

  if (input.folderId && isValidDriveId(input.folderId)) {
    clauses.push(`'${input.folderId}' in parents`);
  } else {
    clauses.push('(sharedWithMe = true or \'root\' in parents)');
  }

  // Show folders and ZIP archives (plus Pano2VR spatial bundles)
  clauses.push(
    `(mimeType = '${DRIVE_FOLDER_MIME}' or mimeType = 'application/zip' or mimeType = 'application/x-zip-compressed' or name contains '.zip')`
  );

  if (input.search && input.search.trim()) {
    const safeSearch = input.search.trim().replace(/['\\]/g, '').slice(0, 80);
    if (safeSearch) {
      clauses.push(`name contains '${safeSearch}'`);
    }
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,shared,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: '60',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    const msg =
      errBody?.error?.message ||
      `Google Drive API returned HTTP ${res.status}. Verify Drive access permissions and try again.`;
    throw new Error(msg);
  }

  const data = (await res.json()) as { files?: RawDriveFile[] };
  return (data.files || []).map(mapDriveFile);
}

async function fetchDriveFileMetadata(
  accessToken: string,
  fileId: string
): Promise<GoogleDriveItem> {
  if (!isValidDriveId(fileId)) {
    throw new Error('Invalid Google Drive file ID.');
  }
  const params = new URLSearchParams({
    fields: 'id,name,mimeType,size,modifiedTime,webViewLink,shared,parents',
    supportsAllDrives: 'true',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(
      errBody?.error?.message ||
        `Unable to read Google Drive item "${fileId}" (HTTP ${res.status}). Confirm the item is shared with your connected account.`
    );
  }

  const raw = (await res.json()) as RawDriveFile;
  return mapDriveFile(raw);
}

async function downloadDriveFileBuffer(accessToken: string, fileId: string): Promise<Buffer> {
  if (!isValidDriveId(fileId)) {
    throw new Error('Invalid Google Drive file ID.');
  }
  const params = new URLSearchParams({
    alt: 'media',
    supportsAllDrives: 'true',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to download Google Drive file "${fileId}" (HTTP ${res.status}): ${errText.slice(0, 140)}`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > MAX_BUNDLE_BYTES) {
    throw new Error('Google Drive file exceeds the 2 GB maximum bundle size limit.');
  }

  return Buffer.from(await res.arrayBuffer());
}

async function listFolderChildrenAllPages(
  accessToken: string,
  folderId: string
): Promise<GoogleDriveItem[]> {
  const results: GoogleDriveItem[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 25; page++) {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,shared,parents)',
      pageSize: '200',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw new Error(
        errBody?.error?.message || `Failed to list Google Drive folder children (HTTP ${res.status}).`
      );
    }

    const data = (await res.json()) as { files?: RawDriveFile[]; nextPageToken?: string };
    for (const f of data.files || []) {
      results.push(mapDriveFile(f));
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return results;
}

function isAllowedSpatialExtension(relPath: string): boolean {
  const idx = relPath.lastIndexOf('.');
  const ext = idx >= 0 ? relPath.slice(idx).toLowerCase() : '';
  return SPATIAL_BUNDLE_ALLOWED_EXTENSIONS.includes(ext);
}

async function writeConfinedBundleFile(
  storagePrefix: string,
  relativePath: string,
  body: Buffer,
  stagingUploadId?: string
): Promise<void> {
  if (stagingUploadId) {
    await writeStagedSpatialChunk({
      uploadId: stagingUploadId,
      storagePrefix,
      relativePath,
      body,
      chunkIndex: 0,
      chunkOffset: 0,
    });
    return;
  }

  const safePrefix = sanitizeObjectKey(storagePrefix);
  const safeKey = sanitizeObjectKey(`${storagePrefix}/${relativePath}`);
  if (!safePrefix || !safeKey) {
    throw new Error(`Blocked unsafe path from Google Drive: ${relativePath}`);
  }
  const rootDir = getLocalHostingRoot();
  const prefixDir = path.resolve(rootDir, safePrefix);
  const absPath = path.resolve(rootDir, safeKey);
  if (
    !prefixDir.startsWith(rootDir + path.sep) ||
    !absPath.startsWith(prefixDir + path.sep)
  ) {
    throw new Error('Blocked unsafe storage path outside public/hosted-spatial.');
  }
  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, body);
}

/**
 * Downloads either a `.zip` Pano2VR archive OR recursively fetches a Google Drive
 * folder tree into staging (`/tmp/viztr-spatial-staging/[uploadId]`) or directly into
 * `public/hosted-spatial/[slug]/spatial_bundle/v[N]/`.
 * Enforces strict extension allowlist, file count & size caps, and path confinement.
 */
export async function syncDriveItemToHostedSpatial(input: {
  accessToken: string;
  driveFileId: string;
  storagePrefix: string;
  stagingUploadId?: string;
}): Promise<{
  driveItem: GoogleDriveItem;
  writtenFiles: Array<{ relativePath: string; sizeBytes: number }>;
  skippedFiles: string[];
}> {
  const driveItem = await fetchDriveFileMetadata(input.accessToken, input.driveFileId);
  const writtenFiles: Array<{ relativePath: string; sizeBytes: number }> = [];
  const skippedFiles: string[] = [];

  if (driveItem.isFolder) {
    // 1. Recursively collect file nodes from the Drive folder tree
    const collected: Array<{ id: string; rawPath: string; sizeBytes: number }> = [];

    async function walkFolder(folderId: string, relPrefix: string, depth: number) {
      if (depth > MAX_RECURSION_DEPTH) {
        throw new Error('Google Drive folder nesting exceeded maximum depth (12 levels).');
      }
      const children = await listFolderChildrenAllPages(input.accessToken, folderId);
      for (const child of children) {
        const nextRel = relPrefix ? `${relPrefix}/${child.name}` : child.name;
        if (child.isFolder) {
          await walkFolder(child.id, nextRel, depth + 1);
        } else {
          // Skip Google Docs/Sheets/Slides native virtual MIME types (not binary spatial files)
          if (child.mimeType.startsWith('application/vnd.google-apps.')) {
            skippedFiles.push(nextRel);
            continue;
          }
          collected.push({
            id: child.id,
            rawPath: nextRel,
            sizeBytes: child.sizeBytes,
          });
          if (collected.length > MAX_BUNDLE_FILES) {
            throw new Error(`Google Drive folder exceeds the ${MAX_BUNDLE_FILES}-file cap.`);
          }
        }
      }
    }

    await walkFolder(driveItem.id, '', 0);

    if (collected.length === 0) {
      throw new Error(`Google Drive folder "${driveItem.name}" contains no downloadable files.`);
    }

    const { entries, rejected } = normalizeBundlePaths(
      collected.map((c) => ({ relativePath: c.rawPath, sizeBytes: c.sizeBytes }))
    );
    if (rejected.length > 0) {
      throw new Error(rejected[0]);
    }

    const byOriginal = new Map<string, { id: string; rawPath: string; sizeBytes: number }>();
    for (const c of collected) {
      byOriginal.set(c.rawPath, c);
    }

    let totalBytes = 0;
    const CONCURRENCY = 6;

    for (let i = 0; i < entries.length; i += CONCURRENCY) {
      const batch = entries.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map(async (entry) => {
          if (!isAllowedSpatialExtension(entry.relativePath)) {
            skippedFiles.push(entry.relativePath);
            return;
          }
          const src = byOriginal.get(entry.originalPath);
          if (!src) return;
          const buf = await downloadDriveFileBuffer(input.accessToken, src.id);
          totalBytes += buf.length;
          if (totalBytes > MAX_BUNDLE_BYTES) {
            throw new Error('Google Drive bundle exceeds the 2 GB maximum size limit.');
          }
          await writeConfinedBundleFile(
            input.storagePrefix,
            entry.relativePath,
            buf,
            input.stagingUploadId
          );
          writtenFiles.push({ relativePath: entry.relativePath, sizeBytes: buf.length });
        })
      );
    }

    if (writtenFiles.length === 0) {
      // If the folder contains a single .zip archive (common Pano2VR export drop), extract it automatically
      const singleZip = collected.find((c) => c.rawPath.toLowerCase().endsWith('.zip'));
      if (singleZip) {
        const zipBuf = await downloadDriveFileBuffer(input.accessToken, singleZip.id);
        const extracted = await extractZipBufferToHostedSpatial({
          zipBuffer: zipBuf,
          archiveName: singleZip.rawPath,
          storagePrefix: input.storagePrefix,
          stagingUploadId: input.stagingUploadId,
        });
        return {
          driveItem,
          writtenFiles: extracted.writtenFiles,
          skippedFiles: [...skippedFiles, ...extracted.skippedFiles],
        };
      }
      throw new Error(
        `No supported Pano2VR / spatial asset files were found inside "${driveItem.name}".`
      );
    }

    return { driveItem, writtenFiles, skippedFiles };
  }

  // Single `.zip` archive download & extraction
  if (!driveItem.isZip) {
    throw new Error(
      `Selected Google Drive item "${driveItem.name}" must be a Pano2VR folder or a .zip archive.`
    );
  }
  if (driveItem.sizeBytes > MAX_BUNDLE_BYTES) {
    throw new Error('Selected Google Drive .zip archive exceeds the 2 GB maximum size limit.');
  }

  const zipBuffer = await downloadDriveFileBuffer(input.accessToken, driveItem.id);
  const extracted = await extractZipBufferToHostedSpatial({
    zipBuffer,
    archiveName: driveItem.name,
    storagePrefix: input.storagePrefix,
    stagingUploadId: input.stagingUploadId,
  });

  return {
    driveItem,
    writtenFiles: extracted.writtenFiles,
    skippedFiles: extracted.skippedFiles,
  };
}

// =====================================================================
// SHARED ZIP EXTRACTION HELPER (USED BY OAUTH, SERVICE ACCOUNT & PUBLIC)
// =====================================================================

async function extractZipBufferToHostedSpatial(input: {
  zipBuffer: Buffer;
  archiveName: string;
  storagePrefix: string;
  stagingUploadId?: string;
}): Promise<{
  writtenFiles: Array<{ relativePath: string; sizeBytes: number }>;
  skippedFiles: string[];
}> {
  const writtenFiles: Array<{ relativePath: string; sizeBytes: number }> = [];
  const skippedFiles: string[] = [];

  const archive = await JSZip.loadAsync(input.zipBuffer);
  const rawEntries = Object.values(archive.files).filter((e) => !e.dir);

  if (rawEntries.length === 0) {
    throw new Error(`ZIP archive "${input.archiveName}" is empty.`);
  }
  if (rawEntries.length > MAX_BUNDLE_FILES) {
    throw new Error(`ZIP archive exceeds the ${MAX_BUNDLE_FILES}-file limit.`);
  }

  const { entries, rejected } = normalizeBundlePaths(
    rawEntries.map((e) => ({
      relativePath: e.name,
      sizeBytes:
        (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 1024,
    }))
  );
  if (rejected.length > 0) {
    throw new Error(rejected[0]);
  }

  let totalBytes = 0;
  for (const entry of entries) {
    if (!isAllowedSpatialExtension(entry.relativePath)) {
      skippedFiles.push(entry.relativePath);
      continue;
    }
    const zipEntry = archive.file(entry.originalPath);
    if (!zipEntry) continue;
    const buf = await zipEntry.async('nodebuffer');
    totalBytes += buf.length;
    if (totalBytes > MAX_BUNDLE_BYTES) {
      throw new Error('Extracted ZIP contents exceed the 2 GB maximum bundle size.');
    }
    await writeConfinedBundleFile(
      input.storagePrefix,
      entry.relativePath,
      buf,
      input.stagingUploadId
    );
    writtenFiles.push({ relativePath: entry.relativePath, sizeBytes: buf.length });
  }

  if (writtenFiles.length === 0) {
    throw new Error(`No supported spatial files were found inside "${input.archiveName}".`);
  }

  return { writtenFiles, skippedFiles };
}

// =====================================================================
// PUBLIC LINK-SHARED GOOGLE DRIVE FALLBACK ("ANYONE WITH THE LINK")
// =====================================================================

const PUBLIC_FETCH_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedGoogleDriveHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'drive.google.com' ||
    host === 'drive.usercontent.google.com' ||
    host === 'docs.google.com' ||
    host.endsWith('.googleusercontent.com')
  );
}

/**
 * Fetches a Google Drive URL while manually validating every redirect hop stays
 * on HTTPS and within the strict Google Drive download host allowlist.
 */
async function fetchGoogleDriveUrlSafely(
  initialUrl: string,
  maxRedirects = 6
): Promise<{ response: Response; finalUrl: string; redirectedToLogin: boolean }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== 'https:' || !isAllowedGoogleDriveHost(parsed.hostname)) {
      throw new Error(`Blocked non-Google Drive redirect target: ${parsed.hostname}`);
    }

    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': PUBLIC_FETCH_USER_AGENT,
        Accept: '*/*',
      },
      cache: 'no-store',
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) {
        return { response: res, finalUrl: currentUrl, redirectedToLogin: false };
      }
      const nextUrl = new URL(loc, currentUrl);
      if (nextUrl.hostname.toLowerCase() === 'accounts.google.com') {
        return { response: res, finalUrl: nextUrl.toString(), redirectedToLogin: true };
      }
      if (nextUrl.protocol !== 'https:' || !isAllowedGoogleDriveHost(nextUrl.hostname)) {
        throw new Error(`Blocked unexpected redirect host: ${nextUrl.hostname}`);
      }
      currentUrl = nextUrl.toString();
      continue;
    }

    return { response: res, finalUrl: currentUrl, redirectedToLogin: false };
  }

  throw new Error('Too many redirects while contacting Google Drive.');
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function parseEmbeddedFolderViewHtml(html: string): {
  folderTitle: string;
  items: GoogleDriveItem[];
} {
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() : 'Shared Drive Folder';
  const folderTitle = rawTitle.replace(/\s*-\s*Google Drive$/i, '').trim() || 'Shared Drive Folder';

  const items: GoogleDriveItem[] = [];
  const seen = new Set<string>();

  // Parse Google Drive's standard embeddedfolderview list entries:
  // <div class="flip-entry" id="entry-<ID>" ...><a href="..."><div class="flip-entry-title">NAME</div>...</a><div class="flip-entry-last-modified">...</div>
  const entryRegex =
    /<div[^>]*class="[^"]*flip-entry[^"]*"[^>]*id="entry-([a-zA-Z0-9_-]{5,128})"[^>]*>([\s\S]*?)(?=<div[^>]*class="[^"]*flip-entry[^"]*"[^>]*id="entry-|<\/body>|$)/gi;

  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    const block = match[2] || '';
    if (!isValidDriveId(id) || seen.has(id)) continue;

    const nameMatch = block.match(/class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/i);
    const name = nameMatch
      ? decodeHtmlEntities(nameMatch[1].replace(/<[^>]+>/g, '')).trim()
      : '';
    if (!name) continue;

    const hrefMatch = block.match(/href="([^"]+)"/i);
    const href = hrefMatch ? decodeHtmlEntities(hrefMatch[1]) : '';
    const isFolder =
      /\/folders\//i.test(href) ||
      /folder/i.test(block.match(/class="flip-entry-icon"[\s\S]*?alt="([^"]*)"/i)?.[1] || '');
    const isZip = !isFolder && name.toLowerCase().endsWith('.zip');
    const modMatch = block.match(/class="flip-entry-last-modified"[^>]*>([\s\S]*?)<\/div>/i);
    const modifiedTime = modMatch
      ? decodeHtmlEntities(modMatch[1].replace(/<[^>]+>/g, '')).trim()
      : '';

    seen.add(id);
    items.push({
      id,
      name,
      mimeType: isFolder
        ? DRIVE_FOLDER_MIME
        : isZip
        ? 'application/zip'
        : 'application/octet-stream',
      isFolder,
      isZip,
      sizeBytes: 0,
      modifiedTime,
      webViewLink: isFolder
        ? `https://drive.google.com/drive/folders/${id}`
        : `https://drive.google.com/file/d/${id}/view`,
      shared: true,
    });
  }

  return { folderTitle, items };
}

function parseDriveFolderPageIvd(html: string, parentFolderId: string): GoogleDriveItem[] {
  const items: GoogleDriveItem[] = [];
  const seen = new Set<string>();
  const ivdMatch = html.match(/window\['_DRIVE_ivd'\]\s*=\s*'([^']+)'/);
  if (!ivdMatch) return items;

  try {
    // Decode Google's hex-escaped JS string literal (e.g. \x22, \x5b, \x5d)
    const unescaped = ivdMatch[1].replace(/\\x([0-9a-fA-F]{2})/g, (_, h) =>
      String.fromCharCode(parseInt(h, 16))
    );
    const parsed = JSON.parse(unescaped) as unknown[];
    const rows = Array.isArray(parsed?.[0]) ? (parsed[0] as unknown[]) : [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 4) continue;
      const id = typeof row[0] === 'string' ? row[0] : '';
      const name = typeof row[2] === 'string' ? row[2] : '';
      const mimeType = typeof row[3] === 'string' ? row[3] : 'application/octet-stream';
      const sizeBytes = Number(row[13] || 0) || 0;
      if (!isValidDriveId(id) || id === parentFolderId || !name || seen.has(id)) continue;
      seen.add(id);
      const isFolder = mimeType === DRIVE_FOLDER_MIME;
      const isZip = !isFolder && (name.toLowerCase().endsWith('.zip') || mimeType.includes('zip'));
      items.push({
        id,
        name,
        mimeType,
        isFolder,
        isZip,
        sizeBytes,
        modifiedTime: '',
        webViewLink: isFolder
          ? `https://drive.google.com/drive/folders/${id}`
          : `https://drive.google.com/file/d/${id}/view`,
        shared: true,
      });
    }
  } catch {
    // Ignore malformed embedded payload
  }

  return items;
}

export async function listPublicDriveFolderItems(
  folderId: string,
  search?: string
): Promise<{
  status: 'ok' | 'restricted' | 'not_found';
  folderTitle: string;
  items: GoogleDriveItem[];
}> {
  if (!isValidDriveId(folderId)) {
    throw new Error('Invalid Google Drive Folder ID.');
  }

  const embeddedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const { response, redirectedToLogin } = await fetchGoogleDriveUrlSafely(embeddedUrl);

  if (redirectedToLogin || response.status === 401 || response.status === 403) {
    return { status: 'restricted', folderTitle: 'Restricted Folder', items: [] };
  }
  if (response.status === 404) {
    return { status: 'not_found', folderTitle: '', items: [] };
  }
  if (!response.ok) {
    return { status: 'restricted', folderTitle: '', items: [] };
  }

  const html = await response.text();
  if (/accounts\.google\.com\/ServiceLogin|You need access/i.test(html)) {
    return { status: 'restricted', folderTitle: 'Restricted Folder', items: [] };
  }

  let { folderTitle, items } = parseEmbeddedFolderViewHtml(html);

  // Fallback to main folder page `_DRIVE_ivd` metadata if embedded view returned 0 entries
  if (items.length === 0) {
    const folderPageUrl = `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
    const pageFetch = await fetchGoogleDriveUrlSafely(folderPageUrl);
    if (!pageFetch.redirectedToLogin && pageFetch.response.ok) {
      const pageHtml = await pageFetch.response.text();
      const ivdItems = parseDriveFolderPageIvd(pageHtml, folderId);
      if (ivdItems.length > 0) {
        items = ivdItems;
      }
      const titleMatch = pageHtml.match(/<title>([^<]+)<\/title>/i);
      if (titleMatch) {
        const cleaned = decodeHtmlEntities(titleMatch[1]).replace(/\s*-\s*Google Drive$/i, '').trim();
        if (cleaned) folderTitle = cleaned;
      }
    }
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter((item) => item.name.toLowerCase().includes(q));
  }

  return { status: 'ok', folderTitle, items };
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;\r\n]+)/i);
  const raw = plainMatch?.[1] || plainMatch?.[2];
  return raw ? raw.trim() : null;
}

function extractVirusScanConfirmUrl(html: string): string | null {
  const formMatch = html.match(/<form[^>]*id="download-form"[^>]*action="([^"]+)"[^>]*>([\s\S]*?)<\/form>/i);
  if (!formMatch) return null;
  const action = decodeHtmlEntities(formMatch[1]);
  const formBody = formMatch[2] || '';
  try {
    const url = new URL(action);
    if (url.protocol !== 'https:' || !isAllowedGoogleDriveHost(url.hostname)) {
      return null;
    }
    const inputRegex = /<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]*)"[^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = inputRegex.exec(formBody)) !== null) {
      url.searchParams.set(decodeHtmlEntities(m[1]), decodeHtmlEntities(m[2]));
    }
    return url.toString();
  } catch {
    return null;
  }
}

export async function downloadPublicDriveFile(fileId: string): Promise<{
  status: 'ok' | 'restricted' | 'not_found';
  buffer?: Buffer;
  fileName?: string;
  contentType?: string;
}> {
  if (!isValidDriveId(fileId)) {
    throw new Error('Invalid Google Drive file ID.');
  }

  const candidateUrls = [
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
  ];

  let lastStatus: 'restricted' | 'not_found' = 'not_found';

  for (const url of candidateUrls) {
    const first = await fetchGoogleDriveUrlSafely(url);
    if (first.redirectedToLogin || first.response.status === 401 || first.response.status === 403) {
      lastStatus = 'restricted';
      continue;
    }
    if (first.response.status === 404) {
      lastStatus = 'not_found';
      continue;
    }
    if (!first.response.ok) {
      continue;
    }

    let activeRes = first.response;
    const ct = (activeRes.headers.get('content-type') || '').toLowerCase();
    const cd = activeRes.headers.get('content-disposition');

    // Handle Google Drive large-file virus-scan HTML confirmation form
    if (ct.includes('text/html') && !cd) {
      const html = await activeRes.text();
      if (/accounts\.google\.com\/ServiceLogin|You need access/i.test(html)) {
        lastStatus = 'restricted';
        continue;
      }
      const confirmUrl = extractVirusScanConfirmUrl(html);
      if (confirmUrl) {
        const confirmed = await fetchGoogleDriveUrlSafely(confirmUrl);
        if (confirmed.redirectedToLogin || !confirmed.response.ok) {
          lastStatus = confirmed.response.status === 404 ? 'not_found' : 'restricted';
          continue;
        }
        activeRes = confirmed.response;
      } else {
        // Plain HTML page (e.g. Drive error interstitial or raw index.html file)
        const buf = Buffer.from(html, 'utf8');
        if (/Google Drive\s*-\s*(Quota exceeded|Virus scan|Error)/i.test(html)) {
          lastStatus = 'restricted';
          continue;
        }
        return {
          status: 'ok',
          buffer: buf,
          fileName: parseFilenameFromContentDisposition(cd) || `${fileId}.html`,
          contentType: ct,
        };
      }
    }

    const contentLength = Number(activeRes.headers.get('content-length') || 0);
    if (contentLength > MAX_BUNDLE_BYTES) {
      throw new Error('Google Drive file exceeds the 2 GB maximum bundle size limit.');
    }

    const buffer = Buffer.from(await activeRes.arrayBuffer());
    if (buffer.length > MAX_BUNDLE_BYTES) {
      throw new Error('Google Drive file exceeds the 2 GB maximum bundle size limit.');
    }

    return {
      status: 'ok',
      buffer,
      fileName:
        parseFilenameFromContentDisposition(activeRes.headers.get('content-disposition')) ||
        `${fileId}.bin`,
      contentType: activeRes.headers.get('content-type') || 'application/octet-stream',
    };
  }

  return { status: lastStatus };
}

function isZipMagicBuffer(buf: Buffer): boolean {
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
}

/**
 * Public link-shared Google Drive fallback ("Anyone with the link") when neither
 * Google Workspace OAuth nor Service Account env credentials are configured.
 * Supports both shared Pano2VR folders (recursively) and shared `.zip` archives.
 */
export async function syncPublicDriveItemToHostedSpatial(input: {
  driveFileId: string;
  storagePrefix: string;
  stagingUploadId?: string;
}): Promise<{
  driveItem: GoogleDriveItem;
  writtenFiles: Array<{ relativePath: string; sizeBytes: number }>;
  skippedFiles: string[];
}> {
  if (!isValidDriveId(input.driveFileId)) {
    throw new Error('Invalid Google Drive File / Folder ID.');
  }

  // 1. Attempt to read as a public link-shared Google Drive folder first
  const rootListing = await listPublicDriveFolderItems(input.driveFileId);

  if (rootListing.status === 'ok') {
    const driveItem: GoogleDriveItem = {
      id: input.driveFileId,
      name: rootListing.folderTitle || `Drive Folder (${input.driveFileId.slice(0, 8)})`,
      mimeType: DRIVE_FOLDER_MIME,
      isFolder: true,
      isZip: false,
      sizeBytes: 0,
      modifiedTime: new Date().toISOString(),
      webViewLink: `https://drive.google.com/drive/folders/${input.driveFileId}`,
      shared: true,
    };

    const collected: Array<{ id: string; rawPath: string; sizeBytes: number; isZip: boolean }> = [];
    const skippedFiles: string[] = [];

    async function walkPublicFolder(
      folderId: string,
      relPrefix: string,
      depth: number,
      preloadedItems?: GoogleDriveItem[]
    ) {
      if (depth > MAX_RECURSION_DEPTH) {
        throw new Error('Google Drive folder nesting exceeded maximum depth (12 levels).');
      }
      const children =
        preloadedItems ?? (await listPublicDriveFolderItems(folderId)).items;

      for (const child of children) {
        const nextRel = relPrefix ? `${relPrefix}/${child.name}` : child.name;
        if (child.isFolder) {
          await walkPublicFolder(child.id, nextRel, depth + 1);
        } else {
          collected.push({
            id: child.id,
            rawPath: nextRel,
            sizeBytes: child.sizeBytes || 1024,
            isZip: child.isZip,
          });
          if (collected.length > MAX_BUNDLE_FILES) {
            throw new Error(`Google Drive folder exceeds the ${MAX_BUNDLE_FILES}-file cap.`);
          }
        }
      }
    }

    await walkPublicFolder(input.driveFileId, '', 0, rootListing.items);

    if (collected.length === 0) {
      throw new Error(
        `Public Google Drive folder "${driveItem.name}" appears empty or its contents are restricted. Ensure files inside are shared as "Anyone with the link (Viewer)".`
      );
    }

    // If the folder contains a single `.zip` Pano2VR archive (and no direct index.html), extract it!
    const hasDirectHtml = collected.some((c) => c.rawPath.toLowerCase().endsWith('.html'));
    const singleZip = !hasDirectHtml
      ? collected.find((c) => c.isZip || c.rawPath.toLowerCase().endsWith('.zip'))
      : undefined;

    if (singleZip) {
      const zipDownload = await downloadPublicDriveFile(singleZip.id);
      if (zipDownload.status !== 'ok' || !zipDownload.buffer) {
        throw new Error(
          `Unable to download "${singleZip.rawPath}" from Google Drive. Ensure link sharing is enabled ("Anyone with the link").`
        );
      }
      const extracted = await extractZipBufferToHostedSpatial({
        zipBuffer: zipDownload.buffer,
        archiveName: singleZip.rawPath,
        storagePrefix: input.storagePrefix,
        stagingUploadId: input.stagingUploadId,
      });
      return {
        driveItem: {
          ...driveItem,
          name: singleZip.rawPath,
          sizeBytes: zipDownload.buffer.length,
        },
        writtenFiles: extracted.writtenFiles,
        skippedFiles: [...skippedFiles, ...extracted.skippedFiles],
      };
    }

    const { entries, rejected } = normalizeBundlePaths(
      collected.map((c) => ({ relativePath: c.rawPath, sizeBytes: c.sizeBytes }))
    );
    if (rejected.length > 0) {
      throw new Error(rejected[0]);
    }

    const byOriginal = new Map(collected.map((c) => [c.rawPath, c]));
    const writtenFiles: Array<{ relativePath: string; sizeBytes: number }> = [];
    let totalBytes = 0;
    const CONCURRENCY = 6;

    for (let i = 0; i < entries.length; i += CONCURRENCY) {
      const batch = entries.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map(async (entry) => {
          if (!isAllowedSpatialExtension(entry.relativePath)) {
            skippedFiles.push(entry.relativePath);
            return;
          }
          const src = byOriginal.get(entry.originalPath);
          if (!src) return;
          const dl = await downloadPublicDriveFile(src.id);
          if (dl.status !== 'ok' || !dl.buffer) {
            throw new Error(
              `Failed to download "${entry.relativePath}" from public Google Drive folder. Verify "Anyone with the link" permission.`
            );
          }
          totalBytes += dl.buffer.length;
          if (totalBytes > MAX_BUNDLE_BYTES) {
            throw new Error('Google Drive bundle exceeds the 2 GB maximum size limit.');
          }
          await writeConfinedBundleFile(
            input.storagePrefix,
            entry.relativePath,
            dl.buffer,
            input.stagingUploadId
          );
          writtenFiles.push({ relativePath: entry.relativePath, sizeBytes: dl.buffer.length });
        })
      );
    }

    if (writtenFiles.length === 0) {
      throw new Error(
        `No supported Pano2VR / spatial asset files were found inside "${driveItem.name}".`
      );
    }

    return { driveItem, writtenFiles, skippedFiles };
  }

  // 2. Otherwise try downloading as a public link-shared `.zip` archive
  const fileDownload = await downloadPublicDriveFile(input.driveFileId);
  if (fileDownload.status === 'ok' && fileDownload.buffer) {
    const fileName = fileDownload.fileName || `${input.driveFileId}.zip`;
    const isZip = fileName.toLowerCase().endsWith('.zip') || isZipMagicBuffer(fileDownload.buffer);

    if (!isZip) {
      throw new Error(
        `Shared Google Drive item "${fileName}" is not a folder or .zip archive. Share a Pano2VR output folder or .zip bundle.`
      );
    }

    const extracted = await extractZipBufferToHostedSpatial({
      zipBuffer: fileDownload.buffer,
      archiveName: fileName,
      storagePrefix: input.storagePrefix,
      stagingUploadId: input.stagingUploadId,
    });

    const driveItem: GoogleDriveItem = {
      id: input.driveFileId,
      name: fileName,
      mimeType: 'application/zip',
      isFolder: false,
      isZip: true,
      sizeBytes: fileDownload.buffer.length,
      modifiedTime: new Date().toISOString(),
      webViewLink: `https://drive.google.com/file/d/${input.driveFileId}/view`,
      shared: true,
    };

    return {
      driveItem,
      writtenFiles: extracted.writtenFiles,
      skippedFiles: extracted.skippedFiles,
    };
  }

  // 3. Both public folder and public file checks were blocked/404 by Google Drive
  throw new Error(
    `Google Drive could not access ID "${input.driveFileId}" publicly (HTTP 404 or restricted permission). Set the folder or .zip sharing to "Anyone with the link (Viewer)" for instant link-shared sync, or sign in with Google Workspace in Configure Drive for private folders.`
  );
}

