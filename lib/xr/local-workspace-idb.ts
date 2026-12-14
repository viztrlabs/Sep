'use client';

import { parsePano2VrNodes } from '@/lib/spatial/pano-xml';
import {
  ADAPTIVE_UPLOAD_RETRY_DELAYS_MS,
  spatialFetchJson,
} from '@/lib/spatial/safe-fetch';
import type {
  Pano2VrParsedNode,
  SpatialBundleServiceKey,
  SpatialProjectRecord,
} from '@/lib/spatial/types';

const DB_NAME = 'viztr_local_workspaces';
const STORE_NAME = 'directory_handles';
const DB_VERSION = 1;

export type LocalFileEntry = FileSystemFileHandle | File;

export interface LocalWorkspaceDraftSnapshot {
  scenes: unknown[];
  tourSettings?: Record<string, unknown>;
  enabledServices?: SpatialBundleServiceKey[];
  updatedAt: string;
}

export interface StoredLocalWorkspace {
  key: string;
  folderName: string;
  handle?: FileSystemDirectoryHandle;
  updatedAt: string;
  lastPanoXmlModified?: number | null;
  draftSnapshot?: LocalWorkspaceDraftSnapshot;
}

export interface LocalWorkspaceScanResult {
  folderName: string;
  panoNodes: Pano2VrParsedNode[];
  panoXmlModified: number | null;
  hasIndexHtml: boolean;
  equirectangularFiles: string[];
  detectedAssets: {
    splatFiles: string[];
    glbFiles: string[];
    usdzFiles: string[];
    hasPanoXml: boolean;
  };
  modelEntries: Array<{
    relativePath: string;
    fileName: string;
    format: 'ply' | 'glb' | 'gltf' | 'sog' | 'splat' | 'spz';
  }>;
  fileMap: Map<string, LocalFileEntry>;
}

function isFileInstance(entry: LocalFileEntry): entry is File {
  return typeof File !== 'undefined' && entry instanceof File;
}

async function resolveEntryToFile(entry: LocalFileEntry): Promise<File> {
  if (isFileInstance(entry)) return entry;
  return entry.getFile();
}

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

function writeLocalMetaFallback(key: string, meta: { folderName: string; updatedAt: string; lastPanoXmlModified?: number | null } | null) {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = `viztr_local_ws_meta_${key}`;
    if (!meta) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(meta));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function saveLocalDirectoryHandle(
  key: string,
  handle: FileSystemDirectoryHandle,
  opts?: { lastPanoXmlModified?: number | null; draftSnapshot?: LocalWorkspaceDraftSnapshot }
): Promise<void> {
  const existing = await getLocalDirectoryHandle(key);
  const updatedAt = new Date().toISOString();
  const nextRecord: StoredLocalWorkspace = {
    key,
    folderName: handle.name,
    handle,
    updatedAt,
    lastPanoXmlModified:
      opts?.lastPanoXmlModified !== undefined
        ? opts.lastPanoXmlModified
        : existing?.lastPanoXmlModified ?? null,
    draftSnapshot: opts?.draftSnapshot ?? existing?.draftSnapshot,
  };

  const db = await openWorkspaceDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(nextRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save directory handle.'));
  });
  db.close();
  writeLocalMetaFallback(key, {
    folderName: handle.name,
    updatedAt,
    lastPanoXmlModified: nextRecord.lastPanoXmlModified,
  });
}

export async function saveLocalWorkspaceDraft(
  key: string,
  draftSnapshot: LocalWorkspaceDraftSnapshot,
  meta?: { folderName?: string; lastPanoXmlModified?: number | null }
): Promise<void> {
  try {
    const existing = await getLocalDirectoryHandle(key);
    const updatedAt = draftSnapshot.updatedAt || new Date().toISOString();
    const nextRecord: StoredLocalWorkspace = {
      key,
      folderName: meta?.folderName || existing?.folderName || 'Local Workspace',
      handle: existing?.handle,
      updatedAt,
      lastPanoXmlModified:
        meta?.lastPanoXmlModified !== undefined
          ? meta.lastPanoXmlModified
          : existing?.lastPanoXmlModified ?? null,
      draftSnapshot,
    };

    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(nextRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save local draft.'));
    });
    db.close();
    if (existing?.handle) {
      writeLocalMetaFallback(key, {
        folderName: nextRecord.folderName,
        updatedAt,
        lastPanoXmlModified: nextRecord.lastPanoXmlModified,
      });
    }
  } catch {
    // Best-effort local draft persistence
  }
}

export async function getLocalDirectoryHandle(
  key: string
): Promise<StoredLocalWorkspace | null> {
  try {
    const db = await openWorkspaceDb();
    const record = await new Promise<StoredLocalWorkspace | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as StoredLocalWorkspace) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function clearLocalDirectoryHandle(key: string): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB errors on cleanup
  }
  writeLocalMetaFallback(key, null);
}

export async function verifyDirectoryPermission(
  handle: FileSystemDirectoryHandle,
  readWrite = true
): Promise<boolean> {
  const permApi = handle as unknown as {
    queryPermission?: (desc: { mode: string }) => Promise<PermissionState>;
    requestPermission?: (desc: { mode: string }) => Promise<PermissionState>;
  };

  const tryMode = async (mode: 'readwrite' | 'read'): Promise<boolean> => {
    if (typeof permApi.queryPermission === 'function') {
      const current = await permApi.queryPermission({ mode });
      if (current === 'granted') return true;
    }
    if (typeof permApi.requestPermission === 'function') {
      const requested = await permApi.requestPermission({ mode });
      if (requested === 'granted') return true;
    }
    return false;
  };

  if (readWrite) {
    try {
      if (await tryMode('readwrite')) return true;
    } catch {
      // Fallback to read-only if directory is write-protected
    }
  }
  try {
    if (await tryMode('read')) return true;
  } catch {
    return false;
  }
  return typeof permApi.queryPermission !== 'function' && typeof permApi.requestPermission !== 'function';
}

async function walkDirectory(
  dir: FileSystemDirectoryHandle,
  prefix: string,
  out: Map<string, LocalFileEntry>
): Promise<void> {
  const iter = (dir as unknown as {
    entries: () => AsyncIterable<[string, FileSystemHandle]>;
  }).entries();

  for await (const [name, entry] of iter) {
    if (name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${name}` : name;
    if (entry.kind === 'file') {
      out.set(rel.replace(/\\/g, '/'), entry as FileSystemFileHandle);
    } else if (entry.kind === 'directory') {
      await walkDirectory(entry as FileSystemDirectoryHandle, rel, out);
    }
  }
}

async function analyzeFileMap(
  folderName: string,
  fileMap: Map<string, LocalFileEntry>
): Promise<LocalWorkspaceScanResult> {
  let panoNodes: Pano2VrParsedNode[] = [];
  let hasPanoXml = false;
  let panoXmlModified: number | null = null;
  let hasIndexHtml = false;

  const lowerPaths = new Map<string, string>();
  for (const k of fileMap.keys()) {
    const low = k.toLowerCase();
    lowerPaths.set(low, k);
    if (low === 'index.html' || low.endsWith('/index.html')) {
      hasIndexHtml = true;
    }
  }

  const xmlEntry =
    fileMap.get('pano.xml') ||
    Array.from(fileMap.entries()).find(([p]) => p.toLowerCase().endsWith('/pano.xml'))?.[1];

  if (xmlEntry) {
    hasPanoXml = true;
    const file = await resolveEntryToFile(xmlEntry);
    panoXmlModified = typeof file.lastModified === 'number' ? file.lastModified : null;
    const xmlText = await file.text();
    panoNodes = parsePano2VrNodes(xmlText);

    panoNodes = panoNodes.map((node) => {
      const idLower = node.nodeId.toLowerCase();
      const candidates = [
        `thumbnails/${idLower}.jpg`,
        `thumbnails/${idLower}.jpeg`,
        `thumbnails/${idLower}.webp`,
        `thumbnails/${idLower}.png`,
        `tiles/${idLower}/preview.jpg`,
        `tiles/${idLower}/preview.webp`,
        `tiles/${idLower}/preview.png`,
        (node.tileUrlTemplate || `tiles/${node.nodeId}/cf_%c/l_%l/c_%x/tile_%y.jpg`)
          .replace(/%c/g, '0')
          .replace(/%l/g, '0')
          .replace(/%x/g, '0')
          .replace(/%y/g, '0')
          .toLowerCase(),
        `tiles/${idLower}/cf_0/l_0/c_0/tile_0.webp`,
        `tiles/${idLower}/cf_0/l_0/c_0/tile_0.jpg`,
      ];
      const matched = candidates
        .map((c) => lowerPaths.get(c) || Array.from(lowerPaths.entries()).find(([k]) => k.endsWith('/' + c))?.[1])
        .find(Boolean);
      return matched ? { ...node, thumbnailUrl: matched } : node;
    });
  }

  const equirectangularFiles: string[] = [];
  const splatFiles: string[] = [];
  const glbFiles: string[] = [];
  const usdzFiles: string[] = [];
  const modelEntries: LocalWorkspaceScanResult['modelEntries'] = [];

  for (const relPath of fileMap.keys()) {
    const lower = relPath.toLowerCase();
    const fileName = relPath.split('/').pop() || relPath;
    const extMatch = lower.match(/\.(ply|glb|gltf|sog|splat|spz)$/i);
    if (extMatch) {
      modelEntries.push({
        relativePath: relPath,
        fileName,
        format: extMatch[1].toLowerCase() as 'ply' | 'glb' | 'gltf' | 'sog' | 'splat' | 'spz',
      });
    }
    if (/\.(spz|splat|ply|ksplat|sog)$/i.test(lower)) splatFiles.push(relPath);
    else if (/\.(glb|gltf)$/i.test(lower)) glbFiles.push(relPath);
    else if (/\.usdz$/i.test(lower)) usdzFiles.push(relPath);
    else if (
      !lower.startsWith('tiles/') &&
      !lower.includes('/tiles/') &&
      (!hasPanoXml || (!lower.startsWith('images/') && !lower.includes('/images/'))) &&
      /\.(jpg|jpeg|png|webp)$/i.test(lower)
    ) {
      equirectangularFiles.push(relPath);
    }
  }

  equirectangularFiles.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return {
    folderName,
    panoNodes,
    panoXmlModified,
    hasIndexHtml,
    equirectangularFiles,
    detectedAssets: {
      splatFiles,
      glbFiles,
      usdzFiles,
      hasPanoXml,
    },
    modelEntries,
    fileMap,
  };
}

export async function scanLocalPano2VrDirectory(
  dirHandle: FileSystemDirectoryHandle
): Promise<LocalWorkspaceScanResult> {
  const fileMap = new Map<string, LocalFileEntry>();
  await walkDirectory(dirHandle, '', fileMap);
  return analyzeFileMap(dirHandle.name, fileMap);
}

/**
 * Fallback scanner for browsers without `window.showDirectoryPicker`
 * using `<input type="file" webkitdirectory />`.
 */
export async function scanLocalFileList(
  files: FileList | File[]
): Promise<LocalWorkspaceScanResult> {
  const arr = Array.from(files);
  const fileMap = new Map<string, LocalFileEntry>();
  let folderName = 'Local Folder';

  const firstRel = (arr[0] as File & { webkitRelativePath?: string })?.webkitRelativePath || '';
  const rootPrefix = firstRel.includes('/') ? firstRel.split('/')[0] : '';
  if (rootPrefix) folderName = rootPrefix;

  for (const file of arr) {
    const rawRel = ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name).replace(/\\/g, '/');
    const stripped =
      rootPrefix && rawRel.startsWith(`${rootPrefix}/`)
        ? rawRel.slice(rootPrefix.length + 1)
        : rawRel;
    if (!stripped || stripped.startsWith('.') || stripped.includes('/.')) continue;
    fileMap.set(stripped, file);
  }

  return analyzeFileMap(folderName, fileMap);
}

/**
 * Creates a bounded lazy ObjectURL resolver for local FileSystemFileHandles or File instances.
 */
export function createLocalObjectUrlPool(fileMap: Map<string, LocalFileEntry>) {
  const cache = new Map<string, string>();
  const lowerIndex = new Map<string, LocalFileEntry>();
  for (const [k, v] of fileMap.entries()) {
    lowerIndex.set(k.toLowerCase(), v);
  }

  return {
    async resolveUrl(relativePath: string): Promise<string> {
      const clean = relativePath.replace(/^\/+/, '');
      const existing = cache.get(clean);
      if (existing) return existing;
      let entry = fileMap.get(clean) || lowerIndex.get(clean.toLowerCase());
      if (!entry) {
        const cleanLower = clean.toLowerCase();
        for (const [k, v] of lowerIndex.entries()) {
          if (k.endsWith('/' + cleanLower)) {
            entry = v;
            break;
          }
        }
      }
      if (!entry) return '';
      const file = await resolveEntryToFile(entry);
      const url = URL.createObjectURL(file);
      cache.set(clean, url);
      return url;
    },
    revokeAll(): void {
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    },
  };
}

const REDUNDANT_UI_BLOAT_RE = /(^|\/)(skin\.js|vrskin\.js|pano2vr_player\.js|three(\.min)?\.js|images\/.+)$/i;

export interface LocalPromotionProgress {
  phase: 'preparing' | 'uploading' | 'finalizing';
  uploadedFiles: number;
  totalFiles: number;
  uploadedBytes: number;
  totalBytes: number;
  percent: number;
  message: string;
}

/**
 * Promotes active local directory Pano2VR files (tiles/, pano.xml, spatial models, optional index.html)
 * directly into a new versioned Spatial Release via the chunked `/api/spatial/upload` pipeline.
 */
export async function promoteLocalWorkspaceToRelease(opts: {
  project: SpatialProjectRecord;
  bundleName: string;
  fileMap: Map<string, LocalFileEntry>;
  activeNodeIds?: string[];
  enabledServices: SpatialBundleServiceKey[];
  skipUiBloat?: boolean;
  includeIndexHtml?: boolean;
  onProgress?: (progress: LocalPromotionProgress) => void;
}): Promise<{
  project: SpatialProjectRecord;
  version: number;
  uploadedFiles: number;
  skippedBloatCount: number;
}> {
  const {
    project,
    bundleName,
    fileMap,
    activeNodeIds,
    enabledServices,
    skipUiBloat = true,
    includeIndexHtml = true,
    onProgress,
  } = opts;

  // Strip common outer prefix if pano.xml lives inside a single subfolder (e.g. output/pano.xml)
  const xmlPath = Array.from(fileMap.keys()).find((p) => /(^|\/)pano\.xml$/i.test(p));
  const commonSubPrefix = xmlPath && xmlPath.includes('/') ? xmlPath.slice(0, xmlPath.lastIndexOf('/') + 1) : '';

  const activeNodeSet =
    activeNodeIds && activeNodeIds.length > 0
      ? new Set(activeNodeIds.map((id) => id.toLowerCase()))
      : null;

  onProgress?.({
    phase: 'preparing',
    uploadedFiles: 0,
    totalFiles: fileMap.size,
    uploadedBytes: 0,
    totalBytes: 0,
    percent: 2,
    message: 'Inspecting local directory files for release promotion...',
  });

  const items: Array<{ relativePath: string; blob: Blob; sizeBytes: number }> = [];
  let skippedBloatCount = 0;
  let hasRootIndexHtml = false;

  for (const [rawPath, entry] of fileMap.entries()) {
    const normalized =
      commonSubPrefix && rawPath.startsWith(commonSubPrefix)
        ? rawPath.slice(commonSubPrefix.length)
        : rawPath;
    const cleanRel = normalized.replace(/^\/+/, '').replace(/\\/g, '/');
    if (!cleanRel || cleanRel.includes('..')) continue;

    const lower = cleanRel.toLowerCase();
    if (lower === 'index.html') {
      if (!includeIndexHtml) {
        skippedBloatCount += 1;
        continue;
      }
      hasRootIndexHtml = true;
    } else if (skipUiBloat && REDUNDANT_UI_BLOAT_RE.test(cleanRel)) {
      skippedBloatCount += 1;
      continue;
    }

    // Filter out tiles belonging to disabled/removed Pano2VR nodes when an active node list is supplied
    if (activeNodeSet) {
      const tileMatch = lower.match(/^tiles\/([^/]+)\//);
      if (tileMatch && !activeNodeSet.has(tileMatch[1])) {
        continue;
      }
    }

    const file = await resolveEntryToFile(entry);
    items.push({ relativePath: cleanRel, blob: file, sizeBytes: file.size });
  }

  // Ensure a minimal entry HTML exists so /api/spatial/upload validation passes even if index.html was excluded
  if (!hasRootIndexHtml) {
    const stubHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>${bundleName.replace(/[<>&"]/g, '')}</title><meta http-equiv="refresh" content="0;url=/virtual-tour/${encodeURIComponent(project.slug)}"/></head><body style="background:#131314;color:#dbfcff;font-family:monospace;display:flex;align-items:center;justify-content:center;height:100vh">Redirecting to VizTR Headless Spatial Viewer...</body></html>`;
    const stubBlob = new Blob([stubHtml], { type: 'text/html; charset=utf-8' });
    items.push({ relativePath: 'index.html', blob: stubBlob, sizeBytes: stubBlob.size });
  }

  if (items.length === 0) {
    throw new Error('No eligible Pano2VR or spatial files found in the local folder.');
  }

  const totalBytes = items.reduce((acc, i) => acc + i.sizeBytes, 0);
  const totalFiles = items.length;
  const effectiveServices: SpatialBundleServiceKey[] =
    enabledServices.length > 0
      ? enabledServices
      : ['virtual_tour', 'virtual_reality', 'webxr', 'webar', 'vizsplat'];

  const PROMOTE_RETRY_DELAYS_MS = ADAPTIVE_UPLOAD_RETRY_DELAYS_MS;

  const initRes = await spatialFetchJson<{
    success?: boolean;
    version?: number;
    uploadId?: string;
    storageProvider?: string;
    warnings?: string[];
    error?: string;
  }>(
    '/api/spatial/upload',
    () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'init',
        projectId: project.id,
        projectSlug: project.slug,
        bundleName,
        enabledServices: effectiveServices,
        storageProvider: 'local',
      }),
    }),
    { retryDelaysMs: PROMOTE_RETRY_DELAYS_MS }
  );

  if (!initRes.ok || !initRes.data?.success || !initRes.data.version) {
    throw new Error(initRes.errorMessage || initRes.data?.error || 'Failed to initialize Spatial Release upload.');
  }

  const reservedVersion = initRes.data.version;
  const uploadId = initRes.data.uploadId || `${project.slug}-v${reservedVersion}`;
  const resolvedProvider = initRes.data.storageProvider || 'local';

  // Group into <= 8 files / <= 900 KB batches (or slice single files > 900 KB into 900 KB raw binary chunks)
  const MAX_FILES_PER_BATCH = 8;
  const MAX_BYTES_PER_BATCH = 900 * 1024;
  const SINGLE_FILE_CHUNK_BYTES = 900 * 1024;
  type Task =
    | { kind: 'batch'; items: Array<{ relativePath: string; blob: Blob; sizeBytes: number }>; bytes: number }
    | { kind: 'chunk'; relativePath: string; blob: Blob; bytes: number; offset: number; chunkIndex: number; totalChunks: number; isFinalChunk: boolean; fullBytes: number };

  const tasks: Task[] = [];
  let currentBatch: Array<{ relativePath: string; blob: Blob; sizeBytes: number }> = [];
  let currentBytes = 0;

  const flushBatch = () => {
    if (currentBatch.length > 0) {
      tasks.push({ kind: 'batch', items: currentBatch, bytes: currentBytes });
      currentBatch = [];
      currentBytes = 0;
    }
  };

  for (const item of items) {
    if (item.sizeBytes > SINGLE_FILE_CHUNK_BYTES) {
      flushBatch();
      const totalChunks = Math.ceil(item.sizeBytes / SINGLE_FILE_CHUNK_BYTES);
      for (let c = 0; c < totalChunks; c++) {
        const start = c * SINGLE_FILE_CHUNK_BYTES;
        const end = Math.min(item.sizeBytes, start + SINGLE_FILE_CHUNK_BYTES);
        const slice = item.blob.slice(start, end);
        tasks.push({
          kind: 'chunk',
          relativePath: item.relativePath,
          blob: slice,
          bytes: slice.size,
          offset: start,
          chunkIndex: c,
          totalChunks,
          isFinalChunk: c === totalChunks - 1,
          fullBytes: item.sizeBytes,
        });
      }
    } else {
      if (
        currentBatch.length >= MAX_FILES_PER_BATCH ||
        (currentBatch.length > 0 && currentBytes + item.sizeBytes > MAX_BYTES_PER_BATCH)
      ) {
        flushBatch();
      }
      currentBatch.push(item);
      currentBytes += item.sizeBytes;
    }
  }
  flushBatch();

  let uploadedFiles = 0;
  let uploadedBytes = 0;
  let entryPublicUrl: string | undefined;
  let entryMirrorUrl: string | undefined;
  const uploadedManifest: Array<{ relativePath: string; sizeBytes: number }> = [];

  const isTaskCommitted = (task: Task, filesMap: Record<string, number>): boolean => {
    if (task.kind === 'chunk') {
      return (filesMap[task.relativePath] ?? 0) >= task.offset + task.bytes;
    }
    return task.items.every((it) => (filesMap[it.relativePath] ?? 0) >= it.sizeBytes);
  };

  const sendTask = async (taskIndex: number, task: Task) => {
    const useRawOctetStream =
      task.kind === 'chunk' || (task.kind === 'batch' && task.items.length === 1);

    const buildRequestInit = (): RequestInit => {
      if (useRawOctetStream) {
        const singleItem = task.kind === 'chunk' ? null : task.items[0];
        const relPath = task.kind === 'chunk' ? task.relativePath : singleItem!.relativePath;
        const payloadBlob = task.kind === 'chunk' ? task.blob : singleItem!.blob;
        return {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Upload-Id': uploadId,
            'X-Project-Id': project.id,
            'X-Project-Slug': project.slug,
            'X-Bundle-Version': String(reservedVersion),
            'X-Storage-Provider': resolvedProvider,
            'X-File-Path': encodeURIComponent(relPath),
            'X-Byte-Offset': String(task.kind === 'chunk' ? task.offset : 0),
            'X-Chunk-Index': String(task.kind === 'chunk' ? task.chunkIndex : 0),
            'X-Total-Chunks': String(task.kind === 'chunk' ? task.totalChunks : 1),
            'X-Batch-Index': String(taskIndex),
            'X-Total-Batches': String(tasks.length),
          },
          body: payloadBlob,
        };
      }

      const form = new FormData();
      form.append('mode', 'batch');
      form.append('projectId', project.id);
      form.append('projectSlug', project.slug);
      form.append('bundleName', bundleName);
      form.append('version', String(reservedVersion));
      form.append('uploadId', uploadId);
      form.append('storageProvider', resolvedProvider);
      form.append('batchIndex', String(taskIndex));
      form.append('totalBatches', String(tasks.length));
      form.append('chunkIndex', '0');
      form.append('totalChunks', '1');
      for (const it of task.items) {
        const baseName = it.relativePath.split('/').pop() || 'file.bin';
        form.append('files', it.blob, baseName);
        form.append('relativePaths', it.relativePath);
      }
      return {
        method: 'POST',
        body: form,
      };
    };

    const taskLabel =
      task.kind === 'chunk'
        ? `${task.relativePath} @ ${(task.offset / (1024 * 1024)).toFixed(2)} MB`
        : task.items[0]?.relativePath || 'files';

    const batchRes = await spatialFetchJson<{
      success?: boolean;
      uploaded?: Array<{ relativePath: string; publicUrl: string; mirrorUrl?: string; completed: boolean }>;
      error?: string;
    }>('/api/spatial/upload', buildRequestInit, {
      retryDelaysMs: PROMOTE_RETRY_DELAYS_MS,
      verifyAlreadyCommitted:
        resolvedProvider === 'local'
          ? async () => {
              const checkRes = await spatialFetchJson<{
                success?: boolean;
                exists?: boolean;
                files?: Record<string, number>;
              }>(
                `/api/spatial/upload?uploadId=${encodeURIComponent(uploadId)}`,
                () => ({ method: 'GET' }),
                { retryDelaysMs: [] }
              );
              if (!checkRes.ok || !checkRes.data?.success) return 'wait';
              const filesMap = checkRes.data.files || {};
              if (!checkRes.data.exists) return 'retry';
              return isTaskCommitted(task, filesMap) ? 'committed' : 'retry';
            }
          : undefined,
    });

    if (!batchRes.ok || !batchRes.data?.success) {
      throw new Error(
        `Network dropped on batch ${taskIndex + 1}/${tasks.length} (${taskLabel}): ${
          batchRes.errorMessage || batchRes.data?.error || 'Failed to fetch'
        }`
      );
    }

    for (const written of batchRes.data.uploaded || []) {
      if (written.completed && written.relativePath === 'index.html' && written.publicUrl) {
        entryPublicUrl = written.publicUrl;
        entryMirrorUrl = written.mirrorUrl;
      }
    }
  };

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    await sendTask(i, task);

    uploadedBytes += task.bytes;
    if (task.kind === 'batch') {
      uploadedFiles += task.items.length;
      for (const it of task.items) {
        uploadedManifest.push({ relativePath: it.relativePath, sizeBytes: it.sizeBytes });
      }
    } else if (task.isFinalChunk) {
      uploadedFiles += 1;
      uploadedManifest.push({ relativePath: task.relativePath, sizeBytes: task.fullBytes });
    }

    const percent = totalBytes > 0 ? Math.min(95, Math.round((uploadedBytes / totalBytes) * 95)) : 95;
    onProgress?.({
      phase: 'uploading',
      uploadedFiles,
      totalFiles,
      uploadedBytes,
      totalBytes,
      percent,
      message: `Uploading batch ${i + 1}/${tasks.length} (${uploadedFiles}/${totalFiles} files)...`,
    });

    if (i < tasks.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
  }

  // Reconcile any files cleared if the container restarted mid-upload
  if (resolvedProvider === 'local') {
    const verifyRes = await spatialFetchJson<{
      success?: boolean;
      exists?: boolean;
      files?: Record<string, number>;
    }>(
      `/api/spatial/upload?uploadId=${encodeURIComponent(uploadId)}`,
      () => ({ method: 'GET' }),
      { retryDelaysMs: [4000, 6000, 10000] }
    );
    const serverFiles = verifyRes.data?.files || {};
    for (let i = 0; i < tasks.length; i++) {
      if (!isTaskCommitted(tasks[i], serverFiles)) {
        await sendTask(i, tasks[i]);
      }
    }
  }

  onProgress?.({
    phase: 'finalizing',
    uploadedFiles,
    totalFiles,
    uploadedBytes,
    totalBytes,
    percent: 98,
    message: `Activating v${reservedVersion} across ${effectiveServices.length} spatial service(s)...`,
  });

  const finalizeRes = await spatialFetchJson<{
    success?: boolean;
    project?: SpatialProjectRecord;
    error?: string;
  }>(
    '/api/spatial/upload',
    () => ({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'finalize',
        projectId: project.id,
        projectSlug: project.slug,
        version: reservedVersion,
        uploadId,
        bundleName,
        enabledServices: effectiveServices,
        storageProvider: resolvedProvider,
        entryFile: 'index.html',
        entryPublicUrl,
        entryMirrorUrl,
        releaseNotes: `Promoted from Local Directory Workspace (${uploadedFiles} files, ${skippedBloatCount} bloat files skipped).`,
        uploadedFiles: uploadedManifest,
      }),
    }),
    { retryDelaysMs: PROMOTE_RETRY_DELAYS_MS }
  );

  if (!finalizeRes.ok || !finalizeRes.data?.success || !finalizeRes.data.project) {
    throw new Error(finalizeRes.errorMessage || finalizeRes.data?.error || 'Failed to finalize Spatial Release.');
  }

  onProgress?.({
    phase: 'finalizing',
    uploadedFiles,
    totalFiles,
    uploadedBytes,
    totalBytes,
    percent: 100,
    message: `Live as v${reservedVersion}!`,
  });

  return {
    project: finalizeRes.data.project,
    version: reservedVersion,
    uploadedFiles,
    skippedBloatCount,
  };
}
