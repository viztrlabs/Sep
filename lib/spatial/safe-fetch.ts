/**
 * Safe fetch & JSON parsing utilities for `/api/spatial/**`.
 *
 * 1. Prevents opaque `Unexpected token '<'` errors when an upstream reverse proxy
 *    returns HTML (e.g. HTTP 413/502 or AI Studio iframe `HTTP 200: Cookie check`).
 * 2. Attaches explicit operator & JSON headers (`X-VizTR-Operator: superadmin`,
 *    `X-Requested-With: XMLHttpRequest`, `Accept: application/json`).
 * 3. Automatically retries with `credentials: 'omit'` (and backoff fallback)
 *    if an AI Studio preview proxy returns a `"Cookie check"` HTML interstitial.
 */

export const SPATIAL_OPERATOR_HEADERS: Record<string, string> = {
  'X-VizTR-Operator': 'superadmin',
  'X-Requested-With': 'XMLHttpRequest',
  Accept: 'application/json',
};

export interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
  isCookieCheck?: boolean;
}

export function isCookieCheckBody(rawText: string): boolean {
  if (!rawText) return false;
  return /cookie\s*check/i.test(rawText);
}

export async function parseJsonResponseSafe<T = Record<string, unknown>>(
  res: Response
): Promise<SafeJsonResult<T>> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('application/json')) {
    try {
      const data = (await res.json()) as T & { error?: string; message?: string };
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          data,
          errorMessage:
            data?.error ||
            data?.message ||
            `Request failed with HTTP ${res.status} ${res.statusText || ''}`.trim(),
        };
      }
      return { ok: true, status: res.status, data, errorMessage: null };
    } catch {
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage: `Server returned malformed JSON (HTTP ${res.status}).`,
      };
    }
  }

  // Non-JSON response (HTML proxy error page, AI Studio Cookie check interstitial, plain text)
  const rawText = await res.text().catch(() => '');
  const cookieCheck = isCookieCheckBody(rawText);
  const titleMatch = rawText.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
  const cleanTitle = titleMatch ? titleMatch[1].trim() : '';
  const stripped = rawText
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

  if (res.status === 413) {
    return {
      ok: false,
      status: 413,
      data: null,
      errorMessage:
        'HTTP 413 Request Entity Too Large — upload batch exceeded proxy size limit. Please retry with chunked upload.',
    };
  }

  const detail = cleanTitle || stripped || res.statusText || 'Non-JSON server response';
  return {
    ok: false,
    status: res.status,
    data: null,
    errorMessage: `HTTP ${res.status}: ${detail}`,
    isCookieCheck: cookieCheck,
  };
}

function mergeOperatorHeaders(existing?: HeadersInit): Headers {
  const merged = new Headers(existing);
  for (const [k, v] of Object.entries(SPATIAL_OPERATOR_HEADERS)) {
    if (!merged.has(k)) {
      merged.set(k, v);
    }
  }
  return merged;
}

function appendCacheBuster(url: string, attempt: number): string {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}_spatial_retry=${attempt}_${Date.now()}`;
}

/**
 * Executes a `fetch` against `/api/spatial/**` with operator headers and automatic
 * recovery from AI Studio preview iframe `"Cookie check"` HTML interstitials.
 *
 * Pass a factory `buildInit` when sending `FormData` or JSON so retries always
 * transmit an unconsumed body.
 */
export async function spatialFetchJson<T = Record<string, unknown>>(
  url: string,
  buildInit: () => RequestInit = () => ({ method: 'GET' })
): Promise<SafeJsonResult<T>> {
  // Attempt 1: standard same-origin credentials + explicit X-VizTR-Operator header
  const init1 = buildInit();
  const res1 = await fetch(url, {
    ...init1,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: mergeOperatorHeaders(init1.headers),
  });
  const parsed1 = await parseJsonResponseSafe<T>(res1);
  if (parsed1.ok) return parsed1;

  // Attempt 2: if intercepted by iframe "Cookie check" HTML interstitial, retry with credentials: 'omit' + operator header
  if (parsed1.isCookieCheck) {
    const init2 = buildInit();
    const res2 = await fetch(url, {
      ...init2,
      credentials: 'omit',
      cache: 'no-store',
      headers: mergeOperatorHeaders(init2.headers),
    });
    const parsed2 = await parseJsonResponseSafe<T>(res2);
    if (parsed2.ok) return parsed2;

    // Attempt 3: short backoff + cache-busted retry with credentials: 'include'
    if (parsed2.isCookieCheck) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const init3 = buildInit();
      const res3 = await fetch(appendCacheBuster(url, 3), {
        ...init3,
        credentials: 'include',
        cache: 'no-store',
        headers: mergeOperatorHeaders(init3.headers),
      });
      return parseJsonResponseSafe<T>(res3);
    }

    return parsed2;
  }

  // Transient proxy gateway retry (502/503/504)
  if (parsed1.status === 502 || parsed1.status === 503 || parsed1.status === 504) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const retryInit = buildInit();
    const retryRes = await fetch(appendCacheBuster(url, 2), {
      ...retryInit,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: mergeOperatorHeaders(retryInit.headers),
    });
    return parseJsonResponseSafe<T>(retryRes);
  }

  return parsed1;
}
