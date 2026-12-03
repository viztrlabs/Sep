'use client';

import { create } from 'zustand';

export type UserRole = 'super_admin' | 'admin' | 'editor' | 'client' | 'user' | string;
export type UserStatus = 'active' | 'pending' | 'suspended' | 'inactive' | string;

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastActive?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface RegionGPUNode {
  id: string;
  region: string;
  provider?: string;
  status: 'online' | 'degraded' | 'maintenance' | string;
  loadPercentage: number;
  avgFps: number;
  temperatureC: number;
  activeSessions: number;
  capacity?: number;
  [key: string]: any;
}

export interface FeatureToggle {
  id: string;
  key: string;
  name: string;
  description: string;
  category: string;
  environment?: string;
  enabled: boolean;
  [key: string]: any;
}

export interface SystemHealthLog {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | string;
  service: string;
  message: string;
  details?: string;
  [key: string]: any;
}

export const useSuperAdminStore = create<any>((set) => ({
  users: [] as AdminUser[],
  gpuNodes: [] as RegionGPUNode[],
  featureToggles: [] as FeatureToggle[],
  featureTogglesLoading: false,
  featureTogglesError: null as string | null,
  systemLogs: [] as SystemHealthLog[],
  revenueHistory: [] as any[],
  currentMRR: 48500,
  currentARR: 582000,
  growthRateMom: 12.4,
  isLiveSimulationActive: false,
  ga4Credentials: [] as any[],
  ga4CredentialsLoading: false,
  ga4CredentialsError: null as string | null,
  gtmSettings: null as any,
  gtmSettingsLoading: false,
  gtmSettingsError: null as string | null,

  addUser: (user: AdminUser) => set((s: any) => ({ users: [...s.users, user] })),
  updateUser: (id: string, patch: Partial<AdminUser>) =>
    set((s: any) => ({ users: s.users.map((u: AdminUser) => (u.id === id ? { ...u, ...patch } : u)) })),
  deleteUser: (id: string) => set((s: any) => ({ users: s.users.filter((u: AdminUser) => u.id !== id) })),
  changeUserRole: (id: string, role: UserRole) =>
    set((s: any) => ({ users: s.users.map((u: AdminUser) => (u.id === id ? { ...u, role } : u)) })),
  changeUserStatus: (id: string, status: UserStatus) =>
    set((s: any) => ({ users: s.users.map((u: AdminUser) => (u.id === id ? { ...u, status } : u)) })),

  fetchFeatureToggles: async () => {
    set({ featureTogglesLoading: true, featureTogglesError: null });
    try {
      const res = await fetch('/api/admin/features', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to fetch feature toggles');
      }
      set({
        featureToggles: Array.isArray(json.data) ? json.data : [],
        featureTogglesLoading: false,
      });
    } catch (err: any) {
      set({
        featureTogglesError: err?.message || 'Failed to fetch feature toggles',
        featureTogglesLoading: false,
      });
    }
  },
  toggleFeature: async (keyOrId: string) => {
    const current = (useSuperAdminStore.getState().featureToggles as FeatureToggle[]) || [];
    const target = current.find((f) => f.id === keyOrId || f.key === keyOrId);
    if (!target) return;
    const nextEnabled = !target.enabled;

    // Optimistic update
    set((s: any) => ({
      featureToggles: s.featureToggles.map((f: FeatureToggle) =>
        f.id === keyOrId || f.key === keyOrId ? { ...f, enabled: nextEnabled } : f
      ),
    }));

    try {
      const res = await fetch('/api/admin/features', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: target.key, enabled: nextEnabled }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to update feature toggle');
      }
      if (json.data) {
        set((s: any) => ({
          featureToggles: s.featureToggles.map((f: FeatureToggle) =>
            f.key === target.key ? json.data : f
          ),
        }));
      }
    } catch {
      // Revert optimistic update on failure
      set((s: any) => ({
        featureToggles: s.featureToggles.map((f: FeatureToggle) =>
          f.id === keyOrId || f.key === keyOrId ? { ...f, enabled: target.enabled } : f
        ),
      }));
    }
  },
  resetFeatureToggles: async () => {
    try {
      const res = await fetch('/api/admin/features', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const json = await res.json();
      if (res.ok && json?.success && Array.isArray(json.data)) {
        set({ featureToggles: json.data });
      }
    } catch {
      // Non-fatal
    }
  },

  addLog: (log: SystemHealthLog) => set((s: any) => ({ systemLogs: [log, ...s.systemLogs] })),
  clearLogs: () => set({ systemLogs: [] }),

  toggleLiveSimulation: () => set((s: any) => ({ isLiveSimulationActive: !s.isLiveSimulationActive })),
  updateGPULoad: (id: string, patch: Partial<RegionGPUNode>) =>
    set((s: any) => ({ gpuNodes: s.gpuNodes.map((n: RegionGPUNode) => (n.id === id ? { ...n, ...patch } : n)) })),
  restartRegionGPU: (_id: string) => {},
  scaleRegionNodes: (_id: string, _delta: number) => {},
  toggleNodeMaintenance: (id: string) =>
    set((s: any) => ({
      gpuNodes: s.gpuNodes.map((n: RegionGPUNode) =>
        n.id === id ? { ...n, status: n.status === 'maintenance' ? 'online' : 'maintenance' } : n
      ),
    })),

  fetchGA4Credentials: async () => {},
  createGA4Credentials: async () => ({ success: true }),
  updateGA4Credentials: async () => ({ success: true }),
  deleteGA4Credentials: async () => ({ success: true }),
  setActiveGA4Credentials: async () => ({ success: true }),
  fetchGTMSettings: async () => {
    set({ gtmSettingsLoading: true, gtmSettingsError: null });
    try {
      const res = await fetch('/api/admin/gtm/settings', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to fetch GTM settings');
      }
      set({ gtmSettings: json.data ?? null, gtmSettingsLoading: false });
    } catch (err: any) {
      set({
        gtmSettingsError: err?.message || 'Failed to fetch GTM settings',
        gtmSettingsLoading: false,
      });
    }
  },
  updateGTMSettings: async (input: any) => {
    set({ gtmSettingsError: null });
    const res = await fetch('/api/admin/gtm/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      const msg = json?.error || 'Failed to save GTM settings';
      set({ gtmSettingsError: msg });
      throw new Error(msg);
    }
    set({ gtmSettings: json.data ?? input });
  },
}));
