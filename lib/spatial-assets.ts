export type VRSceneLayerMode = 'geometry-3d' | 'panorama-360' | 'hybrid-overlay';

export type SupportedSpatialAssetKind = 'glb' | 'gltf' | 'usdz' | 'panorama';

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

export function classifySpatialFile(fileName: string): SupportedSpatialAssetKind | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.glb')) return 'glb';
  if (lower.endsWith('.gltf')) return 'gltf';
  if (lower.endsWith('.usdz')) return 'usdz';
  if (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.png')
  ) {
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
