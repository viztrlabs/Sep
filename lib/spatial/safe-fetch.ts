/**
 * Safe fetch & JSON parsing utilities for `/api/spatial/**`.
 *
 * 1. Prevents opaque `Unexpected token '<'` errors when an upstream reverse proxy
 *    returns HTML (e.g. HTTP 413/502 or AI Studio iframe `HTTP 200: Cookie check`).
 * 2. Attaches explicit operator, no-store & JSON headers (`X-VizTR-Operator: superadmin`,
 *    `Cache-Control: no-store`, `X-Requested-With: XMLHttpRequest`, `Accept: application/json`).
 * 3. Automatically recovers from transient `TypeError: Failed to fetch` network drops,
 *    AI Studio `"Cookie check"` interstitials, and 408/429/502/503/504 proxy hiccups
 *    using a 3-attempt exponential retry (`500ms`, `1500ms`, `3000ms`).
 */

export const SPATIAL_OPERATOR_HEADERS: Record<string, string> = {
  'X-VizTR-Operator': 'superadmin',
  'X-Requested-With': 'XMLHttpRequest',
  'Cache-Control': 'no-store',
  Accept: 'application/json',
};

const DEFAULT_RETRY_DELAYS_MS = [500, 1500, 3000] as const;
export const ADAPTIVE_UPLOAD_RETRY_DELAYS_MS = [
  1500, 3000, 6000, 10000, 15000, 15000, 15000, 15000,
] as const;
const SERVER_WAKEUP_MIN_DELAYS_MS = [4000, 6000, 10000, 10000, 12000, 15000, 15000, 15000] as const;
const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 502, 503, 504]);

export interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
  isCookieCheck?: boolean;
  isStartingServer?: boolean;
  resumedFromServer?: boolean;
}

export interface SpatialFetchOptions {
  /** Exponential / adaptive retry delays after the initial attempt fails. Defaults to [500, 1500, 3000]. */
  retryDelaysMs?: readonly number[];
  onRetry?: (info: {
    attempt: number;
    maxAttempts: number;
    delayMs: number;
    reason: string;
    isStartingServer?: boolean;
  }) => void;
  /**
   * Optional async hook invoked right after a retry sleep completes (e.g., query
   * `GET /api/spatial/upload?uploadId=...` to verify the server is awake and check if
   * the dropped chunk was already written on disk).
   * - Return `'committed'` (or `true`) to treat the request as already committed and skip re-sending.
   * - Return `'wait'` to keep sleeping until the server finishes booting (does not re-POST into HTML).
   * - Return `'retry'` (or `false`) to proceed with re-sending the request.
   */
  verifyAlreadyCommitted?: (info: {
    attempt: number;
    reason: string;
    isStartingServer?: boolean;
  }) => Promise<boolean | 'committed' | 'retry' | 'wait'>;
}

export function isCookieCheckBody(rawText: string): boolean {
  if (!rawText) return false;
  return /cookie\s*check/i.test(rawText);
}

export function isServerStartingBody(
  rawText: string,
  contentType: string,
  status: number
): boolean {
  if (!rawText && (status === 502 || status === 503 || status === 504)) {
    return true;
  }
  if (
    /starting\s+server|server\s+is\s+starting|waking\s+up|booting\s+server|please\s+wait.*server|application\s+is\s+starting/i.test(
      rawText
    )
  ) {
    return true;
  }
  // Any HTML response on a JSON API endpoint with HTTP 200/502/503/504 (and not cookie check)
  // is a Cloud Run / AI Studio reverse-proxy warm-up or interstitial page.
  const looksLikeHtml =
    contentType.includes('text/html') || /^\s*<!doctype\s+html|^\s*<html/i.test(rawText);
  if (looksLikeHtml && (status === 200 || status === 502 || status === 503 || status === 504)) {
    return !isCookieCheckBody(rawText);
  }
  return false;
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

  // Non-JSON response (Cloud Run Starting Server HTML, proxy error page, AI Studio Cookie check)
  const rawText = await res.text().catch(() => '');
  const cookieCheck = isCookieCheckBody(rawText);
  const startingServer = isServerStartingBody(rawText, contentType, res.status);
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
    isStartingServer: startingServer,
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a `fetch` against `/api/spatial/**` with operator headers, `Cache-Control: no-store`,
 * and automatic exponential/adaptive retry for transient `Failed to fetch` network drops,
 * Cloud Run `"HTTP 200: Starting Server..."` wake-up HTML responses, `"Cookie check"`
 * interstitials, and 408/429/502/503/504 errors.
 *
 * Pass a factory `buildInit` when sending raw Blobs, FormData, or JSON so retries always
 * transmit an unconsumed body.
 */
export async function spatialFetchJson<T = Record<string, unknown>>(
  url: string,
  buildInit: () => RequestInit = () => ({ method: 'GET' }),
  options?: SpatialFetchOptions
): Promise<SafeJsonResult<T>> {
  const retryDelays = options?.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const maxAttempts = retryDelays.length + 1;
  let lastResult: SafeJsonResult<T> = {
    ok: false,
    status: 0,
    data: null,
    errorMessage: 'Network request failed.',
  };

  let preferOmitCredentials = false;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const requestUrl = attempt === 0 ? url : appendCacheBuster(url, attempt + 1);
    const credentials: RequestCredentials = preferOmitCredentials
      ? attempt >= 2
        ? 'include'
        : 'omit'
      : 'same-origin';

    try {
      const init = buildInit();
      const res = await fetch(requestUrl, {
        ...init,
        credentials,
        cache: 'no-store',
        headers: mergeOperatorHeaders(init.headers),
      });
      const parsed = await parseJsonResponseSafe<T>(res);
      if (parsed.ok) return parsed;

      lastResult = parsed;

      const isStartingServer = Boolean(parsed.isStartingServer);
      const isRetryable =
        Boolean(parsed.isCookieCheck) ||
        isStartingServer ||
        RETRYABLE_HTTP_STATUSES.has(parsed.status);

      if (!isRetryable || attempt >= retryDelays.length) {
        return parsed;
      }

      if (parsed.isCookieCheck) {
        preferOmitCredentials = true;
      }

      const wakeupMinDelay =
        SERVER_WAKEUP_MIN_DELAYS_MS[Math.min(attempt, SERVER_WAKEUP_MIN_DELAYS_MS.length - 1)];
      const delayMs = isStartingServer
        ? Math.max(retryDelays[attempt], wakeupMinDelay)
        : retryDelays[attempt];

      const reason = parsed.isCookieCheck
        ? 'Proxy cookie check'
        : isStartingServer
          ? 'Server restarting (Starting Server...)'
          : `HTTP ${parsed.status}`;

      options?.onRetry?.({
        attempt: attempt + 1,
        maxAttempts: retryDelays.length,
        delayMs,
        reason,
        isStartingServer,
      });
      await sleep(delayMs);

      if (options?.verifyAlreadyCommitted) {
        const checkOutcome = await options
          .verifyAlreadyCommitted({
            attempt: attempt + 1,
            reason,
            isStartingServer,
          })
          .catch(() => 'retry' as const);

        if (checkOutcome === true || checkOutcome === 'committed') {
          return {
            ok: true,
            status: 200,
            data: ({ success: true, uploaded: [] } as unknown) as T,
            errorMessage: null,
            resumedFromServer: true,
          };
        }
        // If server is still booting HTML, wait one more wake-up pulse before re-POSTing
        if (checkOutcome === 'wait') {
          await sleep(4000);
        }
      }
    } catch (err) {
      // Catch browser TypeError: Failed to fetch / transient proxy TCP resets
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Network connection interrupted (Failed to fetch)';

      lastResult = {
        ok: false,
        status: 0,
        data: null,
        errorMessage: message,
      };

      if (attempt >= retryDelays.length) {
        return lastResult;
      }

      const delayMs = Math.max(
        retryDelays[attempt],
        attempt === 0 ? 3000 : SERVER_WAKEUP_MIN_DELAYS_MS[Math.min(attempt, 2)]
      );
      options?.onRetry?.({
        attempt: attempt + 1,
        maxAttempts: retryDelays.length,
        delayMs,
        reason: message,
        isStartingServer: true,
      });
      await sleep(delayMs);

      if (options?.verifyAlreadyCommitted) {
        const checkOutcome = await options
          .verifyAlreadyCommitted({
            attempt: attempt + 1,
            reason: message,
            isStartingServer: true,
          })
          .catch(() => 'retry' as const);

        if (checkOutcome === true || checkOutcome === 'committed') {
          return {
            ok: true,
            status: 200,
            data: ({ success: true, uploaded: [] } as unknown) as T,
            errorMessage: null,
            resumedFromServer: true,
          };
        }
        if (checkOutcome === 'wait') {
          await sleep(4000);
        }
      }
    }
  }

  return lastResult;
}
