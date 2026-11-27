'use client';

import { create } from 'zustand';

export type HotspotType =
  | 'scene'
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
  type?: '360' | 'equirectangular' | 'cubemap' | 'splat' | string;
  initialYaw?: number;
  initialPitch?: number;
  initialFov?: number;
  hotspots: TourHotspot[];
  [key: string]: any;
}

export interface TourStoreState {
  tourId: string | null;
  title: string;
  scenes: TourScene[];
  activeSceneId: string | null;
  selectedHotspotId: string | null;
  isDirty: boolean;
  setTour: (tour: Partial<TourStoreState>) => void;
  setScenes: (scenes: TourScene[]) => void;
  setActiveSceneId: (id: string | null) => void;
  setSelectedHotspotId: (id: string | null) => void;
  addScene: (scene: TourScene) => void;
  updateScene: (id: string, patch: Partial<TourScene>) => void;
  deleteScene: (id: string) => void;
  addHotspot: (sceneId: string, hotspot: TourHotspot) => void;
  updateHotspot: (sceneId: string, hotspotId: string, patch: Partial<TourHotspot>) => void;
  deleteHotspot: (sceneId: string, hotspotId: string) => void;
  [key: string]: any;
}

export const useTourStore = create<TourStoreState>((set) => ({
  tourId: null,
  title: 'Untitled Tour',
  scenes: [],
  activeSceneId: null,
  selectedHotspotId: null,
  isDirty: false,
  setTour: (tour) => set((s) => ({ ...s, ...tour })),
  setScenes: (scenes) => set({ scenes }),
  setActiveSceneId: (activeSceneId) => set({ activeSceneId }),
  setSelectedHotspotId: (selectedHotspotId) => set({ selectedHotspotId }),
  addScene: (scene) => set((s) => ({ scenes: [...s.scenes, scene], activeSceneId: s.activeSceneId ?? scene.id, isDirty: true })),
  updateScene: (id, patch) =>
    set((s) => ({
      scenes: s.scenes.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)),
      isDirty: true,
    })),
  deleteScene: (id) =>
    set((s) => ({
      scenes: s.scenes.filter((sc) => sc.id !== id),
      activeSceneId: s.activeSceneId === id ? s.scenes.find((sc) => sc.id !== id)?.id ?? null : s.activeSceneId,
      isDirty: true,
    })),
  addHotspot: (sceneId, hotspot) =>
    set((s) => ({
      scenes: s.scenes.map((sc) => (sc.id === sceneId ? { ...sc, hotspots: [...(sc.hotspots || []), hotspot] } : sc)),
      isDirty: true,
    })),
  updateHotspot: (sceneId, hotspotId, patch) =>
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? { ...sc, hotspots: (sc.hotspots || []).map((h) => (h.id === hotspotId ? { ...h, ...patch } : h)) }
          : sc
      ),
      isDirty: true,
    })),
  deleteHotspot: (sceneId, hotspotId) =>
    set((s) => ({
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId ? { ...sc, hotspots: (sc.hotspots || []).filter((h) => h.id !== hotspotId) } : sc
      ),
      isDirty: true,
    })),
}));
