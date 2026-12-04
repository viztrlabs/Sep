export interface SphrSplatItem {
  id: string;
  title?: string;
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  visible?: boolean;
}

export interface SphrNodeLink {
  targetNodeId: string;
  label?: string;
  yaw?: number;
  pitch?: number;
  position?: [number, number, number];
}

export interface SphrNodeItem {
  id: string;
  title: string;
  panoramaUrl: string;
  thumbnailUrl?: string;
  position?: [number, number, number];
  initialYaw?: number;
  initialPitch?: number;
  floorY?: number;
  links?: SphrNodeLink[];
}

export interface SphrTagItem {
  id: string;
  title: string;
  description?: string;
  position: [number, number, number];
  nodeId?: string;
  category?: string;
  mediaUrl?: string;
  linkUrl?: string;
}

export interface SphrSpaceConfig {
  version?: string;
  space: {
    id: string;
    title: string;
    subtitle?: string;
    description?: string;
    primaryDiscipline?: string;
    sharing?: {
      isPublished?: boolean;
      passwordProtected?: boolean;
      passcodeSalt?: string;
      passcodeHash?: string;
      embedAllowed?: boolean;
    };
  };
  camera?: {
    position?: [number, number, number];
    target?: [number, number, number];
    fov?: number;
  };
  layers?: {
    splats?: SphrSplatItem[];
    meshes?: Array<{
      id: string;
      title?: string;
      url: string;
      collider?: boolean;
      visible?: boolean;
      scale?: number;
    }>;
    panoramas?: SphrNodeItem[];
    nodes?: SphrNodeItem[];
    tags?: SphrTagItem[];
  };
  nodes?: SphrNodeItem[];
  tags?: SphrTagItem[];
  splats?: SphrSplatItem[];
  metadata?: Record<string, any>;
}

export const CANONICAL_SPHR_SPACES: Record<string, SphrSpaceConfig> = {
  'nordic-pavilion': {
    version: '1.0',
    space: {
      id: 'nordic-pavilion',
      title: 'Nordic Cliffside Pavilion',
      subtitle: 'Unified Architectural Spatial World',
      primaryDiscipline: 'webxr',
      sharing: { isPublished: true, passwordProtected: false, embedAllowed: true },
    },
    camera: { position: [12, 5.5, 16], target: [0, 2.2, 0], fov: 50 },
    layers: {
      splats: [],
      meshes: [],
      nodes: [
        {
          id: 'node-atrium',
          title: 'Grand Atrium',
          panoramaUrl: '/images/viztr/hero-pavilion.jpg',
          thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
          position: [0, 1.6, 0],
          links: [{ targetNodeId: 'node-salon', label: 'Penthouse Salon', yaw: 35, pitch: -5 }],
        },
        {
          id: 'node-salon',
          title: 'Travertine Salon',
          panoramaUrl: '/images/viztr/studio-interior.jpg',
          thumbnailUrl: '/images/viztr/studio-interior.jpg',
          position: [6, 1.6, -4],
          links: [{ targetNodeId: 'node-atrium', label: 'Grand Atrium', yaw: -145, pitch: -5 }],
        },
      ],
      tags: [
        {
          id: 'tag-cantilever',
          title: 'Board-Formed Cantilever',
          description: 'Post-tensioned architectural concrete soffit calibrated for Nordic dusk exposure.',
          position: [2.4, 3.2, 1.8],
        },
      ],
    },
  },
};

export function parseSphrBootstrapJson(input: unknown): {
  valid: boolean;
  config?: SphrSpaceConfig;
  error?: string;
} {
  try {
    const raw = typeof input === 'string' ? JSON.parse(input) : input;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { valid: false, error: 'SPHR payload must be a JSON object.' };
    }
    const obj = raw as Record<string, any>;
    const spaceObj = obj.space && typeof obj.space === 'object' ? obj.space : {};
    const config: SphrSpaceConfig = {
      version: String(obj.version || '1.0'),
      space: {
        id: String(spaceObj.id || obj.id || 'custom-space'),
        title: String(spaceObj.title || obj.title || 'VizTR Spatial Scene'),
        subtitle: spaceObj.subtitle,
        description: spaceObj.description,
        primaryDiscipline: spaceObj.primaryDiscipline || 'webxr',
        sharing: spaceObj.sharing || { isPublished: true, passwordProtected: false },
      },
      camera: obj.camera || { position: [12, 5.5, 16], target: [0, 2, 0], fov: 50 },
      layers: {
        splats: obj.layers?.splats || obj.splats || [],
        meshes: obj.layers?.meshes || obj.meshes || [],
        nodes: obj.layers?.nodes || obj.layers?.panoramas || obj.nodes || [],
        tags: obj.layers?.tags || obj.tags || [],
      },
      nodes: obj.nodes || obj.layers?.nodes || [],
      tags: obj.tags || obj.layers?.tags || [],
      splats: obj.splats || obj.layers?.splats || [],
      metadata: obj.metadata || {},
    };
    return { valid: true, config };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid SPHR JSON payload',
    };
  }
}

export function extractSphrDisciplineLayers(config: SphrSpaceConfig | Record<string, any>) {
  const splats: SphrSplatItem[] = config?.layers?.splats || config?.splats || [];
  const meshes: Array<any> = config?.layers?.meshes || config?.meshes || [];
  const nodes: SphrNodeItem[] =
    config?.layers?.nodes || config?.layers?.panoramas || config?.nodes || [];
  const tags: SphrTagItem[] = config?.layers?.tags || config?.tags || [];
  return {
    splats,
    meshes,
    nodes,
    tags,
    hasSplat: splats.length > 0,
    hasMesh: meshes.length > 0,
    hasPanorama: nodes.length > 0,
  };
}

export function resolvePrimaryDisciplineFromSphr(
  config: SphrSpaceConfig | Record<string, any>
): 'webxr' | 'webar' | 'virtual-reality' | 'virtual-tour' | 'vizsplat' {
  const explicit = String(config?.space?.primaryDiscipline || '').toLowerCase();
  if (
    explicit === 'webxr' ||
    explicit === 'webar' ||
    explicit === 'virtual-reality' ||
    explicit === 'virtual-tour' ||
    explicit === 'vizsplat'
  ) {
    return explicit;
  }
  const layers = extractSphrDisciplineLayers(config);
  if (layers.hasSplat) return 'vizsplat';
  if (layers.hasPanorama && !layers.hasMesh) return 'virtual-tour';
  return 'webxr';
}

export function buildSphrBootstrapConfig(
  partial: Partial<SphrSpaceConfig> & { id?: string; title?: string }
): SphrSpaceConfig {
  const base = CANONICAL_SPHR_SPACES['nordic-pavilion'];
  return {
    ...base,
    ...partial,
    space: {
      ...base.space,
      ...(partial.space || {}),
      id: partial.space?.id || partial.id || base.space.id,
      title: partial.space?.title || partial.title || base.space.title,
    },
    layers: {
      ...base.layers,
      ...(partial.layers || {}),
    },
  };
}
