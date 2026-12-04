import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export async function registerSplatServiceWorker(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  // No-op safe registration when sw.js is absent in ephemeral dev container
  return false;
}

export async function prefetchSplatAsset(url: string): Promise<void> {
  if (typeof window === 'undefined' || !url) return;
  const secureUrl = enforceHttpsAssetUrl(url);
  if (!secureUrl) return;
  try {
    await fetch(secureUrl, { mode: 'cors', cache: 'force-cache' }).catch(() => {});
  } catch {
    // Ignore prefetch errors
  }
}

const memoryBufferCache = new Map<string, ArrayBuffer>();

export async function getSplatAssetBuffer(
  url: string
): Promise<{ buffer: ArrayBuffer; cacheHit: boolean } | null> {
  const secureUrl = enforceHttpsAssetUrl(url);
  if (!secureUrl) return null;

  const cached = memoryBufferCache.get(secureUrl);
  if (cached) {
    return { buffer: cached.slice(0), cacheHit: true };
  }

  if (typeof window === 'undefined') return null;

  try {
    if ('caches' in window) {
      const cache = await window.caches.open('viztr-splat-assets-v1');
      const hit = await cache.match(secureUrl);
      if (hit) {
        const buffer = await hit.arrayBuffer();
        memoryBufferCache.set(secureUrl, buffer.slice(0));
        return { buffer, cacheHit: true };
      }
      const res = await fetch(secureUrl);
      if (!res.ok) return null;
      await cache.put(secureUrl, res.clone()).catch(() => {});
      const buffer = await res.arrayBuffer();
      memoryBufferCache.set(secureUrl, buffer.slice(0));
      return { buffer, cacheHit: false };
    }

    const res = await fetch(secureUrl);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    memoryBufferCache.set(secureUrl, buffer.slice(0));
    return { buffer, cacheHit: false };
  } catch {
    return null;
  }
}

