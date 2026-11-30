/**
 * SPHR Unified Space Schema & SensAI WebXR World Model Adapter
 *
 * Patterns extracted from lukehollis/sphr (bootstrap.json space schema)
 * and viztrlabs/sensai-webxr-worldmodels (multi-discipline spatial world representation).
 *
 * Unifies all 5 VizTR XR World disciplines:
 * 1. VizSplat (Gaussian Splatting LoD fields)
 * 2. WebXR (Browser-native 3D interactive geometry & scene graph)
 * 3. WebAR (Surface hit-test, tabletop scale, QuickLook)
 * 4. Virtual Reality (1:1 WebXR immersive VR with dollhouse collider)
 * 5. Virtual Tour (Equirectangular 360° panoramic node graph)
 */

import type { SpatialDisciplineKey } from '@/lib/spatial-assets';

export interface SphrSplatItem {
  id: string;
  url: string;
  fileType: string;
  scale?: number;
  lod?: boolean;
}

export interface SphrNodeLink {
  id: string;
  targetUuid: string;
  label?: string;
}

export interface SphrNodeItem {
  uuid: string;
  image?: string;
  position: { x: number; y: number; z: number };
  title?: string;
  lookAt?: { x: number; y: number; z: number };
  floorY?: number;
  links?: SphrNodeLink[];
}

export interface SphrSceneGraphItem {
  id: string;
  type: string;
  file: string;
  raycast?: boolean;
  visible?: boolean;
  position?: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  scale?: number;
}

export interface SphrTagItem {
  id: string;
  position: [number, number, number];
  title: string;
  text: string;
  discipline?: SpatialDisciplineKey | string;
  mediaUrl?: string;
  linkUrl?: string;
}

export interface SphrSharingConfig {
  isPublished?: boolean;
  passwordProtected?: boolean;
  passwordSalt?: string;
  passwordHash?: string;
}

/**
 * Unified Space Configuration Schema from SPHR (bootstrap.json)
 */
export interface SphrSpaceConfig {
  space: {
    id: string;
    title: string;
    type: 'splat' | 'spaces' | 'model' | 'hybrid';
    mesh?: string; // Optional dollhouse proxy mesh or floor collider (.glb)
    sharing?: SphrSharingConfig;
    space_data: {
      initialPosition?: { x: number; y: number; z: number };
      initialRotation?: { azimuth: number; polar: number };
      splats?: SphrSplatItem[];
      nodes?: SphrNodeItem[];
      sceneGraph?: SphrSceneGraphItem[];
      tags?: SphrTagItem[];
    };
  };
}

/**
 * Canonical SPHR Space Presets
 */
export const CANONICAL_SPHR_SPACES: Record<string, SphrSpaceConfig> = {
  'nordic-pavilion': {
    space: {
      id: 'nordic-pavilion',
      title: 'Nordic Architectural Pavilion',
      type: 'hybrid',
      mesh: '/models/nordic-pavilion.glb',
      space_data: {
        initialPosition: { x: 0, y: 1.6, z: 6.5 },
        initialRotation: { azimuth: 0, polar: Math.PI / 2.2 },
        splats: [
          {
            id: 'pavilion-splat-site',
            url: '/splats/pavilion-site.spz',
            fileType: 'spz',
            scale: 1.0,
            lod: true,
          },
        ],
        nodes: [
          {
            uuid: 'forecourt',
            image: '/images/viztr/hero-pavilion.jpg',
            title: 'Arrival Forecourt',
            position: { x: 0.4, y: 1.6, z: 9.6 },
            lookAt: { x: 0.4, y: 2.2, z: 0.2 },
            floorY: 0.0,
            links: [
              { id: 'link-forecourt-salon', targetUuid: 'salon-interior', label: 'Enter Cantilever Salon' },
            ],
          },
          {
            uuid: 'salon-interior',
            image: '/images/viztr/hero-pavilion.jpg',
            title: 'Cantilever Salon',
            position: { x: 0.0, y: 2.0, z: 2.5 },
            lookAt: { x: 0.0, y: 2.0, z: -4.0 },
            floorY: 0.0,
            links: [
              { id: 'link-salon-forecourt', targetUuid: 'forecourt', label: 'Return to Forecourt' },
            ],
          },
        ],
        sceneGraph: [
          {
            id: 'architecture-core',
            type: 'mesh',
            file: '/models/nordic-pavilion.glb',
            raycast: true,
            visible: true,
          },
        ],
        tags: [
          {
            id: 'tag-glazing',
            position: [2.2, 1.8, -1.5],
            title: 'Low-E Acoustic Glazing',
            text: 'Triple-pane solar-attenuated glass envelope with minimal structural mullions.',
            discipline: 'webxr',
          },
          {
            id: 'tag-timber',
            position: [-2.4, 2.1, 0.5],
            title: 'Cross-Laminated Timber Frame',
            text: 'Carbon-negative Scandinavian spruce glulam with micro-textured grain.',
            discipline: 'virtual-reality',
          },
          {
            id: 'tag-splat-site',
            position: [0.0, 0.4, -3.2],
            title: 'Photogrammetric Landscape',
            text: 'Sub-millimeter Gaussian Splat radiance field capture of local topography.',
            discipline: 'vizsplat',
          },
        ],
      },
    },
  },
  'glass-house-solarium': {
    space: {
      id: 'glass-house-solarium',
      title: 'Glass House Solarium',
      type: 'hybrid',
      mesh: '/models/nordic-pavilion.glb',
      space_data: {
        initialPosition: { x: 0.5, y: 1.7, z: 5.0 },
        initialRotation: { azimuth: 0.2, polar: Math.PI / 2.1 },
        splats: [
          {
            id: 'solarium-splat',
            url: 'https://huggingface.co/datasets/dylanebert/3dgs/resolve/main/kitchen/kitchen.splat',
            fileType: 'splat',
            scale: 1.0,
            lod: true,
          },
        ],
        nodes: [
          {
            uuid: 'solarium-main',
            image: '/images/viztr/xr-vr.jpg',
            title: 'Central Atrium',
            position: { x: 0.0, y: 1.6, z: 0.0 },
            lookAt: { x: 0.0, y: 1.6, z: -5.0 },
            floorY: 0.0,
          },
        ],
        tags: [
          {
            id: 'tag-skylight',
            position: [0.0, 3.5, 0.0],
            title: 'Automated Louver System',
            text: 'Integrated daylight tracking sensors optimizing solar heat gain.',
            discipline: 'webxr',
          },
        ],
      },
    },
  },
};

/**
 * Validates and normalizes raw JSON/object into a valid SphrSpaceConfig.
 */
export function parseSphrBootstrapJson(
  input: string | Record<string, unknown>
): { valid: boolean; config?: SphrSpaceConfig; error?: string } {
  try {
    const raw: any = typeof input === 'string' ? JSON.parse(input) : input;
    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: 'Input must be a valid JSON object.' };
    }

    const space = raw.space || raw;
    if (!space || typeof space !== 'object') {
      return { valid: false, error: 'Missing root "space" property in configuration.' };
    }

    const id = String(space.id || 'custom-space').trim();
    const title = String(space.title || 'Untitled Spatial World').trim();
    const type: 'splat' | 'spaces' | 'model' | 'hybrid' = ['splat', 'spaces', 'model', 'hybrid'].includes(
      space.type
    )
      ? space.type
      : 'hybrid';

    const spaceData = space.space_data || {};
    const splats: SphrSplatItem[] = Array.isArray(spaceData.splats)
      ? spaceData.splats
          .filter((s: any) => s && (s.url || s.file))
          .map((s: any, idx: number) => ({
            id: String(s.id || `splat-${idx}`),
            url: String(s.url || s.file),
            fileType: String(s.fileType || s.format || 'spz').toLowerCase(),
            scale: typeof s.scale === 'number' ? s.scale : 1.0,
            lod: s.lod !== false,
          }))
      : [];

    const nodes: SphrNodeItem[] = Array.isArray(spaceData.nodes)
      ? spaceData.nodes
          .filter((n: any) => n && typeof n === 'object')
          .map((n: any, idx: number) => {
            const pos = n.position || {};
            const look = n.lookAt || {};
            const links: SphrNodeLink[] = Array.isArray(n.links)
              ? n.links
                  .filter((l: any) => l && typeof l.targetUuid === 'string' && l.targetUuid.trim())
                  .map((l: any, lIdx: number) => ({
                    id: String(l.id || `link-${idx}-${lIdx}`),
                    targetUuid: String(l.targetUuid).trim(),
                    label: typeof l.label === 'string' && l.label.trim() ? l.label.trim() : undefined,
                  }))
              : [];
            return {
              uuid: String(n.uuid || n.id || `node-${idx}`),
              image: n.image || n.panorama || n.url || undefined,
              title: n.title || n.label || `Node ${idx + 1}`,
              position: {
                x: typeof pos.x === 'number' ? pos.x : 0,
                y: typeof pos.y === 'number' ? pos.y : 1.6,
                z: typeof pos.z === 'number' ? pos.z : 0,
              },
              lookAt: {
                x: typeof look.x === 'number' ? look.x : 0,
                y: typeof look.y === 'number' ? look.y : 1.6,
                z: typeof look.z === 'number' ? look.z : -1,
              },
              floorY: typeof n.floorY === 'number' ? n.floorY : 0.0,
              ...(links.length > 0 ? { links } : {}),
            };
          })
      : [];

    const sceneGraph: SphrSceneGraphItem[] = Array.isArray(spaceData.sceneGraph)
      ? spaceData.sceneGraph
          .filter((sg: any) => sg && (sg.file || sg.url))
          .map((sg: any, idx: number) => ({
            id: String(sg.id || `mesh-${idx}`),
            type: String(sg.type || 'mesh'),
            file: String(sg.file || sg.url),
            raycast: sg.raycast !== false,
            visible: sg.visible !== false,
            position: sg.position,
            rotation: sg.rotation,
            scale: typeof sg.scale === 'number' ? sg.scale : 1.0,
          }))
      : [];

    const tags: SphrTagItem[] = Array.isArray(spaceData.tags)
      ? spaceData.tags
          .filter((t: any) => t && Array.isArray(t.position) && t.position.length >= 3)
          .map((t: any, idx: number) => ({
            id: String(t.id || `tag-${idx}`),
            position: [Number(t.position[0]), Number(t.position[1]), Number(t.position[2])],
            title: String(t.title || 'Spatial Feature'),
            text: String(t.text || ''),
            discipline: t.discipline,
            mediaUrl: typeof t.mediaUrl === 'string' && t.mediaUrl.trim() ? t.mediaUrl.trim() : undefined,
            linkUrl: typeof t.linkUrl === 'string' && t.linkUrl.trim() ? t.linkUrl.trim() : undefined,
          }))
      : [];

    const rawSharing = space.sharing && typeof space.sharing === 'object' ? space.sharing : undefined;
    const sharing: SphrSharingConfig | undefined = rawSharing
      ? {
          isPublished: rawSharing.isPublished !== false,
          passwordProtected: Boolean(rawSharing.passwordProtected),
          passwordSalt: typeof rawSharing.passwordSalt === 'string' ? rawSharing.passwordSalt : undefined,
          passwordHash: typeof rawSharing.passwordHash === 'string' ? rawSharing.passwordHash : undefined,
        }
      : undefined;

    const config: SphrSpaceConfig = {
      space: {
        id,
        title,
        type,
        mesh: space.mesh || (sceneGraph[0]?.file ? sceneGraph[0].file : undefined),
        ...(sharing ? { sharing } : {}),
        space_data: {
          initialPosition: spaceData.initialPosition || { x: 0, y: 1.6, z: 6.5 },
          initialRotation: spaceData.initialRotation || { azimuth: 0, polar: Math.PI / 2.2 },
          splats: splats.length > 0 ? splats : undefined,
          nodes: nodes.length > 0 ? nodes : undefined,
          sceneGraph: sceneGraph.length > 0 ? sceneGraph : undefined,
          tags: tags.length > 0 ? tags : undefined,
        },
      },
    };

    return { valid: true, config };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Failed to parse SPHR bootstrap JSON.' };
  }
}

/**
 * SensAI World Model Adapter: Extracts layer-specific metadata for any of the 5 XR disciplines.
 */
export function extractSphrDisciplineLayers(config: SphrSpaceConfig) {
  const data = config.space.space_data;
  const meshFile = config.space.mesh || data.sceneGraph?.[0]?.file;
  const primarySplat = data.splats?.[0];
  const nodes = data.nodes || [];
  const tags = data.tags || [];

  return {
    // 1. VizSplat layer
    vizsplat: {
      hasLayer: !!primarySplat,
      splats: data.splats || [],
      primarySplatUrl: primarySplat?.url || null,
      primaryFormat: primarySplat?.fileType || null,
      scale: primarySplat?.scale ?? 1.0,
      lod: primarySplat?.lod ?? true,
    },
    // 2. WebXR 3D spatial geometry layer
    webxr: {
      hasLayer: !!meshFile || (data.sceneGraph && data.sceneGraph.length > 0),
      meshUrl: meshFile || null,
      sceneGraph: data.sceneGraph || [],
      initialPosition: data.initialPosition || { x: 0, y: 1.6, z: 6.5 },
      initialRotation: data.initialRotation || { azimuth: 0, polar: Math.PI / 2.2 },
    },
    // 3. WebAR tabletop & QuickLook layer
    webar: {
      hasLayer: !!meshFile,
      modelUrl: meshFile || null,
      defaultScale: 'tabletop' as const,
      initialPosition: data.initialPosition || { x: 0, y: 0.5, z: 2.0 },
    },
    // 4. Virtual Reality immersive 1:1 layer
    virtualReality: {
      hasLayer: !!meshFile || nodes.length > 0,
      colliderMesh: meshFile || null,
      teleportNodes: nodes,
      tags: tags.filter((t) => !t.discipline || t.discipline === 'virtual-reality'),
    },
    // 5. Virtual Tour 360° panoramic layer
    virtualTour: {
      hasLayer: nodes.length > 0,
      nodes,
      entryNodeUuid: nodes[0]?.uuid || null,
      entryPanoramaUrl: nodes[0]?.image || null,
      tags: tags.filter((t) => !t.discipline || t.discipline === 'virtual-tour'),
    },
    // Shared annotations
    tags,
  };
}

/**
 * Maps an SPHR Space to the most suitable primary VizTR XR discipline.
 */
export function resolvePrimaryDisciplineFromSphr(config: SphrSpaceConfig): SpatialDisciplineKey {
  const type = config.space.type;
  const data = config.space.space_data;

  if (type === 'splat' || (data.splats && data.splats.length > 0 && !data.sceneGraph && !config.space.mesh)) {
    return 'vizsplat';
  }
  if (type === 'spaces' || (data.nodes && data.nodes.length > 0 && !data.sceneGraph && !config.space.mesh)) {
    return 'virtual-tour';
  }
  if (type === 'model' || (!data.splats && (config.space.mesh || (data.sceneGraph && data.sceneGraph.length > 0)))) {
    return 'webxr';
  }
  // Hybrid default favors WebXR with multi-discipline overlay
  return 'webxr';
}

/**
 * Builds an SPHR bootstrap JSON configuration from current active parameters.
 */
export function buildSphrBootstrapConfig(params: {
  id?: string;
  title?: string;
  type?: 'splat' | 'spaces' | 'model' | 'hybrid';
  meshUrl?: string;
  splatUrl?: string;
  splatFormat?: string;
  panoramaUrl?: string;
  panoramaTitle?: string;
  initialPos?: [number, number, number];
  tags?: Array<{ id: string; pos: [number, number, number]; title: string; text: string; mediaUrl?: string }>;
}): SphrSpaceConfig {
  const splats: SphrSplatItem[] = params.splatUrl
    ? [
        {
          id: `${params.id || 'space'}-splat`,
          url: params.splatUrl,
          fileType: params.splatFormat || 'spz',
          scale: 1.0,
          lod: true,
        },
      ]
    : [];

  const nodes: SphrNodeItem[] = params.panoramaUrl
    ? [
        {
          uuid: `${params.id || 'space'}-pano-0`,
          image: params.panoramaUrl,
          title: params.panoramaTitle || 'Main Viewpoint',
          position: {
            x: params.initialPos ? params.initialPos[0] : 0,
            y: params.initialPos ? params.initialPos[1] : 1.6,
            z: params.initialPos ? params.initialPos[2] : 0,
          },
        },
      ]
    : [];

  const sceneGraph: SphrSceneGraphItem[] = params.meshUrl
    ? [
        {
          id: `${params.id || 'space'}-architecture`,
          type: 'mesh',
          file: params.meshUrl,
          raycast: true,
          visible: true,
        },
      ]
    : [];

  const tags: SphrTagItem[] = (params.tags || []).map((t) => ({
    id: t.id,
    position: t.pos,
    title: t.title,
    text: t.text,
    ...(t.mediaUrl ? { mediaUrl: t.mediaUrl } : {}),
  }));

  return {
    space: {
      id: params.id || 'viztr-spatial-space',
      title: params.title || 'VizTR Architecture World',
      type: params.type || (splats.length && sceneGraph.length ? 'hybrid' : splats.length ? 'splat' : 'model'),
      mesh: params.meshUrl,
      space_data: {
        initialPosition: params.initialPos
          ? { x: params.initialPos[0], y: params.initialPos[1], z: params.initialPos[2] }
          : { x: 0, y: 1.6, z: 6.5 },
        initialRotation: { azimuth: 0, polar: Math.PI / 2.2 },
        splats: splats.length > 0 ? splats : undefined,
        nodes: nodes.length > 0 ? nodes : undefined,
        sceneGraph: sceneGraph.length > 0 ? sceneGraph : undefined,
        tags: tags.length > 0 ? tags : undefined,
      },
    },
  };
}
