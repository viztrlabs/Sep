import type { TourHotspot, TourScene } from '@/lib/tourClientStore';

export interface AutoLinkOptions {
  maxNeighbors?: number;
  maxDistance?: number;
  pitchRad?: number;
}

const DEFAULT_FLOOR_PITCH_RAD = (-25 * Math.PI) / 180;

export function sanitizeRoomDisplayName(rawName: string | undefined, fallbackId = ''): string {
  const base = (rawName || fallbackId || 'Room').trim();
  const typoFixed = base.replace(/\bdinning\b/gi, (m) =>
    m[0] === 'D' ? 'Dining' : 'dining'
  );
  const nodeMatch = typoFixed.match(/^node(\d+)$/i);
  if (nodeMatch) {
    return `Room ${nodeMatch[1].padStart(2, '0')}`;
  }
  return typoFixed;
}

export function isCuratedHighlightRoom(scene: TourScene): boolean {
  if (typeof scene.includeInHighlightReel === 'boolean') {
    return scene.includeInHighlightReel;
  }
  const name = (scene.name || scene.title || '').trim();
  if (!name || /^node\d+$/i.test(name) || /^room\s+\d+$/i.test(name)) {
    return false;
  }
  return true;
}

function getScenePlanarCoords(scene: TourScene): { x: number; z: number } | null {
  if (!scene.position) return null;
  const x = Number(scene.position.x);
  const z = Number(scene.position.z ?? scene.position.y);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  return { x, z };
}

function hasDistinctSpatialPositions(scenes: TourScene[]): boolean {
  const coords = scenes
    .map(getScenePlanarCoords)
    .filter((c): c is { x: number; z: number } => Boolean(c));
  if (coords.length < 2) return false;
  const first = coords[0];
  return coords.some((c) => Math.hypot(c.x - first.x, c.z - first.z) > 0.05);
}

/**
 * Automatically links TourScene[] with Floor Ring navigation hotspots.
 * - Spatial Bearing Mode when Floorplan/Dollhouse (x, z) coordinates exist.
 * - Sequential Chain Fallback (Room[i] <-> Room[i+1]) otherwise.
 * Preserves all manually placed and Pano2VR-synced hotspots.
 */
export function autoLinkRooms(
  scenes: TourScene[],
  options: AutoLinkOptions = {}
): { scenes: TourScene[]; mode: 'spatial_bearing' | 'sequential_chain'; linksCreated: number } {
  if (scenes.length < 2) {
    return { scenes, mode: 'sequential_chain', linksCreated: 0 };
  }

  const maxNeighbors = Math.max(1, Math.min(4, options.maxNeighbors ?? 2));
  const maxDistance = options.maxDistance ?? 25;
  const pitch = options.pitchRad ?? DEFAULT_FLOOR_PITCH_RAD;

  const useSpatial = hasDistinctSpatialPositions(scenes);
  let linksCreated = 0;

  const nextScenes = scenes.map((scene, idx) => {
    const manualHotspots = (scene.hotspots || []).filter(
      (h) => !h.id.startsWith('auto-link-')
    );
    const autoHotspots: TourHotspot[] = [];

    if (useSpatial) {
      const origin = getScenePlanarCoords(scene);
      if (origin) {
        const candidates = scenes
          .map((other) => {
            if (other.id === scene.id) return null;
            const pos = getScenePlanarCoords(other);
            if (!pos) return null;
            const dx = pos.x - origin.x;
            const dz = pos.z - origin.z;
            const dist = Math.hypot(dx, dz);
            if (dist <= 0.01 || dist > maxDistance) return null;
            const sameFloorPenalty =
              scene.floor && other.floor && scene.floor !== other.floor ? 1000 : 0;
            return { other, dx, dz, dist, score: dist + sameFloorPenalty };
          })
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
          .sort((a, b) => a.score - b.score)
          .slice(0, maxNeighbors);

        for (const c of candidates) {
          const yaw = Math.atan2(c.dx, -c.dz);
          autoHotspots.push({
            id: `auto-link-${scene.id}-${c.other.id}`,
            type: 'navigation',
            yaw,
            pitch,
            targetSceneId: c.other.id,
            title: sanitizeRoomDisplayName(c.other.name, c.other.id),
            label: sanitizeRoomDisplayName(c.other.name, c.other.id),
          });
          linksCreated += 1;
        }
      }
    } else {
      if (idx + 1 < scenes.length) {
        const nextRoom = scenes[idx + 1];
        autoHotspots.push({
          id: `auto-link-${scene.id}-${nextRoom.id}`,
          type: 'navigation',
          yaw: 0,
          pitch,
          targetSceneId: nextRoom.id,
          title: sanitizeRoomDisplayName(nextRoom.name, nextRoom.id),
          label: sanitizeRoomDisplayName(nextRoom.name, nextRoom.id),
        });
        linksCreated += 1;
      }
      if (idx - 1 >= 0) {
        const prevRoom = scenes[idx - 1];
        autoHotspots.push({
          id: `auto-link-${scene.id}-${prevRoom.id}`,
          type: 'navigation',
          yaw: Math.PI,
          pitch,
          targetSceneId: prevRoom.id,
          title: sanitizeRoomDisplayName(prevRoom.name, prevRoom.id),
          label: sanitizeRoomDisplayName(prevRoom.name, prevRoom.id),
        });
        linksCreated += 1;
      }
    }

    return {
      ...scene,
      hotspots: [...manualHotspots, ...autoHotspots],
    };
  });

  return {
    scenes: nextScenes,
    mode: useSpatial ? 'spatial_bearing' : 'sequential_chain',
    linksCreated,
  };
}

/**
 * Ensures a reciprocal return Floor Ring exists in targetRoomId -> sourceRoomId.
 */
export function buildReciprocalHotspot(
  sourceRoom: TourScene,
  forwardYawRad: number
): TourHotspot {
  const returnYaw = ((forwardYawRad + Math.PI) % (Math.PI * 2));
  const label = `Back to ${sanitizeRoomDisplayName(sourceRoom.name, sourceRoom.id)}`;
  return {
    id: `recip-${sourceRoom.id}`,
    type: 'navigation',
    yaw: returnYaw,
    pitch: DEFAULT_FLOOR_PITCH_RAD,
    targetSceneId: sourceRoom.id,
    title: label,
    label,
  };
}
