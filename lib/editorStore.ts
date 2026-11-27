'use client';

import { create } from 'zustand';

export type SectionTab =
  | 'design'
  | 'content'
  | 'canvas'
  | 'floorplan'
  | 'map'
  | 'marketing'
  | 'alignment'
  | 'settings'
  | string;

export const useEditorStore = create<any>((set) => ({
  sectionTab: 'design' as SectionTab,
  setSectionTab: (sectionTab: SectionTab) => set({ sectionTab }),
  selectedHotspotId: null as string | null,
  setSelectedHotspotId: (selectedHotspotId: string | null) => set({ selectedHotspotId }),
  selectedRoomId: null as string | null,
  setSelectedRoomId: (selectedRoomId: string | null) => set({ selectedRoomId }),
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  toggleLeftSidebar: () => set((s: any) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  toggleRightSidebar: () => set((s: any) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
}));
