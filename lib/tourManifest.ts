import type { TourScene, TourHotspot } from './tourClientStore';

export interface ManifestHotspot {
  id: string;
  type: string;
  yaw: number;
  pitch: number;
  title?: string;
  label?: string;
  description?: string;
  targetSceneId?: string;
  mediaUrl?: string;
  linkUrl?: string;
  icon?: string;
  color?: string;
  [key: string]: any;
}

export interface ManifestScene {
  id: string;
  name: string;
  imageUrl: string;
  thumbnailUrl?: string;
  initialView?: { yaw: number; pitch: number; fov: number };
  hotspots: ManifestHotspot[];
  floor?: string;
  [key: string]: any;
}

export interface ManifestLink {
  from: string;
  to: string;
  hotspotId?: string;
}

export interface TourManifest {
  id: string;
  title: string;
  scenes: ManifestScene[];
  links: ManifestLink[];
  startSceneId: string | null;
}

export function buildTourManifest(
  scenes: TourScene[] = [],
  meta?: { id?: string; title?: string; startSceneId?: string }
): TourManifest {
  const manifestScenes: ManifestScene[] = scenes.map((scene) => ({
    id: scene.id,
    name: scene.name || scene.title || scene.id,
    imageUrl: scene.imageUrl,
    thumbnailUrl: scene.thumbnailUrl || scene.imageUrl,
    initialView: scene.initialView || {
      yaw: scene.initialYaw ?? 0,
      pitch: scene.initialPitch ?? 0,
      fov: scene.initialFov ?? Math.PI / 2,
    },
    floor: scene.floor,
    hotspots: (scene.hotspots || []).map((h: TourHotspot) => ({
      ...h,
      targetSceneId: h.targetSceneId || h.targetRoomId,
    })),
  }));

  const links: ManifestLink[] = [];
  for (const s of manifestScenes) {
    for (const h of s.hotspots) {
      if (h.targetSceneId) {
        links.push({ from: s.id, to: h.targetSceneId, hotspotId: h.id });
      }
    }
  }

  return {
    id: meta?.id || 'tour-manifest',
    title: meta?.title || 'Virtual Tour',
    scenes: manifestScenes,
    links,
    startSceneId: meta?.startSceneId || manifestScenes[0]?.id || null,
  };
}

export function manifestSceneToTourScene(scene: ManifestScene): TourScene {
  return {
    id: scene.id,
    name: scene.name,
    imageUrl: scene.imageUrl,
    thumbnailUrl: scene.thumbnailUrl,
    floor: scene.floor,
    initialView: scene.initialView || { yaw: 0, pitch: 0, fov: Math.PI / 2 },
    hotspots: (scene.hotspots || []).map((h) => ({ ...h })),
  };
}

export interface GalaxyNode {
  id: string;
  name: string;
  x: number;
  y: number;
  thumbnailUrl?: string;
}

export function layoutGalaxyNodes(
  scenes: ManifestScene[],
  width: number,
  height: number
): GalaxyNode[] {
  if (!scenes.length) return [];
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.max(40, Math.min(width, height) * 0.34);

  if (scenes.length === 1) {
    return [{ id: scenes[0].id, name: scenes[0].name, x: cx, y: cy, thumbnailUrl: scenes[0].thumbnailUrl }];
  }

  return scenes.map((scene, idx) => {
    const angle = (idx / scenes.length) * Math.PI * 2 - Math.PI / 2;
    return {
      id: scene.id,
      name: scene.name,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      thumbnailUrl: scene.thumbnailUrl,
    };
  });
}

export function layoutGalaxyEdges(
  nodes: GalaxyNode[],
  links: ManifestLink[]
): ManifestLink[] {
  const ids = new Set(nodes.map((n) => n.id));
  const seen = new Set<string>();
  const out: ManifestLink[] = [];
  for (const link of links) {
    if (!ids.has(link.from) || !ids.has(link.to) || link.from === link.to) continue;
    const key = [link.from, link.to].sort().join('::');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(link);
  }
  return out;
}
