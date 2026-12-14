const INVALID_HOST_RE = /^(0\.0\.0\.0|\[::\]|::)(:\d+)?$/i;

function firstHeaderValue(value: string | null): string {
  if (!value) return '';
  return value.split(',')[0]?.trim() || '';
}

function isInvalidBindHost(host: string): boolean {
  const clean = host.trim();
  if (!clean) return true;
  return INVALID_HOST_RE.test(clean);
}

function normalizeEnvOrigin(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (isInvalidBindHost(parsed.host)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the external public origin for an incoming Request behind reverse proxies
 * (Cloud Run / AI Studio / nginx), avoiding Next.js's internal `0.0.0.0:3000` bind host.
 * Returns `null` if no non-`0.0.0.0` public origin can be determined so callers can
 * emit a relative `Location` redirect that preserves the browser's current origin.
 */
export function getPublicOrigin(request: Request): string | null {
  const forwardedHost = firstHeaderValue(request.headers.get('x-forwarded-host'));
  const directHost = firstHeaderValue(request.headers.get('host'));
  const resolvedHost = !isInvalidBindHost(forwardedHost)
    ? forwardedHost
    : !isInvalidBindHost(directHost)
      ? directHost
      : '';

  if (resolvedHost) {
    const forwardedProto = firstHeaderValue(request.headers.get('x-forwarded-proto')).toLowerCase();
    const isLoopback = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(resolvedHost);
    const proto =
      forwardedProto === 'http' || forwardedProto === 'https'
        ? forwardedProto
        : isLoopback
          ? 'http'
          : 'https';
    return `${proto}://${resolvedHost}`;
  }

  return (
    normalizeEnvOrigin(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeEnvOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeEnvOrigin(process.env.APP_URL) ||
    null
  );
}

/**
 * Builds an HTTP redirect Response that NEVER emits `0.0.0.0`.
 * When `target` is relative (`/...`) and a safe public origin exists, resolves against it;
 * otherwise emits a relative `Location: /...` header so the browser preserves its current origin.
 */
export function createSafeRedirectResponse(
  request: Request,
  target: string,
  status: 301 | 302 | 303 | 307 | 308 = 307,
  extraHeaders?: Record<string, string>
): Response {
  let location = target;

  if (/^https?:\/\//i.test(target)) {
    try {
      const parsed = new URL(target);
      if (isInvalidBindHost(parsed.host)) {
        const relativePath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        const publicOrigin = getPublicOrigin(request);
        location = publicOrigin ? new URL(relativePath, publicOrigin).toString() : relativePath;
      }
    } catch {
      // Keep original target if URL parsing fails
    }
  } else {
    const safeRelative = target.startsWith('/') ? target : `/${target}`;
    const publicOrigin = getPublicOrigin(request);
    location = publicOrigin ? new URL(safeRelative, publicOrigin).toString() : safeRelative;
  }

  const headers = new Headers(extraHeaders);
  headers.set('Location', location);
  return new Response(null, { status, headers });
}
