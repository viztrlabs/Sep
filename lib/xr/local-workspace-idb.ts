'use client';

import { parsePano2VrNodes } from '@/lib/spatial/pano-xml';
import type { Pano2VrParsedNode } from '@/lib/spatial/types';

const DB_NAME = 'viztr_local_workspaces';
const STORE_NAME = 'directory_handles';
const DB_VERSION = 1;

export interface StoredLocalWorkspace {
  key: string;
  folderName: string;
  handle: FileSystemDirectoryHandle;
  updatedAt: string;
}

export interface LocalWorkspaceScanResult {
  folderName: string;
  panoNodes: Pano2VrParsedNode[];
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
  fileMap: Map<string, FileSystemFileHandle>;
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

export async function saveLocalDirectoryHandle(
  key: string,
  handle: FileSystemDirectoryHandle
): Promise<void> {
  const db = await openWorkspaceDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({
      key,
      folderName: handle.name,
      handle,
      updatedAt: new Date().toISOString(),
    } satisfies StoredLocalWorkspace);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save directory handle.'));
  });
  db.close();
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
}

export async function verifyDirectoryPermission(
  handle: FileSystemDirectoryHandle,
  readWrite = false
): Promise<boolean> {
  const mode = readWrite ? 'readwrite' : 'read';
  const permApi = handle as unknown as {
    queryPermission?: (desc: { mode: string }) => Promise<PermissionState>;
    requestPermission?: (desc: { mode: string }) => Promise<PermissionState>;
  };
  if (typeof permApi.queryPermission === 'function') {
    const current = await permApi.queryPermission({ mode });
    if (current === 'granted') return true;
  }
  if (typeof permApi.requestPermission === 'function') {
    const requested = await permApi.requestPermission({ mode });
    return requested === 'granted';
  }
  return true;
}

async function walkDirectory(
  dir: FileSystemDirectoryHandle,
  prefix: string,
  out: Map<string, FileSystemFileHandle>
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

export async function scanLocalPano2VrDirectory(
  dirHandle: FileSystemDirectoryHandle
): Promise<LocalWorkspaceScanResult> {
  const fileMap = new Map<string, FileSystemFileHandle>();
  await walkDirectory(dirHandle, '', fileMap);

  let panoNodes: Pano2VrParsedNode[] = [];
  let hasPanoXml = false;

  const xmlHandle =
    fileMap.get('pano.xml') ||
    Array.from(fileMap.entries()).find(([p]) => p.toLowerCase().endsWith('/pano.xml'))?.[1];

  if (xmlHandle) {
    hasPanoXml = true;
    const file = await xmlHandle.getFile();
    const xmlText = await file.text();
    panoNodes = parsePano2VrNodes(xmlText);
    const lowerPaths = new Map<string, string>();
    for (const k of fileMap.keys()) lowerPaths.set(k.toLowerCase(), k);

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
      const matched = candidates.map((c) => lowerPaths.get(c)).find(Boolean);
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
      !lower.startsWith('images/') &&
      /\.(jpg|jpeg|png|webp)$/i.test(lower)
    ) {
      equirectangularFiles.push(relPath);
    }
  }

  return {
    folderName: dirHandle.name,
    panoNodes,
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

/**
 * Creates a bounded lazy ObjectURL resolver for local FileSystemFileHandles.
 */
export function createLocalObjectUrlPool(fileMap: Map<string, FileSystemFileHandle>) {
  const cache = new Map<string, string>();
  const lowerIndex = new Map<string, FileSystemFileHandle>();
  for (const [k, v] of fileMap.entries()) {
    lowerIndex.set(k.toLowerCase(), v);
  }

  return {
    async resolveUrl(relativePath: string): Promise<string> {
      const clean = relativePath.replace(/^\/+/, '');
      const existing = cache.get(clean);
      if (existing) return existing;
      let handle = fileMap.get(clean) || lowerIndex.get(clean.toLowerCase());
      if (!handle) {
        const cleanLower = clean.toLowerCase();
        for (const [k, v] of lowerIndex.entries()) {
          if (k.endsWith('/' + cleanLower)) {
            handle = v;
            break;
          }
        }
      }
      if (!handle) return '';
      const file = await handle.getFile();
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
