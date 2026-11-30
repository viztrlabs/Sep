export type VRSceneLayerMode = 'geometry-3d' | 'panorama-360' | 'hybrid-overlay';

export type SupportedSpatialAssetKind =
  | 'splat'
  | 'ply'
  | 'spz'
  | 'sog'
  | 'ksplat'
  | 'glb'
  | 'gltf'
  | 'usdz'
  | 'obj'
  | 'fbx'
  | 'panorama'
  | 'xml-manifest'
  | 'exr'
  | 'hdr'
  | 'still-image'
  | 'video'
  | 'sphr-bootstrap';

export type SpatialDisciplineKey =
  | 'vizsplat'
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'still-renders'
  | 'walkthrough-animation';

export interface ServiceFormatSpec {
  discipline: SpatialDisciplineKey;
  label: string;
  accept: string;
  extensions: string[];
  description: string;
}

export const SERVICE_IMPORT_FORMATS: Record<SpatialDisciplineKey, ServiceFormatSpec> = {
  vizsplat: {
    discipline: 'vizsplat',
    label: 'VizSplat (Gaussian Splatting)',
    accept: '.spz,.splat,.ply,.sog,.ksplat',
    extensions: ['.spz', '.splat', '.ply', '.sog', '.ksplat'],
    description: 'SparkJS 2.0 LoD radiance fields (.spz, .splat, .ply, .sog, .ksplat)',
  },
  webxr: {
    discipline: 'webxr',
    label: 'WebXR Spatial Architecture',
    accept: '.glb,.gltf,.usdz,.obj,.fbx',
    extensions: ['.glb', '.gltf', '.usdz', '.obj', '.fbx'],
    description: '1:1 metric 3D meshes with automatic floor collider (.glb, .gltf, .usdz, .obj, .fbx)',
  },
  webar: {
    discipline: 'webar',
    label: 'WebAR Tabletop / Quick Look',
    accept: '.glb,.gltf,.usdz,.obj,.fbx',
    extensions: ['.glb', '.gltf', '.usdz', '.obj', '.fbx'],
    description: 'Tabletop & Quick Look 3D assets (.glb, .gltf, .usdz, .obj, .fbx)',
  },
  'virtual-reality': {
    discipline: 'virtual-reality',
    label: 'Virtual Reality (1:1 VR)',
    accept: '.glb,.gltf,.usdz,.obj,.fbx,.jpg,.jpeg,.webp,.png',
    extensions: ['.glb', '.gltf', '.usdz', '.obj', '.fbx', '.jpg', '.webp', '.png'],
    description: 'VR meshes with floor locomotion colliders (.glb, .gltf, .usdz, .obj, .fbx) or 360° skybox',
  },
  'virtual-tour': {
    discipline: 'virtual-tour',
    label: 'Virtual Tour (16K 360°)',
    accept: '.jpg,.jpeg,.webp,.png,.xml',
    extensions: ['.jpg', '.webp', '.png', '.xml'],
    description: 'Equirectangular 360° panoramas (.jpg, .webp, .png) & .xml package manifests',
  },
  'still-renders': {
    discipline: 'still-renders',
    label: 'Studio — Still Renders',
    accept: '.exr,.hdr,.png,.jpg,.jpeg',
    extensions: ['.exr', '.hdr', '.png', '.jpg'],
    description: 'HDR / EXR & 8K still plates (.exr, .hdr, .png, .jpg) for Clay vs. Final comparison',
  },
  'walkthrough-animation': {
    discipline: 'walkthrough-animation',
    label: 'Studio — Cinema Animation',
    accept: '.mp4,.webm',
    extensions: ['.mp4', '.webm'],
    description: '4K 60fps walkthrough cinema streams (.mp4, .webm)',
  },
};

export interface RemoteDemoPreset {
  id: string;
  label: string;
  badge: string;
  url: string;
  targetService: SpatialDisciplineKey;
  kind: SupportedSpatialAssetKind;
}

export const REMOTE_DEMO_PRESETS: RemoteDemoPreset[] = [
  {
    id: 'kitchen-splat',
    label: 'Kitchen Demo (.splat)',
    badge: 'Gaussian Splat · .splat',
    url: 'https://huggingface.co/cakewalk/splat-data/resolve/main/kitchen.splat',
    targetService: 'vizsplat',
    kind: 'splat',
  },
  {
    id: 'pavilion-spz',
    label: 'Pavilion Site (.spz)',
    badge: 'SparkJS 2.0 LoD · .spz',
    url: '/splats/pavilion-site.spz',
    targetService: 'vizsplat',
    kind: 'spz',
  },
  {
    id: 'nordic-glb',
    label: 'Nordic Pavilion (.glb)',
    badge: '1:1 WebXR Mesh · .glb',
    url: '/models/nordic-pavilion.glb',
    targetService: 'webxr',
    kind: 'glb',
  },
  {
    id: 'salon-360',
    label: 'Salon 360° Panorama',
    badge: '16K Equirectangular · .jpg',
    url: '/images/viztr/xr-virtual-tour.jpg',
    targetService: 'virtual-tour',
    kind: 'panorama',
  },
];

export interface ParsedTourXmlManifest {
  title?: string;
  scenes: Array<{
    id: string;
    title: string;
    panoramaUrl: string;
  }>;
}

/**
 * Parse a krpano-style or VizTR Virtual Tour XML package manifest into scene nodes.
 */
export function parseVirtualTourXmlManifest(xmlText: string, baseUrl?: string): ParsedTourXmlManifest {
  if (typeof DOMParser === 'undefined') {
    return { scenes: [] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) {
    return { scenes: [] };
  }

  const resolveAssetUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (!baseUrl) return trimmed;
    try {
      return new URL(trimmed, baseUrl).toString();
    } catch {
      return trimmed;
    }
  };

  const krpanoEl = doc.querySelector('krpano, tour, manifest');
  const title = krpanoEl?.getAttribute('title') || undefined;
  const scenes: ParsedTourXmlManifest['scenes'] = [];

  doc.querySelectorAll('scene').forEach((sceneEl, idx) => {
    const id = sceneEl.getAttribute('name') || sceneEl.getAttribute('id') || `xml-scene-${idx + 1}`;
    const sceneTitle = sceneEl.getAttribute('title') || id;
    const sphereEl = sceneEl.querySelector('image > sphere, image > equirectangular, sphere, preview');
    const urlAttr =
      sphereEl?.getAttribute('url') ||
      sceneEl.getAttribute('url') ||
      sceneEl.getAttribute('panorama') ||
      '';
    const resolved = resolveAssetUrl(urlAttr);
    if (resolved) {
      scenes.push({ id, title: sceneTitle, panoramaUrl: resolved });
    }
  });

  if (scenes.length === 0) {
    const fallbackEl = doc.querySelector('sphere[url], equirectangular[url], image[url]');
    const urlAttr = fallbackEl?.getAttribute('url') || '';
    const resolved = resolveAssetUrl(urlAttr);
    if (resolved) {
      scenes.push({ id: 'xml-scene-1', title: title || 'Imported 360° Manifest', panoramaUrl: resolved });
    }
  }

  return { title, scenes };
}

export interface UnifiedSpatialNode {
  id: string;
  name: string;
  shortName: string;
  panoramaUrl: string;
  thumbnailUrl: string;
  floorX: number;
  floorY: number;
  initialYawDeg: number;
  vrPos: [number, number, number];
  vrLookAt: [number, number, number];
  vrFloorY: number;
  targetId: string;
  targetLabel: string;
  secondaryTargetId: string;
  secondaryTargetLabel: string;
  infoTitle: string;
  infoDescription: string;
}

export const UNIFIED_SPATIAL_NODES: UnifiedSpatialNode[] = [
  {
    id: 'salon',
    name: 'Main Double-Height Salon',
    shortName: 'Main Salon',
    panoramaUrl: '/images/viztr/xr-virtual-tour.jpg',
    thumbnailUrl: '/images/viztr/xr-virtual-tour.jpg',
    floorX: 30,
    floorY: 56,
    initialYawDeg: 10,
    vrPos: [-0.4, 2.4, 0.6],
    vrLookAt: [1.6, 2.4, 3.8],
    vrFloorY: 0.8,
    targetId: 'terrace',
    targetLabel: 'Step onto Cantilevered Twilight Terrace',
    secondaryTargetId: 'gallery',
    secondaryTargetLabel: 'Ascend to Upper Travertine Gallery',
    infoTitle: 'Double-Height Living Volume · 6.4m Glazing',
    infoDescription:
      'Low-iron structural glass curtain wall calibrated in 16K equirectangular Corona spectral lighting.',
  },
  {
    id: 'terrace',
    name: 'Cantilevered Twilight Terrace',
    shortName: 'Twilight Terrace',
    panoramaUrl: '/images/viztr/hero-pavilion.jpg',
    thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
    floorX: 72,
    floorY: 32,
    initialYawDeg: -24,
    vrPos: [5.6, 1.6, 5.8],
    vrLookAt: [0.6, 2.3, 0.2],
    vrFloorY: 0.0,
    targetId: 'gallery',
    targetLabel: 'Enter Upper Travertine Gallery',
    secondaryTargetId: 'salon',
    secondaryTargetLabel: 'Return to Main Double-Height Salon',
    infoTitle: 'Infinity Basalt Deck & Cantilever Slab',
    infoDescription:
      '4.8m post-tensioned board-formed concrete overhang framing coastal twilight reflections.',
  },
  {
    id: 'gallery',
    name: 'Upper Travertine Gallery',
    shortName: 'Travertine Gallery',
    panoramaUrl: '/images/viztr/studio-interior.jpg',
    thumbnailUrl: '/images/viztr/studio-interior.jpg',
    floorX: 54,
    floorY: 76,
    initialYawDeg: 35,
    vrPos: [1.2, 6.26, 0.4],
    vrLookAt: [2.2, 6.1, -1.6],
    vrFloorY: 4.66,
    targetId: 'salon',
    targetLabel: 'Return to Main Double-Height Salon',
    secondaryTargetId: 'terrace',
    secondaryTargetLabel: 'Walk to Cantilevered Twilight Terrace',
    infoTitle: 'Honed Roman Travertine & Warm Timber Baffles',
    infoDescription:
      'Acoustic white-oak ceiling slats paired with indirect 2700K architectural cove illumination.',
  },
];

export interface IngestedAssetRecord {
  name: string;
  kind: SupportedSpatialAssetKind;
  url: string;
  isObjectUrl: boolean;
}

export function extractSpatialExtension(fileNameOrUrl: string): string {
  const cleaned = fileNameOrUrl.trim().split('#')[0].split('?')[0].toLowerCase();
  const dotIdx = cleaned.lastIndexOf('.');
  return dotIdx >= 0 ? cleaned.slice(dotIdx) : '';
}

export function classifySpatialFile(
  fileNameOrUrl: string,
  activeDiscipline?: SpatialDisciplineKey | string
): SupportedSpatialAssetKind | null {
  const sanitizedUrl = fileNameOrUrl.trim();
  const ext = extractSpatialExtension(sanitizedUrl);
  if (!ext) return null;

  if (ext === '.spz') return 'spz';
  if (ext === '.splat') return 'splat';
  if (ext === '.ply') return 'ply';
  if (ext === '.sog') return 'sog';
  if (ext === '.ksplat') return 'ksplat';
  if (ext === '.glb') return 'glb';
  if (ext === '.gltf') return 'gltf';
  if (ext === '.usdz') return 'usdz';
  if (ext === '.obj') return 'obj';
  if (ext === '.fbx') return 'fbx';
  if (ext === '.xml') return 'xml-manifest';
  if (ext === '.exr') return 'exr';
  if (ext === '.hdr') return 'hdr';
  if (ext === '.mp4' || ext === '.webm') return 'video';
  if (ext === '.json') return 'sphr-bootstrap';

  if (ext === '.jpg' || ext === '.jpeg' || ext === '.webp' || ext === '.png') {
    if (activeDiscipline === 'still-renders') {
      return 'still-image';
    }
    return 'panorama';
  }
  return null;
}

export async function requestGyroscopePermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    return 'unsupported';
  }
  const DevOrient = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof DevOrient.requestPermission === 'function') {
    try {
      const state = await DevOrient.requestPermission();
      return state === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}
