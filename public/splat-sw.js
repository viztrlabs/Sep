/**
 * VizTR Gaussian Splat & LoD Asset Service Worker
 *
 * Persists .spz, .ply, .splat, .ksplat, .sog (and /splats/*) payloads across
 * browser sessions in Cache Storage with immutable Cache-Control enforcement,
 * LRU quota eviction, and HTTP Range (206 Partial Content) slicing for SparkJS 2.0
 * paged LoD streaming.
 */

const CACHE_PREFIX = 'viztr-splat-lod-';
const CACHE_NAME = 'viztr-splat-lod-v2';
const MAX_CACHED_ENTRIES = 64;
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

const SPLAT_ASSET_REGEX = /\.(spz|ply|splat|ksplat|sog|rad)(\?.*)?$/i;
const SPLAT_PATH_REGEX = /\/(splats|spaces-assets\/[^/]+\/splat)\//i;

function isSplatAssetRequest(request) {
  if (!request || request.method !== 'GET') return false;
  try {
    const url = new URL(request.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return SPLAT_ASSET_REGEX.test(url.pathname) || SPLAT_PATH_REGEX.test(url.pathname);
  } catch {
    return false;
  }
}

/**
 * Clone a 200 response with normalized immutable Cache-Control & Accept-Ranges headers
 * so CDN/external splat payloads persist identically to first-party static assets.
 */
async function withImmutableSplatHeaders(response, cacheStatus) {
  const body = await response.clone().arrayBuffer();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL);
  headers.set('Accept-Ranges', 'bytes');
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  if (cacheStatus) {
    headers.set('X-VizTR-Splat-Cache', cacheStatus);
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Safely persist a response in Cache Storage with LRU eviction on entry cap or QuotaExceededError.
 */
async function putWithEviction(cache, key, response) {
  const keys = await cache.keys();
  if (keys.length >= MAX_CACHED_ENTRIES) {
    const overflow = keys.length - MAX_CACHED_ENTRIES + 1;
    for (let i = 0; i < overflow; i++) {
      await cache.delete(keys[i]);
    }
  }

  try {
    await cache.put(key, response);
  } catch {
    // Evict oldest 4 entries on quota pressure and retry once
    const retryKeys = await cache.keys();
    for (let i = 0; i < Math.min(4, retryKeys.length); i++) {
      await cache.delete(retryKeys[i]);
    }
    try {
      await cache.put(key, response);
    } catch {
      // Non-fatal if browser storage quota cannot accommodate a massive single capture
    }
  }
}

/**
 * Parse a single HTTP byte-range header (e.g. "bytes=0-65535" or "bytes=1024-").
 */
function parseByteRange(rangeHeader, totalLength) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec((rangeHeader || '').trim());
  if (!match) return null;

  let start = match[1] ? Number.parseInt(match[1], 10) : NaN;
  let end = match[2] ? Number.parseInt(match[2], 10) : NaN;

  if (Number.isNaN(start) && Number.isNaN(end)) return null;
  if (Number.isNaN(start)) {
    const suffixLength = end;
    start = Math.max(0, totalLength - suffixLength);
    end = totalLength - 1;
  } else if (Number.isNaN(end) || end >= totalLength) {
    end = totalLength - 1;
  }

  if (start < 0 || start > end || start >= totalLength) return null;
  return { start, end };
}

/**
 * Serve an HTTP Range request directly from a cached full 200 response or
 * a range-keyed 206 chunk cache entry.
 */
async function handleRangeSplatRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const rangeHeader = request.headers.get('range');
  const fullKey = new Request(request.url, { method: 'GET' });

  // 1. Fast path: slice directly from a full cached .spz/.ply file
  const cachedFull = await cache.match(fullKey);
  if (cachedFull && cachedFull.status === 200) {
    const buffer = await cachedFull.arrayBuffer();
    const parsed = parseByteRange(rangeHeader, buffer.byteLength);
    if (parsed) {
      const sliced = buffer.slice(parsed.start, parsed.end + 1);
      const headers = new Headers(cachedFull.headers);
      headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${buffer.byteLength}`);
      headers.set('Content-Length', String(sliced.byteLength));
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL);
      headers.set('X-VizTR-Splat-Cache', 'HIT-RANGE-SLICE');
      return new Response(sliced, {
        status: 206,
        statusText: 'Partial Content',
        headers,
      });
    }
  }

  // 2. Range-chunk cache hit (for SparkJS paged LoD chunk requests)
  const chunkKeyUrl = `${request.url}#range=${encodeURIComponent(rangeHeader || '')}`;
  const chunkKey = new Request(chunkKeyUrl, { method: 'GET' });
  const cachedChunk = await cache.match(chunkKey);
  if (cachedChunk) {
    return cachedChunk;
  }

  // 3. Network fetch + persist chunk (or full response if server returned 200)
  const networkResponse = await fetch(request);
  if (networkResponse.status === 206) {
    const chunkBytes = await networkResponse.clone().arrayBuffer();
    const headers = new Headers(networkResponse.headers);
    headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL);
    headers.set('X-VizTR-Splat-Cache', 'HIT-RANGE-CHUNK');
    // Store wrapped as 200 with Content-Range preserved so Cache Storage never rejects 206
    await putWithEviction(
      cache,
      chunkKey,
      new Response(chunkBytes, {
        status: 200,
        statusText: 'OK',
        headers,
      })
    );
  } else if (networkResponse.ok && networkResponse.status === 200) {
    const normalized = await withImmutableSplatHeaders(networkResponse, 'HIT-FULL');
    await putWithEviction(cache, fullKey, normalized);
  }

  return networkResponse;
}

/**
 * Serve full GET requests for Gaussian Splat assets using Cache-First persistence.
 */
async function handleFullSplatRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const fullKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(fullKey);
  if (cached) {
    return cached;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok && networkResponse.status === 200) {
      const normalized = await withImmutableSplatHeaders(networkResponse, 'HIT-FULL');
      await putWithEviction(cache, fullKey, normalized.clone());
      return normalized;
    }
    return networkResponse;
  } catch {
    return new Response('Gaussian Splat asset unavailable offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!isSplatAssetRequest(request)) return;

  if (request.headers.has('range')) {
    event.respondWith(
      handleRangeSplatRequest(request).then((res) => {
        if (res.status === 200 && res.headers.has('Content-Range')) {
          return new Response(res.body, {
            status: 206,
            statusText: 'Partial Content',
            headers: res.headers,
          });
        }
        return res;
      })
    );
    return;
  }

  event.respondWith(handleFullSplatRequest(request));
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'PREFETCH_SPLAT' && Array.isArray(data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        await Promise.all(
          data.urls
            .filter((u) => typeof u === 'string' && u.length > 0 && !u.startsWith('blob:'))
            .map(async (url) => {
              try {
                const req = new Request(url, { method: 'GET' });
                const existing = await cache.match(req);
                if (existing) return;
                const res = await fetch(req);
                if (res.ok && res.status === 200) {
                  const normalized = await withImmutableSplatHeaders(res, 'HIT-PREFETCH');
                  await putWithEviction(cache, req, normalized);
                }
              } catch {
                // Non-fatal prefetch error
              }
            })
        );
      })()
    );
  } else if (data.type === 'CLEAR_SPLAT_CACHE') {
    event.waitUntil(caches.delete(CACHE_NAME));
  } else if (data.type === 'GET_CACHE_STATS' && event.ports?.[0]) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const keys = await cache.keys();
        event.ports[0].postMessage({
          cacheName: CACHE_NAME,
          entryCount: keys.length,
          urls: keys.map((k) => k.url),
        });
      })()
    );
  }
});
