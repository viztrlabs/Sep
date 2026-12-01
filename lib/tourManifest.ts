export interface ManifestHotspot {
  id: string;
  kind: 'nav' | 'info' | 'link' | 'media' | 'other';
  type?: string;
  yaw: number;
  pitch: number;
  title: string;
  description?: string;
  targetRoomId?: string;
  targetSceneId?: string;
  targetYaw?: number;
  targetPitch?: number;
  externalUrl?: string;
  mediaUrl?: string;
  icon?: string;
  color?: string;
  [key: string]: any;
}

export interface ManifestLink {
  from: string;
  to: string;
  label?: string;
}

export interface ManifestScene {
  id: string;
  name: string;
  title: string;
  panoramaUrl: string;
  thumbnailUrl: string;
  url: string;
  type?: string;
  initialYaw: number;
  initialPitch: number;
  initialFov: number;
  featured?: boolean;
  hotspots: ManifestHotspot[];
  [key: string]: any;
}

export interface TourManifest {
  scenes: ManifestScene[];
  links: ManifestLink[];
  featuredId: string | null;
}

function normalizeHotspotKind(raw: any): ManifestHotspot['kind'] {
  if (
    raw?.kind === 'nav' ||
    raw?.kind === 'info' ||
    raw?.kind === 'link' ||
    raw?.kind === 'media' ||
    raw?.kind === 'other'
  ) {
    return raw.kind;
  }
  const t = String(raw?.type || '').toLowerCase();
  if (t === 'navigation' || t === 'nav' || t === 'scene' || t === 'room_link' || t === 'teleport') {
    return 'nav';
  }
  if (t === 'link' || t === 'url' || t === 'external') {
    return 'link';
  }
  if (t === 'image' || t === 'video' || t === 'audio' || t === 'media' || t === 'gallery') {
    return 'media';
  }
  if (t === 'info' || t === 'metadata' || t === 'text' || t === 'callout') {
    return 'info';
  }
  return 'other';
}

export function buildTourManifest(rooms?: any[] | null): TourManifest {
  const list = Array.isArray(rooms) ? rooms.filter(Boolean) : [];
  const validIds = new Set<string>(list.map((r) => String(r.id || '')).filter(Boolean));

  const scenes: ManifestScene[] = list.map((room, idx) => {
    const id = String(room.id || `scene-${idx + 1}`);
    const name = String(room.name || room.title || `Room ${idx + 1}`);
    const panoramaUrl = String(
      room.panoramaUrl || room.url || room.panorama || room.image || ''
    );
    const thumbnailUrl = String(room.thumbnailUrl || room.thumbnail || panoramaUrl);

    const rawHotspots = Array.isArray(room.hotspots) ? room.hotspots : [];
    const hotspots: ManifestHotspot[] = rawHotspots.filter(Boolean).map((h: any, hIdx: number) => {
      const targetRoomId = h.targetRoomId || h.targetSceneId || undefined;
      return {
        ...h,
        id: String(h.id || `${id}-hs-${hIdx + 1}`),
        kind: normalizeHotspotKind(h),
        yaw: Number.isFinite(Number(h.yaw)) ? Number(h.yaw) : 0,
        pitch: Number.isFinite(Number(h.pitch)) ? Number(h.pitch) : 0,
        title: String(h.title || h.label || 'Hotspot'),
        description: h.description != null ? String(h.description) : undefined,
        targetRoomId,
        targetSceneId: targetRoomId,
      };
    });

    return {
      ...room,
      id,
      name,
      title: String(room.title || name),
      url: panoramaUrl,
      panoramaUrl,
      thumbnailUrl,
      initialYaw: Number.isFinite(Number(room.initialYaw))
        ? Number(room.initialYaw)
        : Number(room.initialViewParameters?.yaw ?? 0),
      initialPitch: Number.isFinite(Number(room.initialPitch))
        ? Number(room.initialPitch)
        : Number(room.initialViewParameters?.pitch ?? 0),
      initialFov: Number.isFinite(Number(room.initialFov))
        ? Number(room.initialFov)
        : Number(room.initialViewParameters?.fov ?? 75),
      featured: Boolean(room.featured || room.isFeatured),
      hotspots,
    };
  });

  const seenLinks = new Set<string>();
  const links: ManifestLink[] = [];
  for (const sc of scenes) {
    for (const hs of sc.hotspots) {
      const target = hs.targetRoomId || hs.targetSceneId;
      if (target && target !== sc.id && validIds.has(target)) {
        const key = `${sc.id}->${target}`;
        if (!seenLinks.has(key)) {
          seenLinks.add(key);
          links.push({ from: sc.id, to: target, label: hs.title });
        }
      }
    }
  }

  const featuredId = scenes.find((s) => s.featured)?.id ?? scenes[0]?.id ?? null;

  return { scenes, links, featuredId };
}

export function manifestSceneToTourScene(room: any, manifest?: TourManifest): any {
  if (!room) return null;
  const matched = manifest?.scenes?.find((s) => s.id === room.id);
  const base = matched ?? buildTourManifest([room]).scenes[0];
  if (!base) return null;

  return {
    ...room,
    ...base,
    type: room.type || '360',
    url: base.panoramaUrl,
    panoramaUrl: base.panoramaUrl,
    thumbnailUrl: base.thumbnailUrl,
    initialViewParameters: {
      yaw: base.initialYaw,
      pitch: base.initialPitch,
      fov: base.initialFov,
    },
    hotspots: base.hotspots,
  };
}

export function layoutGalaxyNodes(
  scenes?: ManifestScene[] | null,
  width = 640,
  height = 480
): Array<ManifestScene & { x: number; y: number }> {
  const list = Array.isArray(scenes) ? scenes : [];
  if (list.length === 0) return [];

  const cx = width / 2;
  const cy = height / 2;
  if (list.length === 1) {
    return [{ ...list[0], x: cx, y: cy }];
  }

  const radius = Math.max(60, Math.min(width, height) * 0.34);
  return list.map((scene, idx) => {
    const angle = (idx / list.length) * Math.PI * 2 - Math.PI / 2;
    return {
      ...scene,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  });
}

export function layoutGalaxyEdges(
  nodes?: Array<{ id: string }> | null,
  links?: ManifestLink[] | null
): ManifestLink[] {
  const nodeIds = new Set((Array.isArray(nodes) ? nodes : []).map((n) => n.id));
  const linkList = Array.isArray(links) ? links : [];
  return linkList.filter((lnk) => lnk && nodeIds.has(lnk.from) && nodeIds.has(lnk.to));
}
