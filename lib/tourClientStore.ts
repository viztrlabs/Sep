'use client';

import { create } from 'zustand';

export type HotspotType =
  | 'navigation'
  | 'scene'
  | 'info'
  | 'image'
  | 'video'
  | 'audio'
  | 'link'
  | 'url'
  | 'embed'
  | 'form'
  | 'polygon'
  | 'product'
  | 'custom'
  | string;

export interface TourHotspot {
  id: string;
  type: HotspotType;
  yaw: number;
  pitch: number;
  title?: string;
  label?: string;
  description?: string;
  targetSceneId?: string;
  targetRoomId?: string;
  icon?: string;
  color?: string;
  scale?: number;
  mediaUrl?: string;
  linkUrl?: string;
  metadata?: Record<string, any>;
  [key: string]: any;
}

export interface TourScene {
  id: string;
  name: string;
  title?: string;
  imageUrl: string;
  thumbnailUrl?: string;
  floor?: string;
  group?: string;
  initialView?: { yaw: number; pitch: number; fov: number };
  initialYaw?: number;
  initialPitch?: number;
  initialFov?: number;
  northOffset?: number;
  hotspots: TourHotspot[];
  position?: { x: number; y: number; z?: number };
  metadata?: Record<string, any>;
  [key: string]: any;
}

export interface TourSettings {
  title?: string;
  description?: string;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  showFloorplan?: boolean;
  showControls?: boolean;
  startSceneId?: string;
  theme?: string;
  brandingLogoUrl?: string;
  [key: string]: any;
}

interface TourClientState {
  scenes: TourScene[];
  currentSceneId: string | null;
  selectedHotspotId: string | null;
  tourSettings: TourSettings;
  dirty: boolean;
  setScenes: (scenes: TourScene[]) => void;
  setCurrentScene: (sceneId: string | null) => void;
  setSelectedHotspot: (hotspotId: string | null) => void;
  addRoom: (scene: Partial<TourScene> & { name?: string; imageUrl?: string }) => TourScene;
  addScene: (scene: Partial<TourScene> & { name?: string; imageUrl?: string }) => TourScene;
  updateScene: (sceneId: string, patch: Partial<TourScene>) => void;
  renameRoom: (sceneId: string, name: string) => void;
  deleteScene: (sceneId: string) => void;
  duplicateRoom: (sceneId: string) => TourScene | null;
  reorderRoom: (fromIndex: number, toIndex: number) => void;
  addHotspot: (sceneId: string, hotspot: Partial<TourHotspot>) => TourHotspot;
  updateHotspot: (sceneId: string, hotspotId: string, patch: Partial<TourHotspot>) => void;
  deleteHotspot: (sceneId: string, hotspotId: string) => void;
  duplicateHotspot: (sceneId: string, hotspotId: string) => TourHotspot | null;
  updateTourSettings: (patch: Partial<TourSettings>) => void;
  resetDirty: () => void;
}

export const useTourStore = create<TourClientState>((set, get) => ({
  scenes: [],
  currentSceneId: null,
  selectedHotspotId: null,
  tourSettings: {
    title: 'Untitled Virtual Tour',
    autoRotate: false,
    autoRotateSpeed: 1,
    showFloorplan: true,
    showControls: true,
  },
  dirty: false,

  setScenes: (scenes) =>
    set((state) => ({
      scenes,
      currentSceneId:
        state.currentSceneId && scenes.some((s) => s.id === state.currentSceneId)
          ? state.currentSceneId
          : scenes[0]?.id ?? null,
    })),

  setCurrentScene: (sceneId) => set({ currentSceneId: sceneId, selectedHotspotId: null }),
  setSelectedHotspot: (hotspotId) => set({ selectedHotspotId: hotspotId }),

  addRoom: (input) => {
    const newScene: TourScene = {
      id: input.id || `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name || `Room ${get().scenes.length + 1}`,
      imageUrl: input.imageUrl || '/images/viztr/hero-pavilion.jpg',
      hotspots: input.hotspots || [],
      initialView: input.initialView || { yaw: 0, pitch: 0, fov: Math.PI / 2 },
      ...input,
    };
    set((state) => ({
      scenes: [...state.scenes, newScene],
      currentSceneId: state.currentSceneId || newScene.id,
      dirty: true,
    }));
    return newScene;
  },

  addScene: (input) => get().addRoom(input),

  updateScene: (sceneId, patch) =>
    set((state) => ({
      scenes: state.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
      dirty: true,
    })),

  renameRoom: (sceneId, name) =>
    set((state) => ({
      scenes: state.scenes.map((s) => (s.id === sceneId ? { ...s, name } : s)),
      dirty: true,
    })),

  deleteScene: (sceneId) =>
    set((state) => {
      const next = state.scenes.filter((s) => s.id !== sceneId);
      return {
        scenes: next,
        currentSceneId:
          state.currentSceneId === sceneId ? next[0]?.id ?? null : state.currentSceneId,
        dirty: true,
      };
    }),

  duplicateRoom: (sceneId) => {
    const source = get().scenes.find((s) => s.id === sceneId);
    if (!source) return null;
    const copy: TourScene = {
      ...JSON.parse(JSON.stringify(source)),
      id: `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} (Copy)`,
    };
    set((state) => ({
      scenes: [...state.scenes, copy],
      currentSceneId: copy.id,
      dirty: true,
    }));
    return copy;
  },

  reorderRoom: (fromIndex, toIndex) =>
    set((state) => {
      const list = [...state.scenes];
      if (fromIndex < 0 || fromIndex >= list.length || toIndex < 0 || toIndex >= list.length) {
        return state;
      }
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return { scenes: list, dirty: true };
    }),

  addHotspot: (sceneId, input) => {
    const hotspot: TourHotspot = {
      id: input.id || `hs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      type: input.type || 'info',
      yaw: input.yaw ?? 0,
      pitch: input.pitch ?? 0,
      title: input.title || 'Hotspot',
      ...input,
    };
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId ? { ...s, hotspots: [...(s.hotspots || []), hotspot] } : s
      ),
      selectedHotspotId: hotspot.id,
      dirty: true,
    }));
    return hotspot;
  },

  updateHotspot: (sceneId, hotspotId, patch) =>
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId
          ? {
              ...s,
              hotspots: (s.hotspots || []).map((h) =>
                h.id === hotspotId ? { ...h, ...patch } : h
              ),
            }
          : s
      ),
      dirty: true,
    })),

  deleteHotspot: (sceneId, hotspotId) =>
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId
          ? { ...s, hotspots: (s.hotspots || []).filter((h) => h.id !== hotspotId) }
          : s
      ),
      selectedHotspotId: state.selectedHotspotId === hotspotId ? null : state.selectedHotspotId,
      dirty: true,
    })),

  duplicateHotspot: (sceneId, hotspotId) => {
    const scene = get().scenes.find((s) => s.id === sceneId);
    const source = scene?.hotspots.find((h) => h.id === hotspotId);
    if (!source) return null;
    const copy: TourHotspot = {
      ...JSON.parse(JSON.stringify(source)),
      id: `hs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      yaw: source.yaw + 0.12,
    };
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId ? { ...s, hotspots: [...s.hotspots, copy] } : s
      ),
      selectedHotspotId: copy.id,
      dirty: true,
    }));
    return copy;
  },

  updateTourSettings: (patch) =>
    set((state) => ({
      tourSettings: { ...state.tourSettings, ...patch },
      dirty: true,
    })),

  resetDirty: () => set({ dirty: false }),
}));
