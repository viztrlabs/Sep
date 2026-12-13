'use client';

import { create } from 'zustand';
import {
  DEFAULT_SPATIAL_NAVIGATION_CONFIG,
  type SpatialNavigationConfig,
} from '@/lib/xr/three-panorama-engine';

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

export interface SpatialModelEntry {
  id: string;
  name: string;
  fileName: string;
  format: 'ply' | 'glb' | 'gltf' | 'sog' | 'splat' | 'spz';
  url: string;
}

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
  targetType?: 'room' | 'model' | 'info';
  spatialServiceTarget?: 'webxr' | 'webar' | 'vizsplat' | 'vr';
  targetService?: string;
  targetAssetUrl?: string;
  modelUrl?: string;
  modelFormat?: string;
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
  url?: string;
  thumbnailUrl?: string;
  panoNodeId?: string;
  sourceKind?: 'cloud_release' | 'local_directory' | 'custom_upload';
  tileSource?: {
    mode: 'cube_tiles' | 'equirectangular';
    baseUrl?: string;
    tileUrlTemplate?: string;
    previewUrl?: string;
    equirectangularUrl?: string;
    levelSize?: number;
    tileSize?: number;
    maxLevel?: number;
  };
  linkedSpatialAssets?: Record<string, string>;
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
  showBrandWatermark?: boolean;
  brandWatermarkLogoUrl?: string;
  spatialModels?: SpatialModelEntry[];
  navigationConfig?: SpatialNavigationConfig;
  [key: string]: any;
}

interface TourClientState {
  scenes: TourScene[];
  currentSceneId: string | null;
  selectedHotspotId: string | null;
  selectedSceneIds: string[];
  lastSelectedSceneId: string | null;
  tourSettings: TourSettings;
  dirty: boolean;
  setScenes: (scenes: TourScene[]) => void;
  setCurrentScene: (sceneId: string | null) => void;
  setSelectedHotspot: (hotspotId: string | null) => void;
  toggleSelectScene: (sceneId: string, shiftKey?: boolean) => void;
  selectAllScenes: () => void;
  clearSceneSelection: () => void;
  applyBatchSceneSettings: (
    ids: string[],
    patch: Partial<TourScene> & { hotspotStyle?: 'floor_ring' | 'pin' }
  ) => void;
  addRoom: (scene: Partial<TourScene> & { name?: string; imageUrl?: string }) => TourScene;
  addScene: (scene: Partial<TourScene> & { name?: string; imageUrl?: string }) => TourScene;
  updateScene: (sceneId: string, patch: Partial<TourScene>) => void;
  renameRoom: (sceneId: string, name: string) => void;
  deleteScene: (sceneId: string) => void;
  duplicateRoom: (sceneId: string) => TourScene | null;
  reorderRoom: (fromOrId: number | string, toOrDir: number | 'up' | 'down') => void;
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
  selectedSceneIds: [],
  lastSelectedSceneId: null,
  tourSettings: {
    title: 'Untitled Virtual Tour',
    autoRotate: false,
    autoRotateSpeed: 1,
    showFloorplan: true,
    showControls: true,
    showBrandWatermark: true,
    navigationConfig: { ...DEFAULT_SPATIAL_NAVIGATION_CONFIG },
  },
  dirty: false,

  setScenes: (scenes) =>
    set((state) => {
      const normalized = scenes.map((s) => {
        const img = s.imageUrl || s.url || '/images/viztr/hero-pavilion.jpg';
        return { ...s, imageUrl: img, url: s.url || img };
      });
      return {
        scenes: normalized,
        currentSceneId:
          state.currentSceneId && normalized.some((s) => s.id === state.currentSceneId)
            ? state.currentSceneId
            : normalized[0]?.id ?? null,
      };
    }),

  setCurrentScene: (sceneId) => set({ currentSceneId: sceneId, selectedHotspotId: null }),
  setSelectedHotspot: (hotspotId) => set({ selectedHotspotId: hotspotId }),

  addRoom: (input) => {
    const resolvedImage = input.imageUrl || input.url || '/images/viztr/hero-pavilion.jpg';
    const newScene: TourScene = {
      id: input.id || `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name || `Room ${get().scenes.length + 1}`,
      hotspots: input.hotspots || [],
      initialView: input.initialView || { yaw: 0, pitch: 0, fov: (75 * Math.PI) / 180 },
      initialYaw: input.initialYaw ?? 0,
      initialPitch: input.initialPitch ?? 0,
      initialFov: input.initialFov ?? 75,
      ...input,
      imageUrl: resolvedImage,
      url: input.url || resolvedImage,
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
      scenes: state.scenes.map((s) => {
        if (s.id !== sceneId) return s;
        const merged = { ...s, ...patch };
        if (patch.imageUrl && !patch.url) merged.url = patch.imageUrl;
        if (patch.url && !patch.imageUrl) merged.imageUrl = patch.url;
        return merged;
      }),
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

  reorderRoom: (fromOrId, toOrDir) =>
    set((state) => {
      const list = [...state.scenes];
      let fromIndex = -1;
      let toIndex = -1;
      if (typeof fromOrId === 'number' && typeof toOrDir === 'number') {
        fromIndex = fromOrId;
        toIndex = toOrDir;
      } else if (typeof fromOrId === 'string' && (toOrDir === 'up' || toOrDir === 'down')) {
        fromIndex = list.findIndex((s) => s.id === fromOrId);
        toIndex = toOrDir === 'up' ? fromIndex - 1 : fromIndex + 1;
      }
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

  toggleSelectScene: (sceneId, shiftKey = false) =>
    set((state) => {
      if (shiftKey && state.lastSelectedSceneId) {
        const idxA = state.scenes.findIndex((s) => s.id === state.lastSelectedSceneId);
        const idxB = state.scenes.findIndex((s) => s.id === sceneId);
        if (idxA !== -1 && idxB !== -1) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          const rangeIds = state.scenes.slice(start, end + 1).map((s) => s.id);
          const merged = Array.from(new Set([...state.selectedSceneIds, ...rangeIds]));
          return { selectedSceneIds: merged, lastSelectedSceneId: sceneId };
        }
      }
      const exists = state.selectedSceneIds.includes(sceneId);
      const next = exists
        ? state.selectedSceneIds.filter((id) => id !== sceneId)
        : [...state.selectedSceneIds, sceneId];
      return { selectedSceneIds: next, lastSelectedSceneId: sceneId };
    }),

  selectAllScenes: () =>
    set((state) => ({
      selectedSceneIds: state.scenes.map((s) => s.id),
    })),

  clearSceneSelection: () => set({ selectedSceneIds: [], lastSelectedSceneId: null }),

  applyBatchSceneSettings: (ids, patch) =>
    set((state) => {
      const idSet = new Set(ids);
      const { hotspotStyle, ...scenePatch } = patch;
      return {
        scenes: state.scenes.map((s) => {
          if (!idSet.has(s.id)) return s;
          const updatedHotspots = hotspotStyle
            ? (s.hotspots || []).map((h) =>
                h.type === 'navigation' ? { ...h, style: hotspotStyle } : h
              )
            : s.hotspots;
          return {
            ...s,
            ...scenePatch,
            hotspots: updatedHotspots,
          };
        }),
        dirty: true,
      };
    }),

  resetDirty: () => set({ dirty: false }),
}));
