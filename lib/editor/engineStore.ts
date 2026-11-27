'use client';

import { create } from 'zustand';
import { IDENTITY_ALIGNMENT } from '@/lib/3d/bridge/spatial';
import type { AlignmentMarker, SpatialAlignment } from '@/lib/3d/bridge/types';

export const useEngineStore = create<any>((set) => ({
  activeEngine: 'three',
  setActiveEngine: (activeEngine: string) => set({ activeEngine }),
  spatialAlignment: { ...IDENTITY_ALIGNMENT } as SpatialAlignment,
  setSpatialAlignment: (spatialAlignment: SpatialAlignment) => set({ spatialAlignment }),
  alignmentMarkers: [] as AlignmentMarker[],
  addAlignmentMarker: (m: AlignmentMarker) => set((s: any) => ({ alignmentMarkers: [...s.alignmentMarkers, m] })),
  removeAlignmentMarker: (id: string) =>
    set((s: any) => ({ alignmentMarkers: s.alignmentMarkers.filter((m: AlignmentMarker) => m.id !== id) })),
  clearAlignmentMarkers: () => set({ alignmentMarkers: [] }),
  cameraPose: null,
  setCameraPose: (cameraPose: any) => set({ cameraPose }),
  syncEnabled: false,
  setSyncEnabled: (syncEnabled: boolean) => set({ syncEnabled }),
}));
