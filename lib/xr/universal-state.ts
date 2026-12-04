import { SPATIAL_SERVICES, type SpatialServiceItem } from '@/lib/xr/services-registry';
import { CANONICAL_EXPERIENCES } from '@/lib/xr/service-viewers';

export type SpatialServiceType = 'WEBXR' | 'AR' | 'VR' | 'TOUR' | 'SPLAT';
export type ArScalePreset = '1:1' | '1:50' | '1:100';
export type VrHeadsetStatus = 'checking' | 'ready' | 'unsupported' | 'presenting';

export interface SpatialProjectModels {
  glbUrl?: string;
  usdzUrl?: string;
  panoramaTourSlug?: string;
  splatUrl?: string;
  colliderMeshUrl?: string;
}

export interface SpatialFleetEntry {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  defaultService: SpatialServiceType;
  categoryLabel: string;
  thumbnailUrl: string;
  metrics: string;
  hardwareSupport: string[];
  models: SpatialProjectModels;
  source: 'canonical' | 'splat-fleet' | 'tour-fleet';
}

export interface SpatialTourTelemetry {
  stationId: string;
  stationTitle: string;
  stations: Array<{ id: string; label: string }>;
  compassDeg: number;
  compassCardinal: string;
  measuredDistanceMeters: number | null;
  measurePointCount: 0 | 1 | 2;
}

export interface SpatialSplatTelemetry {
  splatCount: number;
  tier: string;
  renderScale: number;
  fps?: number;
}

export interface WebGLPerfSnapshot {
  fps: number;
  frameTimeMs: number;
  avgFrameTimeMs: number;
  worstFrameTimeMs: number;
  dropCount: number;
  frameHistoryMs: number[];
  geometries: number;
  textures: number;
  programs: number;
  drawCalls: number;
  triangles: number;
  points: number;
  geometryBytes: number;
  textureBytes: number;
  totalGpuBytes: number;
  jsHeapBytes: number | null;
  jsHeapLimitBytes: number | null;
  isSoftwareGl: boolean;
  updatedAt: number;
}

export const SERVICE_TABS: Array<{
  id: SpatialServiceType;
  label: string;
  shortLabel: string;
  hash: string;
  description: string;
}> = [
  {
    id: 'WEBXR',
    label: 'WebXR Orbit',
    shortLabel: 'WebXR',
    hash: 'webxr',
    description: 'PBR Orbit · ACES Filmic · Live Sun Azimuth',
  },
  {
    id: 'AR',
    label: 'Tabletop AR',
    shortLabel: 'Tabletop AR',
    hash: 'webar',
    description: '1:1 / 1:50 / 1:100 · QuickLook USDZ & SceneViewer',
  },
  {
    id: 'VR',
    label: '1:1 VR Headset',
    shortLabel: 'VR 6DoF',
    hash: 'vr',
    description: 'WebXR 6DoF · Floor Collision Snap · Teleport',
  },
  {
    id: 'TOUR',
    label: '16K Virtual Tour',
    shortLabel: 'Virtual Tour',
    hash: 'tour',
    description: '16K Sphere · Frosted Floor Discs · 650ms Dolly',
  },
  {
    id: 'SPLAT',
    label: 'VizSplat (3DGS)',
    shortLabel: 'VizSplat',
    hash: 'splat',
    description: 'SparkJS 2.0 Radiance Field · LoD & Dyno Fly-In',
  },
];

export const SERVICE_TO_HASH: Record<SpatialServiceType, string> = {
  WEBXR: 'webxr',
  AR: 'webar',
  VR: 'vr',
  TOUR: 'tour',
  SPLAT: 'splat',
};

export function parseSpatialServiceAlias(raw?: string | null): SpatialServiceType | null {
  if (!raw) return null;
  const clean = raw.replace(/^#/, '').trim().toLowerCase();
  if (!clean) return null;

  if (clean === 'webxr' || clean === 'orbit' || clean === '3d') return 'WEBXR';
  if (clean === 'ar' || clean === 'webar' || clean === 'tabletop' || clean === 'quicklook') {
    return 'AR';
  }
  if (
    clean === 'vr' ||
    clean === 'virtual-reality' ||
    clean === 'headset' ||
    clean === 'immersive-vr'
  ) {
    return 'VR';
  }
  if (
    clean === 'tour' ||
    clean === 'virtual-tour' ||
    clean === '360' ||
    clean === '360-tour' ||
    clean === 'panorama' ||
    clean === 'matterport'
  ) {
    return 'TOUR';
  }
  if (
    clean === 'splat' ||
    clean === 'vizsplat' ||
    clean === '3dgs' ||
    clean === 'gaussian-splat' ||
    clean === 'supersplat'
  ) {
    return 'SPLAT';
  }
  return null;
}

export function resolveSpatialStateFromUrl(
  fallbackService: SpatialServiceType,
  fallbackProjectSlug: string
): { service: SpatialServiceType; projectSlug: string } {
  if (typeof window === 'undefined') {
    return { service: fallbackService, projectSlug: fallbackProjectSlug };
  }

  const hashService = parseSpatialServiceAlias(window.location.hash);
  const searchParams = new URLSearchParams(window.location.search);
  const queryService = parseSpatialServiceAlias(searchParams.get('service'));
  const queryProject = searchParams.get('project')?.trim();

  return {
    service: hashService || queryService || fallbackService,
    projectSlug: queryProject || fallbackProjectSlug,
  };
}

export function syncSpatialUrl(
  service: SpatialServiceType,
  projectSlug: string,
  syncProjectParam = true
): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('service', service);
    if (syncProjectParam && projectSlug) {
      url.searchParams.set('project', projectSlug);
    }
    url.hash = `#${SERVICE_TO_HASH[service]}`;
    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, '', nextRelative);
    }
  } catch {
    // Non-fatal in constrained iframe contexts
  }
}

export function buildDefaultCanonicalFleet(): SpatialFleetEntry[] {
  const serviceMap = new Map<string, SpatialServiceItem>(
    SPATIAL_SERVICES.map((item) => [item.id, item])
  );

  return CANONICAL_EXPERIENCES.map((exp) => {
    const mappedService = parseSpatialServiceAlias(exp.serviceSlug) || 'WEBXR';
    const registryItem = serviceMap.get(exp.serviceSlug);
    return {
      id: exp.id,
      slug: exp.slug,
      title: exp.projectName,
      subtitle: `${exp.clientName} · ${exp.location}`,
      defaultService: mappedService,
      categoryLabel: registryItem?.badge || exp.specs.engine,
      thumbnailUrl: exp.heroImage,
      metrics: registryItem?.metrics || `${exp.specs.engine} · ${exp.specs.resolution}`,
      hardwareSupport: registryItem?.hardwareSupport || [exp.specs.delivery],
      models: {
        panoramaTourSlug:
          mappedService === 'TOUR' ? exp.slug : 'obsidian-pavilion-tour',
        splatUrl:
          mappedService === 'SPLAT'
            ? 'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat'
            : undefined,
      },
      source: 'canonical',
    };
  });
}
