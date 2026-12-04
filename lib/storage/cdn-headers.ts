export const SUPABASE_ASSETS_BUCKET = 'viztr-assets';

/**
 * Full HTTP Cache-Control value applied to immutable static 3D & tiled media assets.
 */
export const IMMUTABLE_CACHE_CONTROL_HTTP = 'public, max-age=31536000, immutable';

/**
 * Supabase Storage SDK (`upload(..., { cacheControl })`) prepends `max-age=` on the upload request.
 */
export const SUPABASE_IMMUTABLE_CACHE_CONTROL = '31536000, immutable';

export const IMMUTABLE_ASSET_EXTENSIONS = [
  '.spz',
  '.ply',
  '.splat',
  '.sog',
  '.glb',
  '.gltf',
  '.usdz',
  '.hdr',
  '.jpg',
  '.jpeg',
  '.webp',
  '.png',
  '.bin',
] as const;

export const R2_BUCKET_CORS_POLICY = [
  {
    AllowedOrigins: ['*'],
    AllowedMethods: ['GET', 'HEAD'],
    AllowedHeaders: ['*'],
    ExposeHeaders: ['ETag', 'Content-Length', 'Content-Type', 'Accept-Ranges'],
    MaxAgeSeconds: 86400,
  },
] as const;

export const PUBLIC_SPATIAL_ASSET_HEADERS = [
  { key: 'Access-Control-Allow-Origin', value: '*' },
  { key: 'Access-Control-Allow-Methods', value: 'GET, HEAD' },
  { key: 'Access-Control-Allow-Headers', value: '*' },
  {
    key: 'Access-Control-Expose-Headers',
    value: 'ETag, Content-Length, Content-Type, Accept-Ranges',
  },
  { key: 'Cache-Control', value: IMMUTABLE_CACHE_CONTROL_HTTP },
] as const;

export function isImmutablePublicAssetPath(pathname: string): boolean {
  const clean = pathname.split('?')[0].toLowerCase();
  return IMMUTABLE_ASSET_EXTENSIONS.some((ext) => clean.endsWith(ext));
}
