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

function isLikelyHtmlOrTextPayload(buffer: ArrayBuffer, contentType?: string | null): boolean {
  if (buffer.byteLength === 0) return true;
  if (contentType) {
    const ct = contentType.toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/xhtml')) {
      return true;
    }
  }
  const probe = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 32));
  let i = 0;
  while (i < probe.length && (probe[i] === 0x20 || probe[i] === 0x09 || probe[i] === 0x0a || probe[i] === 0x0d)) {
    i++;
  }
  if (i < probe.length && probe[i] === 0x3c) {
    const head = String.fromCharCode(...probe.slice(i, Math.min(i + 15, probe.length))).toLowerCase();
    if (head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<head') || head.startsWith('<error') || head.startsWith('<?xml')) {
      return true;
    }
  }
  return false;
}

export async function getSplatAssetBuffer(
  url: string
): Promise<{ buffer: ArrayBuffer; cacheHit: boolean } | null> {
  const secureUrl = enforceHttpsAssetUrl(url);
  if (!secureUrl) return null;

  const isBlobUrl = /^blob:/i.test(secureUrl);

  const cached = !isBlobUrl ? memoryBufferCache.get(secureUrl) : undefined;
  if (cached) {
    return { buffer: cached.slice(0), cacheHit: true };
  }

  if (typeof window === 'undefined') return null;

  try {
    if (!isBlobUrl && 'caches' in window) {
      const cache = await window.caches.open('viztr-splat-assets-v1');
      const hit = await cache.match(secureUrl);
      if (hit) {
        const buffer = await hit.arrayBuffer();
        if (!isLikelyHtmlOrTextPayload(buffer, hit.headers.get('content-type'))) {
          memoryBufferCache.set(secureUrl, buffer.slice(0));
          return { buffer, cacheHit: true };
        }
        await cache.delete(secureUrl).catch(() => {});
      }
      const res = await fetch(secureUrl);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type');
      const buffer = await res.arrayBuffer();
      if (isLikelyHtmlOrTextPayload(buffer, contentType)) {
        return null;
      }
      await cache
        .put(
          secureUrl,
          new Response(buffer.slice(0), {
            headers: {
              'content-type': contentType || 'application/octet-stream',
            },
          })
        )
        .catch(() => {});
      memoryBufferCache.set(secureUrl, buffer.slice(0));
      return { buffer, cacheHit: false };
    }

    const res = await fetch(secureUrl);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    if (isLikelyHtmlOrTextPayload(buffer, res.headers.get('content-type'))) {
      return null;
    }
    if (!isBlobUrl) {
      memoryBufferCache.set(secureUrl, buffer.slice(0));
    }
    return { buffer, cacheHit: false };
  } catch {
    return null;
  }
}

