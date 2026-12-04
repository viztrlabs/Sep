'use client';

import { create } from 'zustand';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'architect'
  | 'designer'
  | 'client'
  | 'viewer'
  | string;

export type UserStatus = 'active' | 'pending' | 'suspended' | 'inactive' | string;

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  company?: string;
  avatarUrl?: string;
  lastActiveAt?: string;
  createdAt: string;
  projectsCount?: number;
}

export interface RegionGPUNode {
  id: string;
  name: string;
  region: string;
  gpuModel: string;
  status: 'online' | 'degraded' | 'maintenance' | 'offline';
  loadPercentage: number;
  avgFps: number;
  temperatureC: number;
  activeStreams: number;
  maxStreams: number;
}

export interface FeatureToggle {
  key: string;
  label: string;
  description?: string;
  category?: string;
  enabled: boolean;
  updatedAt?: string;
}

export interface SystemHealthLog {
  id: string;
  level: 'info' | 'warn' | 'error';
  service: string;
  message: string;
  timestamp: string;
}

interface SuperAdminState {
  users: AdminUser[];
  gpuNodes: RegionGPUNode[];
  featureToggles: FeatureToggle[];
  healthLogs: SystemHealthLog[];
  isLiveSimulationActive: boolean;
  loading: boolean;

  setLiveSimulationActive: (active: boolean) => void;
  toggleLiveSimulation: () => void;
  fetchFeatureToggles: () => Promise<void>;
  toggleFeature: (key: string, enabled?: boolean) => Promise<void>;
  updateGPULoad: (
    nodeId: string,
    patch: Partial<Pick<RegionGPUNode, 'loadPercentage' | 'avgFps' | 'temperatureC' | 'status' | 'activeStreams'>>
  ) => void;
  addUser: (user: Omit<AdminUser, 'id' | 'createdAt'>) => void;
  updateUser: (id: string, patch: Partial<AdminUser>) => void;
  deleteUser: (id: string) => void;
  addHealthLog: (log: Omit<SystemHealthLog, 'id' | 'timestamp'>) => void;
}

const DEFAULT_USERS: AdminUser[] = [
  {
    id: 'usr-super-1',
    name: 'VizTR Super Admin',
    email: 'admin@viztr.studio',
    role: 'super_admin',
    status: 'active',
    company: 'VizTR Studio',
    createdAt: '2026-01-01T00:00:00.000Z',
    projectsCount: 12,
  },
];

const DEFAULT_GPU_NODES: RegionGPUNode[] = [
  {
    id: 'gpu-us-east-1',
    name: 'US-East Spatial Cluster',
    region: 'us-east-1',
    gpuModel: 'NVIDIA L40S',
    status: 'online',
    loadPercentage: 42,
    avgFps: 59.8,
    temperatureC: 61,
    activeStreams: 8,
    maxStreams: 24,
  },
  {
    id: 'gpu-eu-west-1',
    name: 'EU-West Render Node',
    region: 'eu-west-1',
    gpuModel: 'NVIDIA L40S',
    status: 'online',
    loadPercentage: 36,
    avgFps: 60.0,
    temperatureC: 58,
    activeStreams: 5,
    maxStreams: 24,
  },
];

const DEFAULT_FEATURE_TOGGLES: FeatureToggle[] = [
  {
    key: 'gaussian_splatting',
    label: 'Gaussian Splatting Engine',
    description: 'Enable SparkJS 2.0 real-time 3DGS streaming across studio viewers',
    category: 'xr',
    enabled: true,
  },
  {
    key: 'webxr_locomotion',
    label: 'WebXR Headset Locomotion',
    description: 'Allow immersive-vr and passthrough AR sessions',
    category: 'xr',
    enabled: true,
  },
  {
    key: 'live_chat_handoff',
    label: 'Live Chat Concierge',
    description: 'Enable website concierge widget and staff routing',
    category: 'communications',
    enabled: true,
  },
];

const DEFAULT_LOGS: SystemHealthLog[] = [
  {
    id: 'log-1',
    level: 'info',
    service: 'spatial-renderer',
    message: 'Spatial runtime initialized cleanly',
    timestamp: new Date().toISOString(),
  },
];

export const useSuperAdminStore = create<SuperAdminState>((set, get) => ({
  users: DEFAULT_USERS,
  gpuNodes: DEFAULT_GPU_NODES,
  featureToggles: DEFAULT_FEATURE_TOGGLES,
  healthLogs: DEFAULT_LOGS,
  isLiveSimulationActive: false,
  loading: false,

  setLiveSimulationActive: (active) => set({ isLiveSimulationActive: active }),
  toggleLiveSimulation: () =>
    set((s) => ({ isLiveSimulationActive: !s.isLiveSimulationActive })),

  fetchFeatureToggles: async () => {
    try {
      const res = await fetch('/api/admin/features');
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json?.features)) {
        set({ featureToggles: json.features });
      }
    } catch {
      // Keep default toggles when offline
    }
  },

  toggleFeature: async (key, explicit) => {
    const current = get().featureToggles.find((f) => f.key === key);
    const nextEnabled = explicit !== undefined ? explicit : !(current?.enabled ?? false);
    set((s) => ({
      featureToggles: s.featureToggles.map((f) =>
        f.key === key ? { ...f, enabled: nextEnabled, updatedAt: new Date().toISOString() } : f
      ),
    }));
    try {
      await fetch(`/api/admin/features/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
    } catch {
      // Keep optimistic toggle
    }
  },

  updateGPULoad: (nodeId, patch) =>
    set((s) => ({
      gpuNodes: s.gpuNodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    })),

  addUser: (user) =>
    set((s) => ({
      users: [
        {
          ...user,
          id: `usr-${Date.now().toString(36)}`,
          createdAt: new Date().toISOString(),
        },
        ...s.users,
      ],
    })),

  updateUser: (id, patch) =>
    set((s) => ({
      users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    })),

  deleteUser: (id) =>
    set((s) => ({
      users: s.users.filter((u) => u.id !== id),
    })),

  addHealthLog: (log) =>
    set((s) => ({
      healthLogs: [
        {
          ...log,
          id: `log-${Date.now().toString(36)}`,
          timestamp: new Date().toISOString(),
        },
        ...s.healthLogs,
      ].slice(0, 100),
    })),
}));
