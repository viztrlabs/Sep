/**
 * Protocol-safe spatial asset URL resolver.
 *
 * Prevents mixed-protocol or invalid `https://localhost` / `https://127.0.0.1`
 * fetches when running on local HTTP dev servers, while normalizing relative
 * asset paths (e.g. `models/node21.glb`, `/hosted-spatial/...`) against an
 * optional baseUrl or the current browser origin.
 */
export function resolveSpatialAssetUrl(rawUrl?: string | null, baseUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let trimmed = rawUrl.trim();
  if (!trimmed) return '';

  // Keep blob/data URLs untouched
  if (/^(blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  const isClient = typeof window !== 'undefined';
  const clientProtocol = isClient ? window.location.protocol : 'http:';

  // Rewrite https://localhost | 127.0.0.1 | 0.0.0.0 -> http:// when on http: (or SSR)
  if (/^https:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(trimmed)) {
    if (!isClient || clientProtocol === 'http:') {
      trimmed = trimmed.replace(/^https:\/\//i, 'http://');
    }
  }

  // Upgrade external http:// assets to https:// when hosted over HTTPS (excluding localhost)
  if (
    isClient &&
    clientProtocol === 'https:' &&
    /^http:\/\//i.test(trimmed) &&
    !/^http:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(trimmed)
  ) {
    trimmed = trimmed.replace(/^http:\/\//i, 'https://');
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Root-relative path (/hosted-spatial/..., /models/..., /uploads/...)
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  // Relative path (e.g. models/node21.glb or output/models/...)
  if (baseUrl && baseUrl.trim()) {
    const cleanBase = resolveSpatialAssetUrl(baseUrl.trim()).replace(/\/+$/, '');
    return `${cleanBase}/${trimmed.replace(/^\/+/, '')}`;
  }

  return `/${trimmed.replace(/^\/+/, '')}`;
}
