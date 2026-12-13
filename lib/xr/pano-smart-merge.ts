import type { Pano2VrParsedNode } from '@/lib/spatial/types';
import type { SpatialModelEntry, TourHotspot, TourScene } from '@/lib/tourClientStore';

export interface SmartMergeInput {
  existingScenes: TourScene[];
  panoNodes: Pano2VrParsedNode[];
  disabledNodeIds?: string[];
  baseUrl?: string;
  sourceKind: 'cloud_release' | 'local_directory';
  linkedSpatialAssets?: Record<string, string>;
  spatialModels?: SpatialModelEntry[];
}

function resolveNodeThumbnailRel(node: Pano2VrParsedNode): string {
  if (node.thumbnailUrl) return node.thumbnailUrl;
  const tpl = node.tileUrlTemplate || `tiles/${node.nodeId}/cf_%c/l_%l/c_%x/tile_%y.jpg`;
  return tpl
    .replace(/%c/g, '0')
    .replace(/%l/g, '0')
    .replace(/%x/g, '0')
    .replace(/%y/g, '0');
}

function resolvePublicAssetUrl(baseUrl: string | undefined, relPath: string): string {
  if (!baseUrl) return '';
  return `${baseUrl.replace(/\/+$/, '')}/${relPath.replace(/^\/+/, '')}`;
}

function matchSpatialModelForHotspot(
  h: Pano2VrParsedNode['hotspots'][number],
  spatialModels: SpatialModelEntry[]
): SpatialModelEntry | undefined {
  if (!spatialModels.length) return undefined;
  const hay = `${h.targetNodeId || ''} ${h.title || ''} ${h.skinId || ''}`.toLowerCase();
  return spatialModels.find((m) => {
    const fn = m.fileName.toLowerCase();
    const stem = fn.replace(/\.[^.]+$/, '');
    return hay.includes(fn) || (stem.length > 2 && hay.includes(stem));
  });
}

function buildSyncedHotspotsForNode(
  node: Pano2VrParsedNode,
  nodeIdToSceneId: Map<string, string>,
  spatialModels: SpatialModelEntry[] = []
): TourHotspot[] {
  return node.hotspots.map((h) => {
    const cleanTarget = h.targetNodeId.replace(/^\{|\}$/g, '').trim();
    const matchedModel = matchSpatialModelForHotspot(h, spatialModels);
    if (matchedModel) {
      const svc =
        matchedModel.format === 'glb' || matchedModel.format === 'gltf' ? 'webxr' : 'vizsplat';
      return {
        id: `pano-${node.nodeId}-${h.id}`,
        type: 'navigation',
        yaw: (-h.yaw * Math.PI) / 180,
        pitch: (h.pitch * Math.PI) / 180,
        title: h.title || matchedModel.name,
        label: h.title || matchedModel.name,
        description: h.description,
        targetType: 'model',
        spatialServiceTarget: svc,
        targetService: svc,
        targetAssetUrl: matchedModel.url,
        modelUrl: matchedModel.url,
        modelFormat: matchedModel.format,
      };
    }

    return {
      id: `pano-${node.nodeId}-${h.id}`,
      type: h.isInfoPin ? 'info' : 'navigation',
      // Pano2VR pan is CCW in degrees; ThreePanoramaEngine yaw is CW in radians from -Z (cf_0)
      yaw: (-h.yaw * Math.PI) / 180,
      pitch: (h.pitch * Math.PI) / 180,
      title: h.title || (h.isInfoPin ? 'Info Pin' : 'Navigate'),
      label: h.title || undefined,
      description: h.description,
      targetType: h.isInfoPin ? 'info' : 'room',
      targetSceneId: h.isInfoPin
        ? undefined
        : nodeIdToSceneId.get(cleanTarget) || (cleanTarget ? `pano-${cleanTarget}` : undefined),
    };
  });
}

function mergeHotspotsIdempotently(
  existingHotspots: TourHotspot[],
  syncedHotspots: TourHotspot[],
  nodeId: string
): TourHotspot[] {
  const prefix = `pano-${nodeId}-`;
  const syncedById = new Map(syncedHotspots.map((h) => [h.id, h]));

  // Preserve non-Pano2VR (author-created) hotspots and update synced ones in place
  const updatedExisting = existingHotspots
    .filter((h) => !h.id.startsWith(prefix) || syncedById.has(h.id))
    .map((h) => {
      const next = syncedById.get(h.id);
      if (!next) return h;
      syncedById.delete(h.id);
      return { ...h, ...next };
    });

  return [...updatedExisting, ...Array.from(syncedById.values())];
}

/**
 * Non-destructive bi-directional merge between Pano2VR `pano.xml` nodes
 * and Tour Builder `TourScene[]`. Preserves author-created hotspots, Mattertags,
 * custom room names, and camera overrides while updating thumbnails, tile sources,
 * and deduplicated Pano2VR navigation hotspots.
 */
export function smartMergePanoNodesIntoScenes(input: SmartMergeInput): TourScene[] {
  const disabledSet = new Set(input.disabledNodeIds || []);
  const activeNodes = input.panoNodes.filter((n) => !disabledSet.has(n.nodeId));
  if (activeNodes.length === 0) return input.existingScenes;

  const nodeById = new Map<string, Pano2VrParsedNode>();
  for (const n of activeNodes) nodeById.set(n.nodeId, n);

  const usedNodeIds = new Set<string>();
  const matchedNodeBySceneId = new Map<string, Pano2VrParsedNode>();
  const nodeIdToSceneId = new Map<string, string>();

  const mergedExisting = input.existingScenes.map((scene) => {
    const matchedNode =
      (scene.panoNodeId && nodeById.get(scene.panoNodeId)) ||
      activeNodes.find(
        (n) =>
          !usedNodeIds.has(n.nodeId) &&
          n.title.trim().toLowerCase() === scene.name.trim().toLowerCase()
      );

    if (!matchedNode) return scene;
    usedNodeIds.add(matchedNode.nodeId);
    matchedNodeBySceneId.set(scene.id, matchedNode);
    nodeIdToSceneId.set(matchedNode.nodeId, scene.id);

    const thumbRel = resolveNodeThumbnailRel(matchedNode);
    const cloudThumb =
      input.sourceKind === 'cloud_release'
        ? resolvePublicAssetUrl(input.baseUrl, thumbRel)
        : '';

    return {
      ...scene,
      panoNodeId: matchedNode.nodeId,
      sourceKind: input.sourceKind,
      imageUrl: cloudThumb || scene.imageUrl,
      url: cloudThumb || scene.url || scene.imageUrl,
      thumbnailUrl: cloudThumb || scene.thumbnailUrl || thumbRel,
      tileSource: {
        mode: 'cube_tiles' as const,
        baseUrl: input.baseUrl,
        tileUrlTemplate: matchedNode.tileUrlTemplate,
        previewUrl: matchedNode.previewUrl,
        levelSize: matchedNode.levelSize,
        tileSize: matchedNode.tileSize,
        maxLevel: matchedNode.maxLevel,
      },
      linkedSpatialAssets: input.linkedSpatialAssets || scene.linkedSpatialAssets,
    };
  });

  // Register IDs for new nodes before building hotspot targetSceneId links
  const newNodes = activeNodes.filter((n) => !usedNodeIds.has(n.nodeId));
  const newScenesDraft: TourScene[] = newNodes.map((n) => {
    const id = `pano-${n.nodeId}`;
    nodeIdToSceneId.set(n.nodeId, id);
    const thumbRel = resolveNodeThumbnailRel(n);
    const cloudThumb =
      input.sourceKind === 'cloud_release'
        ? resolvePublicAssetUrl(input.baseUrl, thumbRel)
        : '';

    return {
      id,
      name: n.title || n.nodeId,
      title: n.title || n.nodeId,
      panoNodeId: n.nodeId,
      sourceKind: input.sourceKind,
      imageUrl: cloudThumb || '/images/viztr/hero-pavilion.jpg',
      url: cloudThumb || '/images/viztr/hero-pavilion.jpg',
      thumbnailUrl: cloudThumb || thumbRel,
      initialView: {
        yaw: (-n.yaw * Math.PI) / 180,
        pitch: (n.pitch * Math.PI) / 180,
        fov: ((n.fov || 75) * Math.PI) / 180,
      },
      initialYaw: -n.yaw,
      initialPitch: n.pitch,
      initialFov: n.fov || 75,
      northOffset: n.northOffset || 0,
      tileSource: {
        mode: 'cube_tiles',
        baseUrl: input.baseUrl,
        tileUrlTemplate: n.tileUrlTemplate,
        previewUrl: n.previewUrl,
        levelSize: n.levelSize,
        tileSize: n.tileSize,
        maxLevel: n.maxLevel,
      },
      linkedSpatialAssets: input.linkedSpatialAssets,
      hotspots: [],
    };
  });

  const finalizedExisting = mergedExisting.map((scene) => {
    const node = matchedNodeBySceneId.get(scene.id);
    if (!node) return scene;
    const synced = buildSyncedHotspotsForNode(node, nodeIdToSceneId, input.spatialModels || []);
    return {
      ...scene,
      hotspots: mergeHotspotsIdempotently(scene.hotspots || [], synced, node.nodeId),
    };
  });

  const finalizedNewScenes = newScenesDraft.map((scene) => {
    const node = nodeById.get(scene.panoNodeId || '');
    if (!node) return scene;
    return {
      ...scene,
      hotspots: buildSyncedHotspotsForNode(node, nodeIdToSceneId, input.spatialModels || []),
    };
  });

  return [...finalizedExisting, ...finalizedNewScenes];
}
