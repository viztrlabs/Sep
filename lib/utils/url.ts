/**
 * Centralized HTTPS URL & Asset Protocol Enforcement Utility
 *
 * Ensures canonical base URLs, public share links, QR targets, iframe embeds,
 * and external CDN/storage asset URLs strictly enforce HTTPS across local
 * development (`https://localhost:3000`) and production (`https://viztr.in`).
 */

export const PRODUCTION_BASE_URL = 'https://viztr.in';
export const LOCAL_HTTPS_BASE_URL = 'https://localhost:3000';

const UNSAFE_SCHEME_RE = /^(?:javascript|vbscript|file):/i;

/**
 * Normalizes an origin or base URL string to strict `https://` without a trailing slash.
 */
export function enforceHttpsOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || UNSAFE_SCHEME_RE.test(trimmed)) {
    return LOCAL_HTTPS_BASE_URL;
  }
  if (/^http:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  if (/^\/\//.test(trimmed)) {
    return `https:${trimmed}`;
  }
  if (!/^https:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Returns the canonical HTTPS base URL for the current environment.
 * - Uses `NEXT_PUBLIC_SITE_URL` or `NEXT_PUBLIC_APP_URL` when defined (upgraded to `https://`)
 * - Uses `https://${VERCEL_URL}` on Vercel deployments
 * - Uses `https://viztr.in` in production
 * - Falls back to `https://localhost:3000` in local development
 */
export function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return enforceHttpsOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return enforceHttpsOrigin(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_URL) {
    return enforceHttpsOrigin(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.NODE_ENV === 'production') {
    return PRODUCTION_BASE_URL;
  }
  return LOCAL_HTTPS_BASE_URL;
}

/**
 * Returns an explicit `https://` origin suitable for QR codes, share links, and iframe embeds.
 * Upgrades local `http://localhost:3000` browser origins to `https://localhost:3000` while
 * preserving active preview/production HTTPS hosts (e.g. `https://viztr.in`).
 */
export function getClientSecureOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return enforceHttpsOrigin(window.location.origin);
  }
  return getBaseUrl();
}

/**
 * Builds an absolute `https://` URL for public showcase links, QR codes, and iframe embeds.
 * Rejects dangerous URI schemes (`javascript:`, `vbscript:`, `data:`).
 */
export function buildPublicHttpsUrl(pathOrUrl: string, originOverride?: string): string {
  const trimmed = (pathOrUrl || '').trim();
  if (!trimmed || UNSAFE_SCHEME_RE.test(trimmed) || /^data:/i.test(trimmed)) {
    return originOverride ? enforceHttpsOrigin(originOverride) : getClientSecureOrigin();
  }
  if (/^https?:\/\//i.test(trimmed) || /^\/\//.test(trimmed)) {
    return enforceHttpsOrigin(trimmed);
  }
  const base = originOverride ? enforceHttpsOrigin(originOverride) : getClientSecureOrigin();
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${normalizedPath}`;
}

/**
 * Enforces HTTPS on external CDN / Supabase Storage / Cloudflare R2 asset URLs
 * (`.spz`, `.ply`, `.glb`, `.usdz`, 16K panoramic tiles, textures) to prevent
 * browser mixed-content blocks (`Blocked loading mixed active content`).
 *
 * Allows:
 * - Same-origin relative paths (`/uploads/...`, `/360-images/...`, `/splats/...`)
 * - Procedural sentinel URIs (`procedural://...`)
 * - Local browser object previews (`blob:...`)
 * - Explicit `https://...` URLs
 *
 * Upgrades:
 * - `http://...` -> `https://...`
 * - `//cdn...` -> `https://cdn...`
 *
 * Rejects:
 * - `javascript:`, `vbscript:`, `file:`, and unverified `data:` asset URLs (returns `''`)
 */
export function enforceHttpsAssetUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (UNSAFE_SCHEME_RE.test(trimmed)) return '';

  // Allow relative same-origin paths, procedural fallbacks, and local blob previews
  if (
    trimmed.startsWith('/') && !trimmed.startsWith('//')
  ) {
    return trimmed;
  }
  if (/^procedural:\/\//i.test(trimmed) || /^blob:/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  if (/^http:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

/**
 * Returns true if the provided URL uses an allowed secure asset transport
 * (`https://`, same-origin relative path, `procedural://`, or `blob:`).
 */
export function isSecureAssetUrl(url?: string | null): boolean {
  const normalized = enforceHttpsAssetUrl(url);
  return normalized.length > 0;
}
