export interface SphrSplatItem {
  id: string;
  title?: string;
  url: string;
  fileType?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  lod?: boolean;
  visible?: boolean;
}

export interface SphrNodeLink {
  id: string;
  targetUuid: string;
  targetNodeId?: string;
  label?: string;
  yaw?: number;
  pitch?: number;
  position?: [number, number, number];
}

export interface SphrVec3 {
  x: number;
  y: number;
  z: number;
}

export interface SphrNodeItem {
  uuid: string;
  id?: string;
  title: string;
  image: string;
  panoramaUrl?: string;
  thumbnailUrl?: string;
  position: SphrVec3;
  lookAt?: SphrVec3;
  floorY?: number;
  links?: SphrNodeLink[];
}

export interface SphrTagItem {
  id: string;
  title: string;
  text: string;
  description?: string;
  position: [number, number, number];
  nodeId?: string;
  discipline?: string;
  category?: string;
  mediaUrl?: string;
  linkUrl?: string;
}

export interface SphrSceneGraphItem {
  id: string;
  type: 'mesh' | 'splat' | 'panorama' | string;
  file: string;
  raycast?: boolean;
  visible?: boolean;
}

export interface SphrSpaceData {
  initialPosition?: SphrVec3;
  floorY?: number;
  sceneGraph?: SphrSceneGraphItem[];
  splats?: SphrSplatItem[];
  nodes?: SphrNodeItem[];
  tags?: SphrTagItem[];
}

export interface SphrSpaceConfig {
  version?: string;
  space: {
    id: string;
    title: string;
    subtitle?: string;
    description?: string;
    type: string;
    primaryDiscipline?: string;
    mesh?: string;
    sharing?: {
      isPublished?: boolean;
      passwordProtected?: boolean;
      passwordSalt?: string;
      passwordHash?: string;
      passcodeSalt?: string;
      passcodeHash?: string;
      embedAllowed?: boolean;
    };
    space_data: SphrSpaceData;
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
  metadata?: Record<string, unknown>;
}

function normalizeVec3(input: unknown, fallback: SphrVec3 = { x: 0, y: 1.6, z: 0 }): SphrVec3 {
  if (Array.isArray(input) && input.length >= 3) {
    return {
      x: Number.isFinite(Number(input[0])) ? Number(input[0]) : fallback.x,
      y: Number.isFinite(Number(input[1])) ? Number(input[1]) : fallback.y,
      z: Number.isFinite(Number(input[2])) ? Number(input[2]) : fallback.z,
    };
  }
  if (input && typeof input === 'object') {
    const v = input as Record<string, unknown>;
    return {
      x: Number.isFinite(Number(v.x)) ? Number(v.x) : fallback.x,
      y: Number.isFinite(Number(v.y)) ? Number(v.y) : fallback.y,
      z: Number.isFinite(Number(v.z)) ? Number(v.z) : fallback.z,
    };
  }
  return { ...fallback };
}

function normalizeNode(raw: any, index: number): SphrNodeItem {
  const uuid = String(raw?.uuid || raw?.id || `node-${index + 1}`);
  const image = String(raw?.image || raw?.panoramaUrl || raw?.url || '/images/viztr/hero-pavilion.jpg');
  const pos = normalizeVec3(raw?.position, { x: index * 6, y: 1.6, z: index * -2 });
  const lookAt = raw?.lookAt ? normalizeVec3(raw.lookAt, { x: pos.x, y: pos.y, z: pos.z - 2 }) : undefined;
  const rawLinks = Array.isArray(raw?.links) ? raw.links : [];
  const links: SphrNodeLink[] = rawLinks.map((lnk: any, lIdx: number) => {
    const targetUuid = String(lnk?.targetUuid || lnk?.targetNodeId || '');
    return {
      id: String(lnk?.id || `link-${uuid}-${targetUuid || lIdx}`),
      targetUuid,
      targetNodeId: lnk?.targetNodeId || targetUuid,
      label: lnk?.label ? String(lnk.label) : undefined,
      yaw: typeof lnk?.yaw === 'number' ? lnk.yaw : undefined,
      pitch: typeof lnk?.pitch === 'number' ? lnk.pitch : undefined,
      position: Array.isArray(lnk?.position) ? lnk.position : undefined,
    };
  });
  return {
    uuid,
    id: uuid,
    title: String(raw?.title || raw?.name || `Viewpoint ${index + 1}`),
    image,
    panoramaUrl: image,
    thumbnailUrl: raw?.thumbnailUrl ? String(raw.thumbnailUrl) : image,
    position: pos,
    lookAt,
    floorY: typeof raw?.floorY === 'number' ? raw.floorY : 0,
    links,
  };
}

function normalizeTag(raw: any, index: number): SphrTagItem {
  const p = Array.isArray(raw?.position)
    ? raw.position
    : raw?.position && typeof raw.position === 'object'
      ? [raw.position.x, raw.position.y, raw.position.z]
      : [0, 1.5, -2];
  const position: [number, number, number] = [
    Number.isFinite(Number(p[0])) ? Number(p[0]) : 0,
    Number.isFinite(Number(p[1])) ? Number(p[1]) : 1.5,
    Number.isFinite(Number(p[2])) ? Number(p[2]) : -2,
  ];
  const text = String(raw?.text ?? raw?.description ?? '');
  return {
    id: String(raw?.id || `tag-${index + 1}`),
    title: String(raw?.title || 'Mattertag'),
    text,
    description: text,
    position,
    nodeId: raw?.nodeId ? String(raw.nodeId) : undefined,
    discipline: raw?.discipline ? String(raw.discipline) : raw?.category ? String(raw.category) : 'webxr',
    category: raw?.category ? String(raw.category) : undefined,
    mediaUrl: raw?.mediaUrl ? String(raw.mediaUrl) : undefined,
    linkUrl: raw?.linkUrl ? String(raw.linkUrl) : undefined,
  };
}

function normalizeSplat(raw: any, index: number): SphrSplatItem {
  const url = String(raw?.url || '/splats/pavilion-site.spz');
  const extMatch = url.split('?')[0].split('.').pop()?.toLowerCase();
  return {
    id: String(raw?.id || `splat-${index + 1}`),
    title: raw?.title ? String(raw.title) : undefined,
    url,
    fileType: String(raw?.fileType || extMatch || 'spz'),
    position: Array.isArray(raw?.position) ? raw.position : undefined,
    rotation: Array.isArray(raw?.rotation) ? raw.rotation : undefined,
    scale: raw?.scale ?? 1.0,
    lod: raw?.lod !== false,
    visible: raw?.visible !== false,
  };
}

export const CANONICAL_SPHR_SPACES: Record<string, SphrSpaceConfig> = {
  'nordic-pavilion': {
    version: '1.0',
    space: {
      id: 'nordic-pavilion',
      title: 'Nordic Cliffside Pavilion',
      subtitle: 'Unified Architectural Spatial World',
      type: 'hybrid',
      primaryDiscipline: 'webxr',
      mesh: '/models/nordic-pavilion.glb',
      sharing: { isPublished: true, passwordProtected: false, embedAllowed: true },
      space_data: {
        initialPosition: { x: 8, y: 3.2, z: 10 },
        floorY: 0,
        sceneGraph: [
          {
            id: 'architecture-core',
            type: 'mesh',
            file: '/models/nordic-pavilion.glb',
            raycast: true,
            visible: true,
          },
        ],
        splats: [
          {
            id: 'pavilion-site',
            title: 'Pavilion Radiance Capture',
            url: '/splats/pavilion-site.spz',
            fileType: 'spz',
            scale: 1.0,
            lod: true,
          },
        ],
        nodes: [
          {
            uuid: 'node-atrium',
            id: 'node-atrium',
            title: 'Grand Atrium',
            image: '/images/viztr/hero-pavilion.jpg',
            panoramaUrl: '/images/viztr/hero-pavilion.jpg',
            thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
            position: { x: 0, y: 1.6, z: 0 },
            lookAt: { x: 0, y: 1.6, z: -2 },
            floorY: 0,
            links: [
              {
                id: 'link-atrium-salon',
                targetUuid: 'node-salon',
                targetNodeId: 'node-salon',
                label: 'Travertine Salon',
                yaw: 35,
                pitch: -5,
              },
            ],
          },
          {
            uuid: 'node-salon',
            id: 'node-salon',
            title: 'Travertine Salon',
            image: '/images/viztr/studio-interior.jpg',
            panoramaUrl: '/images/viztr/studio-interior.jpg',
            thumbnailUrl: '/images/viztr/studio-interior.jpg',
            position: { x: 6, y: 1.6, z: -4 },
            lookAt: { x: 6, y: 1.6, z: -6 },
            floorY: 0,
            links: [
              {
                id: 'link-salon-atrium',
                targetUuid: 'node-atrium',
                targetNodeId: 'node-atrium',
                label: 'Grand Atrium',
                yaw: -145,
                pitch: -5,
              },
            ],
          },
        ],
        tags: [
          {
            id: 'tag-cantilever',
            title: 'Board-Formed Cantilever',
            text: 'Post-tensioned architectural concrete soffit calibrated for Nordic dusk exposure.',
            description: 'Post-tensioned architectural concrete soffit calibrated for Nordic dusk exposure.',
            discipline: 'webxr',
            position: [2.4, 3.2, 1.8],
          },
        ],
      },
    },
    camera: { position: [8, 3.2, 10], target: [0, 1.6, 0], fov: 50 },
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
    const rawSpaceData =
      spaceObj.space_data && typeof spaceObj.space_data === 'object' ? spaceObj.space_data : {};

    const rawSplats: any[] =
      rawSpaceData.splats || obj.layers?.splats || obj.splats || [];
    const rawNodes: any[] =
      rawSpaceData.nodes ||
      obj.layers?.nodes ||
      obj.layers?.panoramas ||
      obj.nodes ||
      (Array.isArray(obj.rooms) ? obj.rooms : []);
    const rawTags: any[] =
      rawSpaceData.tags || obj.layers?.tags || obj.tags || [];

    const normalizedSplats = Array.isArray(rawSplats) ? rawSplats.map(normalizeSplat) : [];
    const normalizedNodes = Array.isArray(rawNodes) ? rawNodes.map(normalizeNode) : [];
    const normalizedTags = Array.isArray(rawTags) ? rawTags.map(normalizeTag) : [];

    const inferredMesh =
      spaceObj.mesh ||
      obj.mesh ||
      obj.modelUrl ||
      obj.glbUrl ||
      obj.layers?.meshes?.[0]?.url ||
      (Array.isArray(rawSpaceData.sceneGraph) ? rawSpaceData.sceneGraph.find((s: any) => s?.file)?.file : undefined);

    const inferredType =
      spaceObj.type ||
      spaceObj.primaryDiscipline ||
      obj.type ||
      (normalizedSplats.length > 0 && inferredMesh ? 'hybrid' : normalizedSplats.length > 0 ? 'splat' : 'webxr');

    const initialPos = rawSpaceData.initialPosition
      ? normalizeVec3(rawSpaceData.initialPosition, { x: 0, y: 1.6, z: 6.5 })
      : obj.camera?.position
        ? normalizeVec3(obj.camera.position, { x: 0, y: 1.6, z: 6.5 })
        : { x: 0, y: 1.6, z: 6.5 };

    const sharing = spaceObj.sharing && typeof spaceObj.sharing === 'object' ? spaceObj.sharing : {};

    const config: SphrSpaceConfig = {
      version: String(obj.version || '1.0'),
      space: {
        id: String(spaceObj.id || obj.id || 'custom-space'),
        title: String(spaceObj.title || obj.title || 'VizTR Spatial Scene'),
        subtitle: spaceObj.subtitle ? String(spaceObj.subtitle) : undefined,
        description: spaceObj.description ? String(spaceObj.description) : undefined,
        type: String(inferredType),
        primaryDiscipline: String(spaceObj.primaryDiscipline || inferredType),
        mesh: inferredMesh ? String(inferredMesh) : undefined,
        sharing: {
          isPublished: sharing.isPublished !== false,
          passwordProtected: Boolean(sharing.passwordProtected),
          passwordSalt: sharing.passwordSalt || sharing.passcodeSalt,
          passwordHash: sharing.passwordHash || sharing.passcodeHash,
          embedAllowed: sharing.embedAllowed !== false,
        },
        space_data: {
          initialPosition: initialPos,
          floorY: typeof rawSpaceData.floorY === 'number' ? rawSpaceData.floorY : 0,
          sceneGraph: Array.isArray(rawSpaceData.sceneGraph)
            ? rawSpaceData.sceneGraph
            : inferredMesh
              ? [{ id: 'architecture-core', type: 'mesh', file: String(inferredMesh), raycast: true, visible: true }]
              : [],
          splats: normalizedSplats,
          nodes: normalizedNodes,
          tags: normalizedTags,
        },
      },
      camera: obj.camera || { position: [initialPos.x, initialPos.y, initialPos.z], target: [0, 1.6, 0], fov: 50 },
      layers: {
        splats: normalizedSplats,
        meshes: obj.layers?.meshes || (inferredMesh ? [{ id: 'architecture-core', url: String(inferredMesh) }] : []),
        nodes: normalizedNodes,
        tags: normalizedTags,
      },
      nodes: normalizedNodes,
      tags: normalizedTags,
      splats: normalizedSplats,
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
  const spaceData = config?.space?.space_data || {};
  const splats: SphrSplatItem[] =
    spaceData.splats || config?.layers?.splats || config?.splats || [];
  const meshes: Array<any> = config?.layers?.meshes || config?.meshes || [];
  const nodes: SphrNodeItem[] =
    spaceData.nodes || config?.layers?.nodes || config?.layers?.panoramas || config?.nodes || [];
  const tags: SphrTagItem[] =
    spaceData.tags || config?.layers?.tags || config?.tags || [];

  const meshUrl: string | null =
    config?.space?.mesh ||
    meshes[0]?.url ||
    spaceData?.sceneGraph?.find((g: any) => g?.file)?.file ||
    null;
  const primarySplatUrl: string | null = splats[0]?.url || null;
  const entryPanoramaUrl: string | null =
    nodes[0]?.image || nodes[0]?.panoramaUrl || null;
  const webarModelUrl: string | null =
    config?.space?.usdz || config?.usdzUrl || meshUrl || null;

  return {
    webxr: { meshUrl },
    webar: { modelUrl: webarModelUrl },
    vizsplat: { primarySplatUrl },
    virtualTour: { entryPanoramaUrl },
    splats,
    meshes,
    nodes,
    tags,
    hasSplat: splats.length > 0,
    hasMesh: Boolean(meshUrl) || meshes.length > 0,
    hasPanorama: nodes.length > 0,
  };
}

export function resolvePrimaryDisciplineFromSphr(
  config: SphrSpaceConfig | Record<string, any>
): 'webxr' | 'webar' | 'virtual-reality' | 'virtual-tour' | 'vizsplat' {
  const explicit = String(
    config?.space?.primaryDiscipline || config?.space?.type || ''
  ).toLowerCase();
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
      space_data: {
        ...base.space.space_data,
        ...(partial.space?.space_data || {}),
      },
    },
  };
}
