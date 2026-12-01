/**
 * Persistent Gaussian Splat (.spz / .ply / .splat / .ksplat / .sog) Asset Cache
 *
 * Coordinates the /splat-sw.js Service Worker AND direct browser Cache Storage API so
 * Gaussian Splat LoD payloads persist across browser sessions even in embedded
 * iframe contexts where Service Worker registration may be restricted.
 */

export const SPLAT_CACHE_NAME = 'viztr-splat-lod-v2';
export const SPLAT_SW_PATH = '/splat-sw.js';

const CACHEABLE_SPLAT_REGEX = /\.(spz|ply|splat|ksplat|sog|rad)(\?.*)?$/i;
const CACHEABLE_SPLAT_PATH_REGEX = /\/(splats|spaces-assets\/[^/]+\/splat)\//i;
const inflightPrefetches = new Map<string, Promise<boolean>>();

function toAbsoluteUrl(url: string): string | null {
  if (typeof window === 'undefined') return null;
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return null;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function isCacheableSplatUrl(url: string): boolean {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return false;
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://viztr.local';
    const parsed = new URL(url, base);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return CACHEABLE_SPLAT_REGEX.test(parsed.pathname) || CACHEABLE_SPLAT_PATH_REGEX.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Register the /splat-sw.js Gaussian Splat LoD asset Service Worker once per session
 * and request persistent browser storage so LoD splat caches resist eviction.
 */
export async function registerSplatServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined') {
    return null;
  }

  // Ask browser for persistent storage bucket so cached .spz/.ply assets survive across sessions
  try {
    if (navigator.storage?.persisted && navigator.storage?.persist) {
      const alreadyPersisted = await navigator.storage.persisted();
      if (!alreadyPersisted) {
        void navigator.storage.persist();
      }
    }
  } catch {
    // Storage persistence API optional
  }

  if (!('serviceWorker' in navigator)) {
    return null;
  }
  try {
    // Clean up any legacy /sw.js registration from an earlier session
    const existingRegs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      existingRegs
        .filter((reg) => {
          const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
          return scriptUrl.endsWith('/sw.js');
        })
        .map((reg) => reg.unregister())
    );

    const registration = await navigator.serviceWorker.register(SPLAT_SW_PATH, {
      scope: '/',
      updateViaCache: 'none',
    });
    return registration;
  } catch {
    // Gracefully fall back to direct Cache Storage API inside restricted iframes
    return null;
  }
}

/**
 * Persist a Gaussian Splat asset in Cache Storage (and notify the active Service Worker)
 * so subsequent sessions load LoD data from local disk without network roundtrips.
 */
export async function prefetchSplatAsset(url: string): Promise<boolean> {
  const absUrl = toAbsoluteUrl(url);
  if (!absUrl || !isCacheableSplatUrl(absUrl)) return false;

  const existingPromise = inflightPrefetches.get(absUrl);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    // Notify active Service Worker if controlling this client
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({
          type: 'PREFETCH_SPLAT',
          urls: [absUrl],
        });
      } catch {
        // ignore messaging failure
      }
    }

    if (typeof window === 'undefined' || !('caches' in window)) {
      return false;
    }

    try {
      const cache = await window.caches.open(SPLAT_CACHE_NAME);
      const request = new Request(absUrl, { method: 'GET' });
      const cached = await cache.match(request);
      if (cached) return true;

      const response = await fetch(request, { cache: 'force-cache' });
      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone());
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inflightPrefetches.delete(absUrl);
    }
  })();

  inflightPrefetches.set(absUrl, task);
  return task;
}

export interface ResolvedSplatAsset {
  /** URL to pass into SparkJS SplatMesh (local Blob URL on direct cache hit, or original URL). */
  url: string;
  /** True when the asset was served immediately from persistent Cache Storage. */
  fromCache: boolean;
  /** Optional cleanup callback to revoke temporary Blob URL after SplatMesh finishes decoding. */
  revoke?: () => void;
}

/**
 * Resolve a Gaussian Splat URL against persistent Cache Storage.
 * - If already cached, yields an instant local Blob URL (0 ms network wait).
 * - If not cached yet, returns the original URL for immediate streaming while
 *   warming persistent Cache Storage in the background for subsequent sessions.
 */
export async function resolveCachedSplatUrl(url: string): Promise<ResolvedSplatAsset> {
  const absUrl = toAbsoluteUrl(url);
  if (!absUrl || !isCacheableSplatUrl(absUrl)) {
    return { url, fromCache: false };
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return { url, fromCache: false };
  }

  try {
    const cache = await window.caches.open(SPLAT_CACHE_NAME);
    const request = new Request(absUrl, { method: 'GET' });
    const cached = await cache.match(request);

    if (cached && cached.ok) {
      const blob = await cached.blob();
      if (blob.size > 0) {
        const objectUrl = URL.createObjectURL(blob);
        return {
          url: objectUrl,
          fromCache: true,
          revoke: () => {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {
              // ignore
            }
          },
        };
      }
    }
  } catch {
    // Fall back to live network URL
  }

  // Warm persistent cache asynchronously so next session is an instant hit
  void prefetchSplatAsset(absUrl);
  return { url, fromCache: false };
}

/**
 * Check whether a splat URL is currently persisted in Cache Storage.
 */
export async function isSplatAssetCached(url: string): Promise<boolean> {
  const absUrl = toAbsoluteUrl(url);
  if (!absUrl || typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const cache = await window.caches.open(SPLAT_CACHE_NAME);
    const hit = await cache.match(new Request(absUrl, { method: 'GET' }));
    return Boolean(hit);
  } catch {
    return false;
  }
}

/**
 * Clear all cached Gaussian Splat LoD assets from Cache Storage.
 */
export async function clearSplatAssetCache(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_SPLAT_CACHE' });
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await window.caches.delete(SPLAT_CACHE_NAME);
    } catch {
      // ignore
    }
  }
}
