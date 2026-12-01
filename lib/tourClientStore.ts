'use client';

import { create } from 'zustand';

export type HotspotType =
  | 'scene'
  | 'navigation'
  | 'info'
  | 'image'
  | 'video'
  | 'audio'
  | 'link'
  | 'room_link'
  | 'metadata'
  | 'polygon'
  | 'custom'
  | string;

export interface TourHotspot {
  id: string;
  type: HotspotType;
  yaw: number;
  pitch: number;
  xPercent?: number;
  yPercent?: number;
  title?: string;
  description?: string;
  targetSceneId?: string;
  targetRoomId?: string;
  targetYaw?: number;
  targetPitch?: number;
  icon?: string;
  color?: string;
  mediaUrl?: string;
  externalUrl?: string;
  [key: string]: any;
}

export interface TourScene {
  id: string;
  name: string;
  title?: string;
  subtitle?: string;
  url: string;
  panoramaUrl?: string;
  tileUrl?: string;
  thumbnailUrl?: string;
  type?: '360' | 'equirectangular' | 'cubemap' | 'splat' | '3d' | string;
  initialYaw?: number;
  initialPitch?: number;
  initialFov?: number;
  autorotateEnabled?: boolean;
  autorotateSpeed?: number;
  floor?: string;
  hotspots: TourHotspot[];
  [key: string]: any;
}

export interface TourSettings {
  name: string;
  description: string;
  defaultFov: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  [key: string]: any;
}

export interface TourStoreState {
  tourId: string | null;
  title: string;
  scenes: TourScene[];
  activeSceneId: string | null;
  selectedHotspotId: string | null;
  isDirty: boolean;
  tourSettings: TourSettings;
  setTour: (tour: Partial<TourStoreState>) => void;
  setScenes: (scenes: TourScene[]) => void;
  setActiveSceneId: (id: string | null) => void;
  setCurrentScene: (id: string | null) => void;
  setSelectedHotspotId: (id: string | null) => void;
  updateTourSettings: (patch: Partial<TourSettings>) => void;
  addScene: (scene: TourScene) => void;
  addRoom: (room: Omit<TourScene, 'id'> & { id?: string }) => string;
  updateScene: (id: string, patch: Partial<TourScene>) => void;
  renameRoom: (id: string, name: string) => void;
  duplicateRoom: (id: string) => string | null;
  reorderRoom: (from: string | number, to: string | number) => void;
  deleteScene: (id: string) => void;
  addHotspot: (sceneId: string, hotspot: Omit<TourHotspot, 'id'> & { id?: string }) => string;
  updateHotspot: (sceneId: string, hotspotId: string, patch: Partial<TourHotspot>) => void;
  duplicateHotspot: (sceneId: string, hotspotId: string) => string | null;
  deleteHotspot: (sceneId: string, hotspotId: string) => void;
  [key: string]: any;
}

export interface TemporalSnapshot {
  scenes: TourScene[];
}

export interface TemporalStoreState {
  pastStates: TemporalSnapshot[];
  futureStates: TemporalSnapshot[];
  undo: () => void;
  redo: () => void;
  clear: () => void;
}

type TemporalListener = (state: TemporalStoreState) => void;

function cloneScenes(scenes: TourScene[]): TourScene[] {
  return scenes.map((sc) => ({
    ...sc,
    hotspots: Array.isArray(sc.hotspots) ? sc.hotspots.map((h) => ({ ...h })) : [],
  }));
}

let pastStates: TemporalSnapshot[] = [];
let futureStates: TemporalSnapshot[] = [];
const temporalListeners = new Set<TemporalListener>();

function notifyTemporal() {
  const snapshot = getTemporalState();
  temporalListeners.forEach((listener) => listener(snapshot));
}

function pushUndoSnapshot(currentScenes: TourScene[]) {
  pastStates = [...pastStates.slice(-49), { scenes: cloneScenes(currentScenes) }];
  futureStates = [];
  notifyTemporal();
}

const useTourStoreBase = create<TourStoreState>((set, get) => ({
  tourId: null,
  title: 'Untitled Tour',
  scenes: [],
  activeSceneId: null,
  selectedHotspotId: null,
  isDirty: false,
  tourSettings: {
    name: 'Untitled Tour',
    description: '',
    defaultFov: 75,
    autoRotate: false,
    autoRotateSpeed: 0.25,
  },
  setTour: (tour) => set((s) => ({ ...s, ...tour })),
  setScenes: (scenes) => {
    pushUndoSnapshot(get().scenes);
    set({ scenes: Array.isArray(scenes) ? scenes : [] });
  },
  setActiveSceneId: (activeSceneId) => set({ activeSceneId }),
  setCurrentScene: (activeSceneId) => set({ activeSceneId }),
  setSelectedHotspotId: (selectedHotspotId) => set({ selectedHotspotId }),
  updateTourSettings: (patch) =>
    set((s) => ({
      tourSettings: { ...s.tourSettings, ...patch },
      ...(patch.name !== undefined ? { title: patch.name } : {}),
      isDirty: true,
    })),
  addScene: (scene) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: [...s.scenes, scene],
      activeSceneId: s.activeSceneId ?? scene.id,
      isDirty: true,
    }));
  },
  addRoom: (room) => {
    const id = room.id || `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const newScene: TourScene = {
      ...room,
      id,
      name: room.name || `Room ${get().scenes.length + 1}`,
      url: room.url || room.panoramaUrl || '',
      hotspots: Array.isArray(room.hotspots) ? room.hotspots : [],
    };
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: [...s.scenes, newScene],
      activeSceneId: s.activeSceneId ?? id,
      isDirty: true,
    }));
    return id;
  },
  updateScene: (id, patch) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)),
      isDirty: true,
    }));
  },
  renameRoom: (id, name) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) => (sc.id === id ? { ...sc, name, title: name } : sc)),
      isDirty: true,
    }));
  },
  duplicateRoom: (id) => {
    const source = get().scenes.find((sc) => sc.id === id);
    if (!source) return null;
    const newId = `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const cloned: TourScene = {
      ...source,
      id: newId,
      name: `${source.name} (Copy)`,
      hotspots: (source.hotspots || []).map((h, i) => ({
        ...h,
        id: `hs-${Date.now().toString(36)}-${i}`,
      })),
    };
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: [...s.scenes, cloned],
      isDirty: true,
    }));
    return newId;
  },
  reorderRoom: (from, to) => {
    const scenes = [...get().scenes];
    const fromIdx =
      typeof from === 'number' ? from : scenes.findIndex((sc) => sc.id === from);
    const toIdx =
      typeof to === 'number' ? to : scenes.findIndex((sc) => sc.id === to);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx || fromIdx >= scenes.length || toIdx >= scenes.length) {
      return;
    }
    pushUndoSnapshot(get().scenes);
    const [moved] = scenes.splice(fromIdx, 1);
    scenes.splice(toIdx, 0, moved);
    set({ scenes, isDirty: true });
  },
  deleteScene: (id) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.filter((sc) => sc.id !== id),
      activeSceneId: s.activeSceneId === id ? s.scenes.find((sc) => sc.id !== id)?.id ?? null : s.activeSceneId,
      isDirty: true,
    }));
  },
  addHotspot: (sceneId, hotspot) => {
    const id = hotspot.id || `hs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const fullHotspot: TourHotspot = {
      ...hotspot,
      id,
      type: hotspot.type || 'info',
      yaw: Number.isFinite(Number(hotspot.yaw)) ? Number(hotspot.yaw) : 0,
      pitch: Number.isFinite(Number(hotspot.pitch)) ? Number(hotspot.pitch) : 0,
    };
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId ? { ...sc, hotspots: [...(sc.hotspots || []), fullHotspot] } : sc
      ),
      isDirty: true,
    }));
    return id;
  },
  updateHotspot: (sceneId, hotspotId, patch) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? { ...sc, hotspots: (sc.hotspots || []).map((h) => (h.id === hotspotId ? { ...h, ...patch } : h)) }
          : sc
      ),
      isDirty: true,
    }));
  },
  duplicateHotspot: (sceneId, hotspotId) => {
    const scene = get().scenes.find((sc) => sc.id === sceneId);
    const source = scene?.hotspots?.find((h) => h.id === hotspotId);
    if (!source) return null;
    const newId = `hs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const cloned: TourHotspot = {
      ...source,
      id: newId,
      yaw: (source.yaw || 0) + 0.08,
      title: source.title ? `${source.title} (Copy)` : 'Hotspot (Copy)',
    };
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId ? { ...sc, hotspots: [...(sc.hotspots || []), cloned] } : sc
      ),
      isDirty: true,
    }));
    return newId;
  },
  deleteHotspot: (sceneId, hotspotId) => {
    pushUndoSnapshot(get().scenes);
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId ? { ...sc, hotspots: (sc.hotspots || []).filter((h) => h.id !== hotspotId) } : sc
      ),
      isDirty: true,
    }));
  },
}));

function getTemporalState(): TemporalStoreState {
  return {
    pastStates,
    futureStates,
    undo: () => {
      if (pastStates.length === 0) return;
      const previous = pastStates[pastStates.length - 1];
      pastStates = pastStates.slice(0, -1);
      futureStates = [{ scenes: cloneScenes(useTourStoreBase.getState().scenes) }, ...futureStates.slice(0, 49)];
      useTourStoreBase.setState({ scenes: cloneScenes(previous.scenes), isDirty: true });
      notifyTemporal();
    },
    redo: () => {
      if (futureStates.length === 0) return;
      const next = futureStates[0];
      futureStates = futureStates.slice(1);
      pastStates = [...pastStates.slice(-49), { scenes: cloneScenes(useTourStoreBase.getState().scenes) }];
      useTourStoreBase.setState({ scenes: cloneScenes(next.scenes), isDirty: true });
      notifyTemporal();
    },
    clear: () => {
      pastStates = [];
      futureStates = [];
      notifyTemporal();
    },
  };
}

const temporalApi = {
  getState: getTemporalState,
  subscribe: (listener: TemporalListener) => {
    temporalListeners.add(listener);
    return () => {
      temporalListeners.delete(listener);
    };
  },
};

export const useTourStore = Object.assign(useTourStoreBase, {
  temporal: temporalApi,
});
