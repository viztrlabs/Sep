export type AssetCategory =
  | 'render'
  | 'panorama'
  | 'model_3d'
  | 'splat'
  | 'video'
  | 'document'
  | 'archive'
  | 'config';

export interface AssetTypeDefinition {
  id: string;
  category: AssetCategory;
  mimeTypes: string[];
  extensions: string[];
  maxSizeMB: number;
  magicBytes?: number[][];
}

export const ASSET_TYPES: AssetTypeDefinition[] = [
  {
    id: 'jpeg',
    category: 'render',
    mimeTypes: ['image/jpeg', 'image/jpg'],
    extensions: ['.jpg', '.jpeg'],
    maxSizeMB: 50,
    magicBytes: [[0xff, 0xd8, 0xff]],
  },
  {
    id: 'png',
    category: 'render',
    mimeTypes: ['image/png'],
    extensions: ['.png'],
    maxSizeMB: 50,
    magicBytes: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  },
  {
    id: 'webp',
    category: 'render',
    mimeTypes: ['image/webp'],
    extensions: ['.webp'],
    maxSizeMB: 50,
    magicBytes: [[0x52, 0x49, 0x46, 0x46]], // RIFF
  },
  {
    id: 'hdr',
    category: 'panorama',
    mimeTypes: ['image/vnd.radiance', 'application/octet-stream'],
    extensions: ['.hdr', '.exr'],
    maxSizeMB: 150,
  },
  {
    id: 'glb',
    category: 'model_3d',
    mimeTypes: ['model/gltf-binary'],
    extensions: ['.glb'],
    maxSizeMB: 250,
    magicBytes: [[0x67, 0x6c, 0x54, 0x46]], // "glTF"
  },
  {
    id: 'gltf',
    category: 'model_3d',
    mimeTypes: ['model/gltf+json'],
    extensions: ['.gltf'],
    maxSizeMB: 50,
  },
  {
    id: 'usdz',
    category: 'model_3d',
    mimeTypes: ['model/vnd.usdz+zip'],
    extensions: ['.usdz'],
    maxSizeMB: 250,
    magicBytes: [[0x50, 0x4b, 0x03, 0x04]], // PK zip container
  },
  {
    id: 'splat',
    category: 'splat',
    mimeTypes: ['application/octet-stream', 'application/x-ply'],
    extensions: ['.ply', '.splat', '.ksplat', '.spz'],
    maxSizeMB: 500,
  },
  {
    id: 'mp4',
    category: 'video',
    mimeTypes: ['video/mp4', 'video/quicktime', 'video/webm'],
    extensions: ['.mp4', '.mov', '.webm'],
    maxSizeMB: 500,
  },
  {
    id: 'pdf',
    category: 'document',
    mimeTypes: ['application/pdf'],
    extensions: ['.pdf'],
    maxSizeMB: 50,
    magicBytes: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  },
  {
    id: 'zip',
    category: 'archive',
    mimeTypes: ['application/zip', 'application/x-zip-compressed'],
    extensions: ['.zip'],
    maxSizeMB: 500,
    magicBytes: [[0x50, 0x4b, 0x03, 0x04]],
  },
  {
    id: 'json',
    category: 'config',
    mimeTypes: ['application/json'],
    extensions: ['.json'],
    maxSizeMB: 25,
  },
];

export function getAssetTypeByMime(mimeType: string): AssetTypeDefinition | undefined {
  const normalized = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (!normalized) return undefined;
  return ASSET_TYPES.find((t) => t.mimeTypes.includes(normalized));
}

export function getAssetTypeByExtension(fileNameOrExt: string): AssetTypeDefinition | undefined {
  const lower = (fileNameOrExt || '').trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : lower.startsWith('.') ? lower : `.${lower}`;
  return ASSET_TYPES.find((t) => t.extensions.includes(ext));
}

export function getAllAllowedExtensions(): string[] {
  return ASSET_TYPES.flatMap((t) => t.extensions);
}

export function validateMagicBytes(buffer: Buffer | Uint8Array, assetType: AssetTypeDefinition): boolean {
  if (!assetType.magicBytes || assetType.magicBytes.length === 0) {
    return true;
  }
  if (!buffer || buffer.length < 4) {
    return false;
  }
  return assetType.magicBytes.some((sig) =>
    sig.every((byte, idx) => idx < buffer.length && buffer[idx] === byte)
  );
}
