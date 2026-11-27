'use client';

import { create } from 'zustand';

export interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface LightboxItem {
  url: string;
  src?: string;
  title?: string;
  caption?: string;
  type?: 'image' | 'video' | '360';
  panoramaUrl?: string;
}

export interface AppUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  image?: string;
  avatar?: string;
  [key: string]: any;
}

export interface AppState {
  user: AppUser | null;
  setUser: (user: AppUser | null) => void;
  logout: () => void;

  toast: ToastState | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  hideToast: () => void;

  lightboxOpen: boolean;
  lightboxItems: LightboxItem[];
  lightboxIndex: number;
  openLightbox: (items: LightboxItem[] | string, index?: number) => void;
  closeLightbox: () => void;
  setLightboxIndex: (index: number) => void;

  panoramaModalOpen: boolean;
  activePanoramaUrl: string | null;
  activePanoramaTitle: string | null;
  openPanorama: (url?: string, title?: string) => void;
  closePanorama: () => void;

  modelViewerOpen: boolean;
  activeModelUrl: string | null;
  activeModelTitle: string | null;
  activeModelService: string | null;
  openModelViewer: (url?: string, title?: string, service?: string) => void;
  closeModelViewer: () => void;

  isAgentClosed: boolean;
  setAgentClosed: (closed: boolean) => void;

  xrMode: string | null;
  xrSession: any;
  xrError: string | null;
  startXR: (mode: string, session?: any) => void;
  endXR: () => void;
  setXRError: (error: string | null) => void;

  projects: any[];
  setProjects: (projects: any[]) => void;
  experiences: any[];
  setExperiences: (experiences: any[]) => void;
  activityFeed: any[];
  setActivityFeed: (logs: any[]) => void;
  deliverables: any[];
  setDeliverables: (deliverables: any[]) => void;
  feedbackItems: any[];
  setFeedbackItems: (items: any[]) => void;
  addFeedback: (item: any) => void;

  [key: string]: any;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  logout: () => set({ user: null }),

  toast: null,
  showToast: (message, type = 'info') => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { message, type } });
    toastTimer = setTimeout(() => {
      set({ toast: null });
    }, 4000);
  },
  hideToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },

  lightboxOpen: false,
  lightboxItems: [],
  lightboxIndex: 0,
  openLightbox: (items, index = 0) => {
    const normalized: LightboxItem[] =
      typeof items === 'string'
        ? [{ url: items, src: items }]
        : Array.isArray(items)
        ? items.map((it) => (typeof it === 'string' ? { url: it, src: it } : { ...it, url: it.url || it.src || '' }))
        : [];
    set({ lightboxOpen: true, lightboxItems: normalized, lightboxIndex: index });
  },
  closeLightbox: () => set({ lightboxOpen: false }),
  setLightboxIndex: (index) => set({ lightboxIndex: index }),

  panoramaModalOpen: false,
  activePanoramaUrl: null,
  activePanoramaTitle: null,
  openPanorama: (url, title) =>
    set({
      panoramaModalOpen: true,
      activePanoramaUrl: url ?? null,
      activePanoramaTitle: title ?? null,
    }),
  closePanorama: () => set({ panoramaModalOpen: false }),

  modelViewerOpen: false,
  activeModelUrl: null,
  activeModelTitle: null,
  activeModelService: null,
  openModelViewer: (url, title, service) =>
    set({
      modelViewerOpen: true,
      activeModelUrl: url ?? null,
      activeModelTitle: title ?? null,
      activeModelService: service ?? null,
    }),
  closeModelViewer: () => set({ modelViewerOpen: false }),

  isAgentClosed: true,
  setAgentClosed: (closed) => set({ isAgentClosed: closed }),

  xrMode: null,
  xrSession: null,
  xrError: null,
  startXR: (mode, session = null) => set({ xrMode: mode, xrSession: session, xrError: null }),
  endXR: () => set({ xrMode: null, xrSession: null, xrError: null }),
  setXRError: (error) => set({ xrError: error }),

  projects: [],
  setProjects: (projects) => set({ projects }),
  experiences: [],
  setExperiences: (experiences) => set({ experiences }),
  activityFeed: [],
  setActivityFeed: (activityFeed) => set({ activityFeed }),
  deliverables: [],
  setDeliverables: (deliverables) => set({ deliverables }),
  feedbackItems: [],
  setFeedbackItems: (feedbackItems) => set({ feedbackItems }),
  addFeedback: (item) => set((s) => ({ feedbackItems: [item, ...s.feedbackItems] })),
}));
