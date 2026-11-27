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
  systemLogs: [] as SystemHealthLog[],
  revenueHistory: [] as any[],
  currentMRR: 48500,
  currentARR: 582000,
  growthRateMom: 12.4,
  isLiveSimulationActive: false,
  ga4Credentials: [] as any[],
  ga4CredentialsLoading: false,
  ga4CredentialsError: null as string | null,
  gtmSettings: { containerId: '', enabled: false, pageRules: [] },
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

  toggleFeature: (id: string) =>
    set((s: any) => ({
      featureToggles: s.featureToggles.map((f: FeatureToggle) => (f.id === id ? { ...f, enabled: !f.enabled } : f)),
    })),
  resetFeatureToggles: () => set({ featureToggles: [] }),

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
  fetchGTMSettings: async () => {},
  updateGTMSettings: async (patch: any) => set((s: any) => ({ gtmSettings: { ...s.gtmSettings, ...patch } })),
}));
