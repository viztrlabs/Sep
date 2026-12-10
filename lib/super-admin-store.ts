'use client';

import { create } from 'zustand';
import type {
  GA4Credentials,
  GA4CredentialsInput,
  UpdateGA4Credentials,
  GTMSettings,
  GTMSettingsInput,
} from '@/lib/super-admin-store-types';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'architect'
  | 'designer'
  | 'user'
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
  department?: string;
  company?: string;
  phone?: string;
  twoFactorEnabled?: boolean;
  assignedProjectsCount?: number;
  avatar?: string;
  avatarUrl?: string;
  lastLogin?: string;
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
  name: string;
  label: string;
  description: string;
  category: string;
  enabled: boolean;
  environment?: string;
  lastModifiedBy?: string;
  lastModifiedAt?: string;
  updatedAt?: string;
}

export interface SystemHealthLog {
  id: string;
  level: 'info' | 'warn' | 'error' | 'critical';
  service: string;
  message: string;
  details?: string;
  region?: string;
  timestamp: string;
}

export interface RevenueHistoryPoint {
  month: string;
  total: number;
  mrr: number;
  expenses: number;
  netMargin: number;
}

interface SuperAdminState {
  users: AdminUser[];
  gpuNodes: RegionGPUNode[];
  featureToggles: FeatureToggle[];
  healthLogs: SystemHealthLog[];
  systemLogs: SystemHealthLog[];
  isLiveSimulationActive: boolean;
  loading: boolean;

  currentMRR: number;
  currentARR: number;
  growthRateMom: number;
  revenueHistory: RevenueHistoryPoint[];

  ga4Credentials: GA4Credentials | null;
  ga4CredentialsLoading: boolean;
  ga4CredentialsError: string | null;

  gtmSettings: GTMSettings | null;
  gtmSettingsLoading: boolean;
  gtmSettingsError: string | null;

  setLiveSimulationActive: (active: boolean) => void;
  toggleLiveSimulation: () => void;
  fetchUsers: () => Promise<void>;
  fetchFeatureToggles: () => Promise<void>;
  toggleFeature: (key: string, enabled?: boolean) => Promise<void>;
  resetFeatureToggles: () => void;
  updateGPULoad: (
    nodeId: string,
    patch: Partial<Pick<RegionGPUNode, 'loadPercentage' | 'avgFps' | 'temperatureC' | 'status' | 'activeStreams'>>
  ) => void;
  addUser: (user: Omit<AdminUser, 'id' | 'createdAt'>) => void;
  updateUser: (id: string, patch: Partial<AdminUser>) => void;
  changeUserRole: (id: string, role: UserRole) => void;
  changeUserStatus: (id: string, status: UserStatus) => void;
  deleteUser: (id: string) => void;
  addHealthLog: (log: Omit<SystemHealthLog, 'id' | 'timestamp'>) => void;
  addLog: (log: Omit<SystemHealthLog, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;

  fetchGA4Credentials: () => Promise<void>;
  createGA4Credentials: (input: GA4CredentialsInput) => Promise<void>;
  updateGA4Credentials: (id: string, updates: UpdateGA4Credentials) => Promise<void>;
  deleteGA4Credentials: (id: string) => Promise<void>;
  setActiveGA4Credentials: (id: string) => Promise<void>;

  fetchGTMSettings: () => Promise<void>;
  updateGTMSettings: (settings: GTMSettingsInput) => Promise<void>;
}

const DEFAULT_USERS: AdminUser[] = [
  {
    id: 'usr-super-1',
    name: 'VizTR Super Admin',
    email: 'admin@viztr.studio',
    role: 'super_admin',
    status: 'active',
    department: 'Executive & Platform Ops',
    company: 'VizTR Studio',
    twoFactorEnabled: true,
    assignedProjectsCount: 12,
    lastLogin: 'Today',
    createdAt: '2026-01-01T00:00:00.000Z',
    projectsCount: 12,
  },
  {
    id: 'usr-admin-2',
    name: 'Elena Rostova',
    email: 'elena.rostova@viztr.studio',
    role: 'admin',
    status: 'active',
    department: 'Studio Production & PM',
    company: 'VizTR Studio',
    twoFactorEnabled: true,
    assignedProjectsCount: 8,
    lastLogin: '2h ago',
    createdAt: '2026-01-15T00:00:00.000Z',
    projectsCount: 8,
  },
  {
    id: 'usr-artist-3',
    name: 'Marcus Vance',
    email: 'marcus.vance@viztr.studio',
    role: 'user',
    status: 'active',
    department: '3D Spatial & VizSplat',
    company: 'VizTR Studio',
    twoFactorEnabled: true,
    assignedProjectsCount: 5,
    lastLogin: '4h ago',
    createdAt: '2026-02-01T00:00:00.000Z',
    projectsCount: 5,
  },
  {
    id: 'usr-client-4',
    name: 'Julian Sterling',
    email: 'j.sterling@apexdevelopments.ae',
    role: 'client',
    status: 'active',
    department: 'Executive Architecture',
    company: 'Vance Luxury Towers LLC',
    twoFactorEnabled: false,
    assignedProjectsCount: 2,
    lastLogin: 'Yesterday',
    createdAt: '2026-02-18T00:00:00.000Z',
    projectsCount: 2,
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
    name: 'Gaussian Splatting Engine',
    label: 'Gaussian Splatting Engine',
    description: 'Enable SparkJS 2.0 real-time 3DGS streaming across studio viewers and client links',
    category: 'xr',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'webxr_locomotion',
    name: 'WebXR Headset Locomotion',
    label: 'WebXR Headset Locomotion',
    description: 'Allow immersive-vr 6DOF teleportation and passthrough AR sessions on supported headsets',
    category: 'xr',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'vizsplat_sh2_streaming',
    name: 'VizSplat SH-2 Progressive Streaming',
    label: 'VizSplat SH-2 Progressive Streaming',
    description: 'Serve progressive level-of-detail spherical harmonics splat tiles for mobile and desktop viewers',
    category: 'rendering',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'client_portal_self_approvals',
    name: 'Client Portal Milestone Self-Approvals',
    label: 'Client Portal Milestone Self-Approvals',
    description: 'Allow verified VIP clients to digitally sign off on render and XR milestone stages',
    category: 'core',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'storage_r2_dual_read',
    name: 'Cloudflare R2 + S3 Dual-Read Mesh Cache',
    label: 'Cloudflare R2 + S3 Dual-Read Mesh Cache',
    description: 'Failover read path between Cloudflare R2 edge buckets and primary S3 asset archives',
    category: 'storage',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'strict_access_code_expiry',
    name: 'Strict Access Code Expiry Enforcement',
    label: 'Strict Access Code Expiry Enforcement',
    description: 'Automatically revoke temporary client preview tokens after 30 days of inactivity',
    category: 'security',
    enabled: false,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
  {
    key: 'live_chat_handoff',
    name: 'Live Chat Concierge',
    label: 'Live Chat Concierge',
    description: 'Enable website concierge widget and real-time staff routing for client inquiries',
    category: 'communications',
    enabled: true,
    environment: 'production',
    lastModifiedBy: 'VizTR Super Admin',
    lastModifiedAt: '2026-06-01T00:00:00.000Z',
  },
];

const DEFAULT_LOGS: SystemHealthLog[] = [
  {
    id: 'log-1',
    level: 'info',
    service: 'spatial-renderer',
    message: 'Spatial runtime initialized cleanly',
    region: 'us-east-1',
    timestamp: '2026-06-01T09:00:00.000Z',
  },
  {
    id: 'log-2',
    level: 'info',
    service: 'rbac-middleware',
    message: 'Canonical 7-role RBAC policy loaded for /admin/dashboard and /app/admin/*',
    region: 'global',
    timestamp: '2026-06-01T09:04:12.000Z',
  },
  {
    id: 'log-3',
    level: 'warn',
    service: 'vizsplat-edge',
    message: 'Cache warmup latency spike observed on EU-West splat chunk bucket (142ms)',
    region: 'eu-west-1',
    timestamp: '2026-06-01T09:12:44.000Z',
  },
];

const DEFAULT_REVENUE_HISTORY: RevenueHistoryPoint[] = [
  { month: 'Mar', total: 248000, mrr: 142000, expenses: 54000, netMargin: 194000 },
  { month: 'Apr', total: 271000, mrr: 154000, expenses: 58000, netMargin: 213000 },
  { month: 'May', total: 294000, mrr: 165000, expenses: 61000, netMargin: 233000 },
  { month: 'Jun', total: 318000, mrr: 176000, expenses: 64000, netMargin: 254000 },
  { month: 'Jul', total: 335000, mrr: 185000, expenses: 68000, netMargin: 267000 },
  { month: 'Aug', total: 357000, mrr: 196000, expenses: 71000, netMargin: 286000 },
];

function normalizeFeatureToggle(raw: Partial<FeatureToggle> & { key?: string }): FeatureToggle {
  const key = typeof raw.key === 'string' && raw.key.trim() ? raw.key : 'feature_flag';
  const displayName =
    (typeof raw.name === 'string' && raw.name.trim()) ||
    (typeof raw.label === 'string' && raw.label.trim()) ||
    key;
  return {
    key,
    name: displayName,
    label: displayName,
    description: typeof raw.description === 'string' ? raw.description : '',
    category: typeof raw.category === 'string' && raw.category.trim() ? raw.category : 'general',
    enabled: Boolean(raw.enabled),
    environment: raw.environment || 'production',
    lastModifiedBy: raw.lastModifiedBy || 'System',
    lastModifiedAt: raw.lastModifiedAt || raw.updatedAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.lastModifiedAt,
  };
}

export const useSuperAdminStore = create<SuperAdminState>((set, get) => ({
  users: DEFAULT_USERS,
  gpuNodes: DEFAULT_GPU_NODES,
  featureToggles: DEFAULT_FEATURE_TOGGLES,
  healthLogs: DEFAULT_LOGS,
  systemLogs: DEFAULT_LOGS,
  isLiveSimulationActive: false,
  loading: false,

  currentMRR: 196000,
  currentARR: 2352000,
  growthRateMom: 11.4,
  revenueHistory: DEFAULT_REVENUE_HISTORY,

  ga4Credentials: null,
  ga4CredentialsLoading: false,
  ga4CredentialsError: null,

  gtmSettings: null,
  gtmSettingsLoading: false,
  gtmSettingsError: null,

  setLiveSimulationActive: (active) => set({ isLiveSimulationActive: active }),
  toggleLiveSimulation: () =>
    set((s) => ({ isLiveSimulationActive: !s.isLiveSimulationActive })),

  fetchUsers: async () => {
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const rawList = Array.isArray(json?.users)
        ? json.users
        : Array.isArray(json?.data)
        ? json.data
        : [];
      if (rawList.length === 0) return;

      const merged = new Map<string, AdminUser>();
      for (const base of get().users) {
        merged.set(base.id, base);
      }
      for (const raw of rawList as Array<Record<string, any>>) {
        const id = String(raw?.id || '');
        if (!id) continue;
        const email = String(raw?.email || `${id.slice(0, 8)}@viztr.studio`);
        const name = String(
          raw?.name ||
            raw?.full_name ||
            raw?.company ||
            email.split('@')[0] ||
            'Studio Member'
        );
        merged.set(id, {
          id,
          name,
          email,
          role: String(raw?.role || raw?.category || 'user') as UserRole,
          status: String(raw?.status || 'active') as UserStatus,
          department: String(raw?.department || raw?.category || 'Spatial Operations'),
          company: String(raw?.company || 'VizTR Studio'),
          phone: typeof raw?.phone === 'string' ? raw.phone : undefined,
          twoFactorEnabled: Boolean(raw?.two_factor_enabled ?? raw?.twoFactorEnabled ?? false),
          assignedProjectsCount: Number(raw?.assigned_projects_count ?? raw?.projectsCount ?? 0),
          lastLogin: String(raw?.last_login || raw?.updated_at || 'Recently'),
          createdAt: String(raw?.created_at || raw?.createdAt || new Date().toISOString()),
          projectsCount: Number(raw?.projects_count ?? raw?.projectsCount ?? 0),
        });
      }
      set({ users: Array.from(merged.values()) });
    } catch {
      // Keep default directory when offline or Supabase unconfigured
    }
  },

  fetchFeatureToggles: async () => {
    try {
      const res = await fetch('/api/admin/features', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const list = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.features)
        ? json.features
        : [];
      if (list.length > 0) {
        const merged = new Map<string, FeatureToggle>();
        for (const base of DEFAULT_FEATURE_TOGGLES) {
          merged.set(base.key, { ...base });
        }
        for (const item of list as Array<Partial<FeatureToggle>>) {
          const normalized = normalizeFeatureToggle(item || {});
          const existing = merged.get(normalized.key);
          merged.set(normalized.key, existing ? { ...existing, ...normalized } : normalized);
        }
        set({
          featureToggles: Array.from(merged.values()),
        });
      }
    } catch {
      // Keep default toggles when offline
    }
  },

  toggleFeature: async (key, explicit) => {
    const current = get().featureToggles.find((f) => f.key === key);
    const nextEnabled = explicit !== undefined ? explicit : !(current?.enabled ?? false);
    const now = new Date().toISOString();
    set((s) => ({
      featureToggles: s.featureToggles.map((f) =>
        f.key === key
          ? {
              ...f,
              enabled: nextEnabled,
              updatedAt: now,
              lastModifiedAt: now,
              lastModifiedBy: 'VizTR Super Admin',
            }
          : f
      ),
    }));
    try {
      const res = await fetch('/api/admin/features', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, enabled: nextEnabled }),
      });
      if (!res.ok) {
        await fetch(`/api/admin/features/${encodeURIComponent(key)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: nextEnabled }),
        });
      }
    } catch {
      // Keep optimistic toggle
    }
  },

  resetFeatureToggles: () => {
    set({
      featureToggles: DEFAULT_FEATURE_TOGGLES.map((f) => ({ ...f })),
    });
    void fetch('/api/admin/features', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    }).catch(() => {});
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

  changeUserRole: (id, role) =>
    set((s) => ({
      users: s.users.map((u) => (u.id === id ? { ...u, role } : u)),
    })),

  changeUserStatus: (id, status) =>
    set((s) => ({
      users: s.users.map((u) => (u.id === id ? { ...u, status } : u)),
    })),

  deleteUser: (id) =>
    set((s) => ({
      users: s.users.filter((u) => u.id !== id),
    })),

  addHealthLog: (log) =>
    set((s) => {
      const nextLog: SystemHealthLog = {
        ...log,
        id: `log-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
      };
      const updated = [nextLog, ...s.healthLogs].slice(0, 100);
      return { healthLogs: updated, systemLogs: updated };
    }),

  addLog: (log) => get().addHealthLog(log),

  clearLogs: () => set({ healthLogs: [], systemLogs: [] }),

  fetchGA4Credentials: async () => {
    set({ ga4CredentialsLoading: true, ga4CredentialsError: null });
    try {
      const res = await fetch('/api/admin/ga4/credentials', { cache: 'no-store' });
      if (!res.ok) {
        set({ ga4CredentialsLoading: false });
        return;
      }
      const data = await res.json();
      set({
        ga4Credentials: data?.credentials ?? data?.data ?? null,
        ga4CredentialsLoading: false,
      });
    } catch {
      set({ ga4CredentialsLoading: false, ga4CredentialsError: null });
    }
  },

  createGA4Credentials: async (input) => {
    set({ ga4CredentialsLoading: true, ga4CredentialsError: null });
    try {
      const res = await fetch('/api/admin/ga4/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || 'Failed to save GA4 credentials';
        set({ ga4CredentialsLoading: false, ga4CredentialsError: msg });
        throw new Error(msg);
      }
      set({
        ga4Credentials: data?.credentials ?? data?.data ?? null,
        ga4CredentialsLoading: false,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach GA4 credentials endpoint';
      set({ ga4CredentialsLoading: false, ga4CredentialsError: msg });
      throw err;
    }
  },

  updateGA4Credentials: async (id, updates) => {
    set({ ga4CredentialsLoading: true, ga4CredentialsError: null });
    try {
      const res = await fetch('/api/admin/ga4/credentials', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || 'Failed to update GA4 credentials';
        set({ ga4CredentialsLoading: false, ga4CredentialsError: msg });
        throw new Error(msg);
      }
      set({
        ga4Credentials: data?.credentials ?? data?.data ?? get().ga4Credentials,
        ga4CredentialsLoading: false,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach GA4 credentials endpoint';
      set({ ga4CredentialsLoading: false, ga4CredentialsError: msg });
      throw err;
    }
  },

  deleteGA4Credentials: async (id) => {
    set({ ga4CredentialsLoading: true, ga4CredentialsError: null });
    try {
      await fetch(`/api/admin/ga4/credentials?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      set({ ga4Credentials: null, ga4CredentialsLoading: false });
    } catch {
      set({ ga4CredentialsLoading: false });
    }
  },

  setActiveGA4Credentials: async (id) => {
    await get().updateGA4Credentials(id, { isActive: true });
  },

  fetchGTMSettings: async () => {
    set({ gtmSettingsLoading: true, gtmSettingsError: null });
    try {
      const res = await fetch('/api/admin/settings?scope=gtm', { cache: 'no-store' });
      if (!res.ok) {
        set({ gtmSettingsLoading: false });
        return;
      }
      const data = await res.json();
      set({
        gtmSettings: data?.settings ?? data?.data ?? null,
        gtmSettingsLoading: false,
      });
    } catch {
      set({ gtmSettingsLoading: false, gtmSettingsError: null });
    }
  },

  updateGTMSettings: async (settings) => {
    set({ gtmSettingsLoading: true, gtmSettingsError: null });
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'gtm', ...settings }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error || 'Failed to save GTM settings';
        set({
          gtmSettingsLoading: false,
          gtmSettingsError: msg,
        });
        throw new Error(msg);
      }
      set({
        gtmSettings: data?.settings ?? data?.data ?? null,
        gtmSettingsLoading: false,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach GTM settings endpoint';
      set({
        gtmSettingsLoading: false,
        gtmSettingsError: msg,
      });
      throw err;
    }
  },
}));
