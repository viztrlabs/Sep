import type { SpatialStorageProviderId } from '@/lib/storage/dual-storage';

export type SpatialServiceType =
  | 'virtual_tour'
  | 'virtual_reality'
  | 'webxr_3d'
  | 'vizsplat'
  | 'tabletop_ar';

export type ReleaseStatus = 'uploading' | 'ready' | 'live' | 'archived';
export type TrackVisibility = 'public' | 'client_only' | 'private';

export interface SpatialServiceDefinition {
  id: SpatialServiceType;
  label: string;
  shortLabel: string;
  engineLabel: string;
  acceptedFormats: string;
  allowedExtensions: string[];
  supportsZipBundle: boolean;
  supportsFolderUpload: boolean;
  directDeliveryMode: 'redirect_html' | 'standalone_route';
  canonicalRouteTemplate: (slug: string) => string;
  uploadGuide: string;
}

export const SPATIAL_SERVICE_CATALOG: Record<SpatialServiceType, SpatialServiceDefinition> = {
  virtual_tour: {
    id: 'virtual_tour',
    label: 'Virtual Tour (Pano2VR)',
    shortLabel: 'Virtual Tour',
    engineLabel: 'Pano2VR Direct HTML5',
    acceptedFormats: '.zip bundle or Web Output folder (index.html, pano.xml, tiles/)',
    allowedExtensions: [
      '.html', '.htm', '.xml', '.js', '.mjs', '.css', '.json', '.svg',
      '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.ico',
      '.mp4', '.webm', '.mp3', '.ogg', '.wav',
      '.woff', '.woff2', '.ttf', '.otf', '.txt',
    ],
    supportsZipBundle: true,
    supportsFolderUpload: true,
    directDeliveryMode: 'redirect_html',
    canonicalRouteTemplate: (slug) => `/virtual-tour/${encodeURIComponent(slug)}`,
    uploadGuide:
      'Export HTML5 Web Output from Pano2VR with relative paths. Drop the full output folder or a .zip archive containing index.html, pano.xml, skin.js, and tiles/.',
  },
  virtual_reality: {
    id: 'virtual_reality',
    label: 'Virtual Reality (VR)',
    shortLabel: 'Virtual Reality',
    engineLabel: 'WebXR 6DoF Headset',
    acceptedFormats: '.glb, .gltf, .hdr, .exr, .json config or .zip scene bundle',
    allowedExtensions: [
      '.glb', '.gltf', '.bin', '.ktx2', '.hdr', '.exr', '.jpg', '.jpeg', '.png', '.webp', '.json', '.wasm',
    ],
    supportsZipBundle: true,
    supportsFolderUpload: true,
    directDeliveryMode: 'standalone_route',
    canonicalRouteTemplate: (slug) => `/xr-world/virtual-reality/${encodeURIComponent(slug)}`,
    uploadGuide:
      'Upload 6DoF WebXR scene geometry (.glb/.gltf), baked lightmaps, or HDRI environment bundles optimized for 72–90Hz Meta Quest and Vision Pro delivery.',
  },
  webxr_3d: {
    id: 'webxr_3d',
    label: 'WebXR / Interactive 3D',
    shortLabel: 'WebXR / 3D',
    engineLabel: 'Interactive PBR Orbit',
    acceptedFormats: '.glb (Draco/KTX2), .gltf, camera presets .json or .zip bundle',
    allowedExtensions: [
      '.glb', '.gltf', '.bin', '.ktx2', '.jpg', '.jpeg', '.png', '.webp', '.hdr', '.json',
    ],
    supportsZipBundle: true,
    supportsFolderUpload: true,
    directDeliveryMode: 'standalone_route',
    canonicalRouteTemplate: (slug) => `/xr-world/webxr/${encodeURIComponent(slug)}`,
    uploadGuide:
      'Upload Draco-compressed .glb architectural massing or interior configurator builds along with optional material variant metadata.',
  },
  vizsplat: {
    id: 'vizsplat',
    label: 'VizSplat (Gaussian Splatting)',
    shortLabel: 'VizSplat',
    engineLabel: 'Pano2VR / Hosted 3DGS',
    acceptedFormats: 'Pano2VR HTML5 .zip/folder or Gaussian Splat (.sog, .spz, .ply, .splat, .ksplat)',
    allowedExtensions: [
      '.html', '.htm', '.xml', '.js', '.mjs', '.css', '.json', '.svg',
      '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.ico',
      '.mp4', '.webm', '.mp3', '.ogg', '.wav',
      '.woff', '.woff2', '.ttf', '.otf', '.txt',
      '.sog', '.spz', '.ply', '.splat', '.ksplat', '.glb', '.gltf', '.bin', '.ktx2', '.hdr', '.wasm',
    ],
    supportsZipBundle: true,
    supportsFolderUpload: true,
    directDeliveryMode: 'redirect_html',
    canonicalRouteTemplate: (slug) => `/xr-world/vizsplat/${encodeURIComponent(slug)}`,
    uploadGuide:
      'Upload a Pano2VR HTML5 output package (with embedded 3DGS / .sog) or standalone Gaussian Splat assets (.sog, .spz, .ply, .splat, .ksplat) for direct hosted delivery.',
  },
  tabletop_ar: {
    id: 'tabletop_ar',
    label: 'Tabletop AR (WebAR)',
    shortLabel: 'Tabletop AR',
    engineLabel: 'QuickLook + ARCore',
    acceptedFormats: 'Paired .usdz (iOS) + .glb (Android) + scale metadata .json',
    allowedExtensions: ['.usdz', '.glb', '.gltf', '.png', '.jpg', '.jpeg', '.webp', '.json'],
    supportsZipBundle: true,
    supportsFolderUpload: false,
    directDeliveryMode: 'standalone_route',
    canonicalRouteTemplate: (slug) => `/xr-world/webar/${encodeURIComponent(slug)}`,
    uploadGuide:
      'Upload paired .usdz (Apple Quick Look) and .glb (Android Scene Viewer) tabletop models with physical meter scale for boardroom QR launch.',
  },
};

export const SPATIAL_SERVICE_ORDER: SpatialServiceType[] = [
  'virtual_tour',
  'virtual_reality',
  'webxr_3d',
  'vizsplat',
  'tabletop_ar',
];

export type SpatialBundleServiceKey =
  | 'virtual_tour'
  | 'virtual_reality'
  | 'webxr'
  | 'webar'
  | 'vizsplat';

export interface SpatialBundleServiceDefinition {
  key: SpatialBundleServiceKey;
  label: string;
  shortLabel: string;
  description: string;
  mappedTrack: SpatialServiceType | null;
  canonicalRoute: (slug: string) => string;
}

export const SPATIAL_BUNDLE_SERVICE_ORDER: SpatialBundleServiceKey[] = [
  'virtual_tour',
  'virtual_reality',
  'webxr',
  'webar',
  'vizsplat',
];

export const SPATIAL_BUNDLE_SERVICES: Record<
  SpatialBundleServiceKey,
  SpatialBundleServiceDefinition
> = {
  virtual_tour: {
    key: 'virtual_tour',
    label: 'Virtual Tour',
    shortLabel: 'Virtual Tour',
    description: '360° Pano2VR interactive walkthrough & floorplan nodes',
    mappedTrack: 'virtual_tour',
    canonicalRoute: (slug) => `/virtual-tour/${encodeURIComponent(slug)}`,
  },
  virtual_reality: {
    key: 'virtual_reality',
    label: 'Virtual Reality',
    shortLabel: 'Virtual Reality',
    description: 'Headset-ready VR immersion (Meta Quest & Apple Vision Pro)',
    mappedTrack: 'virtual_reality',
    canonicalRoute: (slug) => `/xr-world/virtual-reality/${encodeURIComponent(slug)}`,
  },
  webxr: {
    key: 'webxr',
    label: 'WebXR',
    shortLabel: 'WebXR',
    description: 'Interactive WebXR 3D orbit & embedded GLB/GLTF models',
    mappedTrack: 'webxr_3d',
    canonicalRoute: (slug) => `/xr-world/webxr/${encodeURIComponent(slug)}`,
  },
  webar: {
    key: 'webar',
    label: 'WebAR',
    shortLabel: 'WebAR',
    description: 'Tabletop AR Quick Look (.usdz) & Android ARCore (.glb)',
    mappedTrack: 'tabletop_ar',
    canonicalRoute: (slug) => `/xr-world/webar/${encodeURIComponent(slug)}`,
  },
  vizsplat: {
    key: 'vizsplat',
    label: 'VizSplat',
    shortLabel: 'VizSplat',
    description: 'Hosted Pano2VR & Gaussian Splatting captures (.sog, .spz, .splat, .ply, .ksplat)',
    mappedTrack: 'vizsplat',
    canonicalRoute: (slug) => `/xr-world/vizsplat/${encodeURIComponent(slug)}`,
  },
};

export const SPATIAL_BUNDLE_ALLOWED_EXTENSIONS: string[] = [
  '.html', '.htm', '.xml', '.js', '.mjs', '.css', '.json', '.svg',
  '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.ico',
  '.mp4', '.webm', '.mp3', '.ogg', '.wav',
  '.woff', '.woff2', '.ttf', '.otf', '.txt',
  '.sog', '.glb', '.gltf', '.usdz', '.ply', '.splat', '.spz', '.ksplat', '.bin',
  '.ktx2', '.hdr', '.exr', '.wasm',
];

export type ViewerMode = 'headless' | 'raw_html';

export type AssetGroupCategory =
  | 'panorama_tiles'
  | 'pano_manifest'
  | 'splat_models'
  | 'glb_models'
  | 'usdz_models'
  | 'webxr_html_bloat'
  | 'other';

export interface ManifestFileEntry {
  relativePath: string;
  sizeBytes: number;
  category: AssetGroupCategory;
  safeToRemove: boolean;
  optionalFallback?: boolean;
  defaultSelected?: boolean;
  reason?: string;
}

export interface Pano2VrHotspotLink {
  id: string;
  targetNodeId: string;
  yaw: number;
  pitch: number;
  targetView?: { yaw: number; pitch: number; fov?: number };
  title?: string;
  description?: string;
  skinId?: string;
  isInfoPin?: boolean;
  targetService?: 'webxr' | 'webar' | 'vr' | 'vizsplat';
  targetAssetUrl?: string;
  modelUrl?: string;
  modelFormat?: string;
}

export interface Pano2VrPolyHotspot {
  id: string;
  title?: string;
  description?: string;
  targetNodeId?: string;
  vertices: Array<{ yaw: number; pitch: number }>;
}

export interface Pano2VrParsedNode {
  nodeId: string;
  title: string;
  yaw: number;
  pitch: number;
  fov: number;
  fovMin?: number;
  fovMax?: number;
  northOffset?: number;
  floorplanPin?: { fx: number; fy: number };
  tileUrlTemplate?: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  levelSize?: number;
  tileSize?: number;
  maxLevel?: number;
  hotspots: Pano2VrHotspotLink[];
  polyHotspots?: Pano2VrPolyHotspot[];
}

export interface SpatialBundleMetadata {
  id: string;
  bundleName: string;
  enabledServices: SpatialBundleServiceKey[];
  bundleReleaseUrl: string;
  mirrorEntryUrl?: string;
  version: number;
  storageProvider: SpatialStorageProviderId;
  storagePrefix: string;
  entryFile: string;
  fileCount: number;
  totalBytes: number;
  checksumSha256: string;
  releaseNotes?: string;
  activatedBy: string;
  activatedAt: string;
  detectedModelFiles?: string[];
  driveFileId?: string;
  driveFileName?: string;
  viewerMode?: ViewerMode;
  allowRawHtmlToggle?: boolean;
  disabledNodeIds?: string[];
  panoNodes?: Pano2VrParsedNode[];
  assetGroups?: Record<AssetGroupCategory, { count: number; totalBytes: number }>;
}

export interface Pano2VrParsedMetadata {
  xmlFound: boolean;
  entryFile: string;
  htmlCandidates: string[];
  tourTitle?: string;
  nodeCount: number;
  startNodeId?: string;
  hasFloorplan: boolean;
  hasSkin: boolean;
  hasWebXr: boolean;
  hasGyro: boolean;
  tileFileCount: number;
}

export interface SpatialAssetMetadata {
  pano2vr?: Pano2VrParsedMetadata;
  hasUsdz?: boolean;
  hasGlb?: boolean;
  splatFormat?: string;
  primaryAssetFile?: string;
  physicalScale?: string;
  detectedModelFiles?: string[];
  warnings?: string[];
}

export interface ReleaseFileManifestItem {
  relativePath: string;
  sizeBytes: number;
  contentType: string;
}

export type SpatialReleaseFileEntry = ReleaseFileManifestItem;
export type SpatialReleaseMetadata = SpatialAssetMetadata;

export interface SpatialRelease {
  id: string;
  version: number;
  status: ReleaseStatus;
  storageProvider: SpatialStorageProviderId;
  storagePrefix: string;
  entryFile: string;
  publicEntryUrl: string;
  mirrorEntryUrl?: string;
  fileCount: number;
  totalBytes: number;
  checksumSha256: string;
  releaseNotes: string;
  uploadedBy: string;
  createdAt: string;
  promotedAt?: string;
  parsedMetadata: SpatialAssetMetadata;
  files: ReleaseFileManifestItem[];
  bundleId?: string;
  bundleName?: string;
  bundleServices?: SpatialBundleServiceKey[];
  isBundleRelease?: boolean;
  driveFileId?: string;
  driveFileName?: string;
  viewerMode?: ViewerMode;
  allowRawHtmlToggle?: boolean;
  disabledNodeIds?: string[];
  panoNodes?: Pano2VrParsedNode[];
  assetGroups?: Record<AssetGroupCategory, { count: number; totalBytes: number }>;
}

export interface SpatialServiceTrack {
  serviceType: SpatialServiceType;
  enabled: boolean;
  canonicalSlug: string;
  visibility: TrackVisibility;
  accessCode?: string;
  publishedReleaseId: string | null;
  releases: SpatialRelease[];
  updatedAt: string;
}

export interface SpatialAuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: 'project_created' | 'uploaded' | 'promoted' | 'rolled_back' | 'archived' | 'updated';
  serviceType?: SpatialServiceType;
  version?: number;
  detail: string;
}

export interface SpatialProjectMilestone {
  id: string;
  label: string;
  createdAt: string;
  versions: Partial<Record<SpatialServiceType, number>>;
}

export interface SpatialProjectRecord {
  id: string;
  slug: string;
  title: string;
  clientName: string;
  clientCompany: string;
  defaultStorageProvider: SpatialStorageProviderId;
  tracks: Record<SpatialServiceType, SpatialServiceTrack>;
  activeBundle?: SpatialBundleMetadata | null;
  bundleHistory?: SpatialBundleMetadata[];
  syncedTourState?: Record<string, unknown> | null;
  milestones: SpatialProjectMilestone[];
  auditLog: SpatialAuditEvent[];
  createdAt: string;
  updatedAt: string;
}
