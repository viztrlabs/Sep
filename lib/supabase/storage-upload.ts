export const SPACES_ASSETS_BUCKET = 'viztr-spaces-assets';

export type SpaceAssetLayer =
  | 'splat'
  | 'mesh'
  | 'collider'
  | 'panorama'
  | 'thumbnail'
  | 'audio'
  | 'document';

export interface SpaceAssetUploadResult {
  ok: boolean;
  url: string;
  path?: string;
  fileName: string;
  size: number;
  layer: SpaceAssetLayer;
  error?: string;
}

export function isSafeMediaUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function uploadSpaceAsset(
  spaceId: string,
  layer: SpaceAssetLayer,
  file: File,
  onProgress?: (pct: number) => void
): Promise<SpaceAssetUploadResult> {
  onProgress?.(25);
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', spaceId);
    formData.append('layer', layer);
    const res = await fetch('/api/storage', {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      const uploadedUrl = json?.url || json?.data?.url;
      if (typeof uploadedUrl === 'string' && uploadedUrl) {
        onProgress?.(100);
        return {
          ok: true,
          url: uploadedUrl,
          path: json?.path,
          fileName: file.name,
          size: file.size,
          layer,
        };
      }
    }
  } catch {
    // Fallback to local object URL for standalone browser authoring
  }

  onProgress?.(100);
  const objectUrl = typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
  return {
    ok: Boolean(objectUrl),
    url: objectUrl,
    fileName: file.name,
    size: file.size,
    layer,
  };
}
