'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  useSuperAdminStore,
  AdminUser,
  UserRole,
  UserStatus,
  RegionGPUNode,
  FeatureToggle,
  SystemHealthLog
} from '@/lib/super-admin-store';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import AIModelSettings from './AIModelSettings';
import GA4CredentialsTab from './GA4CredentialsTab';
import GTMSettingsTab from './GTMSettingsTab';
import DashboardPerformanceSection from '@/components/workspace/DashboardPerformanceSection';
import SuperAdminTelemetryCard from './SuperAdminTelemetryCard';
import {
  Shield,
  Users,
  TrendingUp,
  Cpu,
  SlidersHorizontal,
  Activity,
  DollarSign,
  Plus,
  Trash2,
  Edit3,
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Server,
  Layers,
  Sparkles,
  Zap,
  Globe,
  Lock,
  Unlock,
  Key,
  Mail,
  Phone,
  Building,
  HardDrive,
  Copy,
  Check,
  X,
  Sliders,
  Filter,
  BarChart3,
  Download,
  Terminal,
  Eye,
  Radio,
  ArrowUpRight,
  ArrowDownRight,
  Flame,
  Wifi,
  Power,
  RotateCw,
  FileText,
  Tag
} from 'lucide-react';

export type SuperAdminTab =
  | 'users'
  | 'analytics'
  | 'revenue'
  | 'feature-toggles'
  | 'system-health'
  | 'permissions-matrix'
  | 'model-settings'
  | 'ga4-credentials'
  | 'gtm-settings';

interface SuperAdminPanelProps {
  currentRoleView?: UserRole;
  onSwitchRoleView?: (role: UserRole) => void;
  initialTab?: SuperAdminTab;
  embedded?: boolean;
  visibleTabs?: SuperAdminTab[];
  externalSearch?: string;
}

export default function SuperAdminPanel({
  initialTab = 'users',
  embedded = false,
  visibleTabs,
  externalSearch = '',
}: SuperAdminPanelProps) {
  const { showToast } = useAppStore();
  const { toggleFeatureFlag: syncFrontendFeatureFlag } = useFrontendData();
  const superAdmin = useSuperAdminStore();

  const [activeTab, setActiveTab] = useState<SuperAdminTab>(initialTab);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [confirmResetFlags, setConfirmResetFlags] = useState(false);

  // Sync initialTab when it changes from outside
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Hydrate feature toggles and user directory from backend on mount
  useEffect(() => {
    void superAdmin.fetchFeatureToggles();
    void superAdmin.fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search & Filter States for Users
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // User Modals
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<AdminUser | null>(null);

  // New User Form State
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    role: 'user' as UserRole,
    status: 'active' as UserStatus,
    department: '3D Spatial Modeling',
    company: 'VizTR Studio Contractor',
    phone: '',
    twoFactorEnabled: false,
    assignedProjectsCount: 1,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    lastLogin: 'Never'
  });

  // Feature Toggle Filter
  const [featureSearch, setFeatureSearch] = useState('');
  const [featureCategory, setFeatureCategory] = useState<string>('ALL');

  // System Logs Filter
  const [logLevelFilter, setLogLevelFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState('');

  // GPU Bitrate & Resolution Controls State
  const [globalBitrateMbps, setGlobalBitrateMbps] = useState(25);
  const [resolutionPreset, setResolutionPreset] = useState<'1080p' | '1440p' | '4K'>('1080p');

  // Real-time platform stats from API
  const [platformStats, setPlatformStats] = useState<{
    projects: number;
    clients: number;
    experiences: number;
    assets: number;
  } | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/admin/stats');
        const data = await res.json();
        if (data.success && data.data) {
          setPlatformStats(data.data);
        }
      } catch {
        // Stats unavailable, keep null
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  // Live Telemetry Simulation Tick
  useEffect(() => {
    if (!superAdmin.isLiveSimulationActive) return;

    const interval = setInterval(() => {
      // Slightly fluctuate GPU loads & FPS
      const currentNodes = useSuperAdminStore.getState().gpuNodes;
      currentNodes.forEach((node) => {
        if (node.status === 'maintenance') return;
        const loadDelta = (Math.random() - 0.48) * 3;
        const newLoad = Math.max(15, Math.min(96, Math.round(node.loadPercentage + loadDelta)));
        const fpsVariance = (Math.random() - 0.5) * 0.4;
        const newFps = Math.min(60.0, Math.max(58.5, parseFloat((node.avgFps + fpsVariance).toFixed(1))));
        const tempVariance = (Math.random() - 0.48) * 0.8;
        const newTemp = Math.round(node.temperatureC + tempVariance);

        useSuperAdminStore.getState().updateGPULoad(node.id, {
          loadPercentage: newLoad,
          avgFps: newFps,
          temperatureC: newTemp
        });
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [superAdmin.isLiveSimulationActive]);

  // Copy helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard!`, 'success');
  };

  // Filtered Users (null-safe)
  const filteredUsers = useMemo(() => {
    const query = String(userSearch || externalSearch || '').trim().toLowerCase();
    return (superAdmin.users || []).filter((user) => {
      const matchesSearch =
        !query ||
        String(user?.name ?? '').toLowerCase().includes(query) ||
        String(user?.email ?? '').toLowerCase().includes(query) ||
        String(user?.department ?? '').toLowerCase().includes(query) ||
        String(user?.company ?? '').toLowerCase().includes(query) ||
        String(user?.role ?? '').toLowerCase().includes(query);
      const matchesRole =
        roleFilter === 'ALL' ||
        String(user?.role ?? '').toLowerCase() === String(roleFilter).toLowerCase();
      const matchesStatus =
        statusFilter === 'ALL' ||
        String(user?.status ?? '').toLowerCase() === String(statusFilter).toLowerCase();
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [superAdmin.users, userSearch, externalSearch, roleFilter, statusFilter]);

  // Filtered Feature Toggles (null-safe)
  const filteredFeatures = useMemo(() => {
    const query = String(featureSearch || externalSearch || '').trim().toLowerCase();
    return (superAdmin.featureToggles || []).filter((f) => {
      const displayName = String(f?.name ?? f?.label ?? '').toLowerCase();
      const keyStr = String(f?.key ?? '').toLowerCase();
      const descStr = String(f?.description ?? '').toLowerCase();
      const matchesSearch =
        !query ||
        displayName.includes(query) ||
        keyStr.includes(query) ||
        descStr.includes(query);
      const matchesCat = featureCategory === 'ALL' || String(f?.category ?? '') === featureCategory;
      return matchesSearch && matchesCat;
    });
  }, [superAdmin.featureToggles, featureSearch, externalSearch, featureCategory]);

  // Filtered System Logs (null-safe)
  const filteredLogs = useMemo(() => {
    const query = String(logSearch || externalSearch || '').trim().toLowerCase();
    const logs = superAdmin.systemLogs || superAdmin.healthLogs || [];
    return logs.filter((log) => {
      const matchesLevel =
        logLevelFilter === 'ALL' ||
        String(log?.level ?? '').toLowerCase() === String(logLevelFilter).toLowerCase();
      const matchesSearch =
        !query ||
        String(log?.message ?? '').toLowerCase().includes(query) ||
        String(log?.service ?? '').toLowerCase().includes(query) ||
        String(log?.details ?? '').toLowerCase().includes(query);
      return matchesLevel && matchesSearch;
    });
  }, [superAdmin.systemLogs, superAdmin.healthLogs, logLevelFilter, logSearch, externalSearch]);

  // Handle Add User
  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.name || !newUserForm.email) {
      showToast('Name and Email are required.', 'error');
      return;
    }
    superAdmin.addUser(newUserForm);
    showToast(`Created user ${newUserForm.name} with role [${newUserForm.role}].`, 'success');
    setIsAddUserModalOpen(false);
    setNewUserForm({
      name: '',
      email: '',
      role: 'user',
      status: 'active',
      department: '3D Spatial Modeling',
      company: 'VizTR Studio Contractor',
      phone: '',
      twoFactorEnabled: false,
      assignedProjectsCount: 1,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      lastLogin: 'Never'
    });
  };

  // Handle Edit User
  const handleSaveEditedUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToEdit) return;
    superAdmin.updateUser(userToEdit.id, userToEdit);
    showToast(`Updated user ${userToEdit.name}.`, 'success');
    setIsEditUserModalOpen(false);
    setUserToEdit(null);
  };

  // Quick Role Change
  const handleRoleQuickChange = (userId: string, newRole: UserRole) => {
    superAdmin.changeUserRole(userId, newRole);
    showToast(`Updated user role to [${newRole}].`, 'success');
  };

  // Helper badge for role (VizTR Obsidian Charcoal & Cyan theme)
  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'super_admin':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#dbfcff]/10 text-[#dbfcff] border border-[#dbfcff]/30">
            <Shield className="w-3 h-3 text-[#dbfcff]" />
            SUPER ADMIN
          </span>
        );
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#63D7E8]/10 text-[#63D7E8] border border-[#63D7E8]/30">
            <Zap className="w-3 h-3 text-[#63D7E8]" />
            STUDIO ADMIN
          </span>
        );
      case 'user':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-sky-500/10 text-sky-300 border border-sky-500/30">
            <Users className="w-3 h-3 text-sky-300" />
            3D ARTIST / USER
          </span>
        );
      case 'client':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
            <Building className="w-3 h-3 text-amber-300" />
            VIP CLIENT
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#131314] text-[#A1A1AA] border border-[#353436]">
            {String(role || 'member').toUpperCase()}
          </span>
        );
    }
  };

  const getStatusBadge = (status: UserStatus) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Active
          </span>
        );
      case 'invited':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
            <Clock className="w-3 h-3" />
            Invite Pending
          </span>
        );
      case 'suspended':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <X className="w-3 h-3" />
            Suspended
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#131314] text-[#A1A1AA] border border-[#353436]">
            Inactive
          </span>
        );
    }
  };

  const allTabs: Array<{
    id: SuperAdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'users', label: 'Admins & Users', icon: Users, count: superAdmin.users.length },
    { id: 'analytics', label: 'System Analytics', icon: BarChart3 },
    { id: 'revenue', label: 'Revenue & MRR', icon: DollarSign },
    { id: 'feature-toggles', label: 'Feature Switchboard', icon: SlidersHorizontal, count: superAdmin.featureToggles.length },
    { id: 'system-health', label: 'System Health & Logs', icon: Activity, count: superAdmin.systemLogs.length },
    { id: 'permissions-matrix', label: 'RBAC Matrix', icon: Lock },
    { id: 'model-settings', label: 'AI Models', icon: Zap },
    { id: 'ga4-credentials', label: 'GA4 Credentials', icon: Key, count: superAdmin.ga4Credentials ? 1 : 0 },
    { id: 'gtm-settings', label: 'Tag Manager', icon: Tag, count: superAdmin.gtmSettings?.enabled ? 1 : 0 },
  ];

  const tabsToRender = visibleTabs
    ? allTabs.filter((t) => visibleTabs.includes(t.id))
    : allTabs;

  return (
    <div className="space-y-6" id="super-admin-panel-root">
      {/* 1. CLEAN SUPER ADMIN HEADER (NO DUPLICATE PERSONA SWITCHER) */}
      {!embedded && (
        <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-8 h-8 rounded-lg bg-[#131314] border border-[#dbfcff]/30 flex items-center justify-center text-[#dbfcff]">
                  <Shield className="w-4 h-4" />
                </div>
                <h2 className="text-lg sm:text-xl font-bold font-display text-white tracking-tight">
                  Super Admin Governance &amp; Infrastructure
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#dbfcff]/10 border border-[#dbfcff]/30 text-[#dbfcff] text-[10px] font-mono font-semibold uppercase tracking-wider">
                  Full Authority
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] max-w-3xl">
                Central console for team RBAC governance, recurring revenue telemetry, unified feature switchboard, and diagnostic health.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  superAdmin.toggleLiveSimulation();
                  showToast(
                    superAdmin.isLiveSimulationActive
                      ? 'Paused live GPU telemetry simulation'
                      : 'Resumed real-time GPU telemetry simulation',
                    'info'
                  );
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  superAdmin.isLiveSimulationActive
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#131314] border-[#353436] text-[#A1A1AA] hover:text-white'
                }`}
                title="Toggle simulated telemetry data feed"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    superAdmin.isLiveSimulationActive ? 'bg-emerald-400' : 'bg-[#71717A]'
                  }`}
                />
                <span>{superAdmin.isLiveSimulationActive ? 'Live Telemetry ON' : 'Telemetry Paused'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SUB-NAVIGATION TABS (ONLY WHEN MULTIPLE TABS ARE VISIBLE) */}
      {tabsToRender.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#353436]">
          {tabsToRender.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer border ${
                  isActive
                    ? 'bg-[#dbfcff] text-[#131314] border-[#dbfcff]'
                    : 'bg-[#201f20] text-[#A1A1AA] hover:text-white hover:bg-[#131314] border-[#353436]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      isActive ? 'bg-[#131314]/15 text-[#131314]' : 'bg-[#131314] text-[#A1A1AA]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. TAB CONTENT VIEWS */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeInOut' }}
        >
      {/* ============================================================ */}
      {/* TAB 1: MANAGE ADMINS & USERS                                 */}
      {/* ============================================================ */}
      {activeTab === 'users' && (
        <div className="space-y-6" id="super-admin-users-tab">
          {/* Top Filter and Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-[#201f20] border border-[#353436]">
            <div className="flex items-center gap-2.5 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="text"
                  placeholder="Search users by name, email, department, company..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff] font-mono"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Role filter */}
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs text-[#e5e2e3] font-mono focus:outline-none focus:border-[#dbfcff] cursor-pointer"
              >
                <option value="ALL">All Roles ({superAdmin.users.length})</option>
                <option value="super_admin">Super Admins</option>
                <option value="admin">Studio Admins</option>
                <option value="user">3D Artists / Users</option>
                <option value="client">VIP Clients</option>
              </select>

              {/* Status filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs text-[#e5e2e3] font-mono focus:outline-none focus:border-[#dbfcff] cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="suspended">Suspended</option>
              </select>

              {/* Add User Button */}
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-[#dbfcff] hover:bg-[#63D7E8] text-[#131314] text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Admin / User</span>
              </button>
            </div>
          </div>

          {/* User Table */}
          <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#353436] bg-[#131314] text-[#A1A1AA] font-mono text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4 font-bold">User Identity</th>
                    <th className="py-3 px-4 font-bold">Role & Authority</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold">Department / Organization</th>
                    <th className="py-3 px-4 font-bold">2FA</th>
                    <th className="py-3 px-4 font-bold">Assigned</th>
                    <th className="py-3 px-4 font-bold">Last Activity</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#353436]/60">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-[#71717A] font-mono">
                        No users or administrators found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr
                        key={user.id}
                        className="hover:bg-[#353436]/40 transition-colors group"
                      >
                        {/* User Identity */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-9 h-9 rounded-md overflow-hidden border border-[#3F3F46] shrink-0">
                              <Image
                                src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                                alt={user.name}
                                fill
                                className="object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <div className="font-bold text-white font-display flex items-center gap-1.5">
                                <span>{user.name}</span>
                                {user.role === 'super_admin' && (
                                  <Shield className="w-3.5 h-3.5 text-[#dbfcff] inline" />
                                )}
                              </div>
                              <div className="text-[11px] text-[#A1A1AA] font-mono flex items-center gap-1">
                                <span>{user.email}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(user.email, 'email')}
                                  className="opacity-0 group-hover:opacity-100 hover:text-white transition-opacity cursor-pointer"
                                  title="Copy Email"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Role Selector */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            {getRoleBadge(user.role)}
                            {/* Inline Role Quick Switch */}
                            <div className="pt-1">
                              <select
                                value={user.role ?? 'user'}
                                onChange={(e) => handleRoleQuickChange(user.id, e.target.value as UserRole)}
                                className="text-[10px] font-mono bg-[#131314] border border-[#353436] rounded px-1.5 py-0.5 text-[#e5e2e3] focus:outline-none focus:border-[#dbfcff] cursor-pointer"
                                title="Change User Role"
                              >
                                <option value="super_admin">Promote: SUPER_ADMIN</option>
                                <option value="admin">Set: STUDIO ADMIN</option>
                                <option value="user">Set: 3D ARTIST</option>
                                <option value="client">Set: VIP CLIENT</option>
                              </select>
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          {getStatusBadge(user.status)}
                        </td>

                        {/* Department / Org */}
                        <td className="py-3.5 px-4 font-mono text-zinc-300">
                          <div>{user.department}</div>
                          {user.company && (
                            <div className="text-[10px] text-[#71717A]">{user.company}</div>
                          )}
                        </td>

                        {/* 2FA */}
                        <td className="py-3.5 px-4">
                          {user.twoFactorEnabled ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              2FA Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#71717A]">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Disabled
                            </span>
                          )}
                        </td>

                        {/* Assigned Projects */}
                        <td className="py-3.5 px-4 font-mono text-zinc-300">
                          <span className="px-2 py-0.5 rounded bg-[#353436] text-white font-bold">
                            {user.assignedProjectsCount} projects
                          </span>
                        </td>

                        {/* Last Activity */}
                        <td className="py-3.5 px-4 font-mono text-[#71717A]">
                          {user.lastLogin}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setUserToEdit({ ...user });
                                setIsEditUserModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-[#353436]/70 hover:bg-[#353436] border border-[#3F3F46] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                              title="Edit User Profile & Permissions"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                const newStatus: UserStatus = user.status === 'suspended' ? 'active' : 'suspended';
                                superAdmin.changeUserStatus(user.id, newStatus);
                                showToast(
                                  `User ${user.name} is now [${newStatus.toUpperCase()}].`,
                                  newStatus === 'active' ? 'success' : 'info'
                                );
                              }}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                user.status === 'suspended'
                                  ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400 hover:bg-emerald-900/80'
                                  : 'bg-amber-950/60 border-amber-800 text-amber-400 hover:bg-amber-900/80'
                              }`}
                              title={user.status === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
                            >
                              {user.status === 'suspended' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            </button>

                            {confirmDeleteUserId === user.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    superAdmin.deleteUser(user.id);
                                    setConfirmDeleteUserId(null);
                                    showToast(`Removed user ${user.name}.`, 'info');
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-mono font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2 py-1 rounded bg-[#353436] text-[#A1A1AA] hover:text-white text-[10px] font-mono cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(user.id)}
                                className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 transition-colors cursor-pointer"
                                title="Delete User"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer Count */}
            <div className="p-3.5 bg-[#131314] border-t border-[#353436] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A1A1AA]">
              <div className="tabular-nums">
                Showing {filteredUsers.length} of {superAdmin.users.length} registered accounts
              </div>
              <div className="flex items-center gap-4 flex-wrap tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#dbfcff]" />
                  Super Admins: {superAdmin.users.filter((u) => u.role === 'super_admin').length}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#63D7E8]" />
                  Admins: {superAdmin.users.filter((u) => u.role === 'admin').length}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                  Artists: {superAdmin.users.filter((u) => u.role === 'user').length}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Clients: {superAdmin.users.filter((u) => u.role === 'client').length}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: SYSTEM ANALYTICS & PROJECT METRICS                   */}
      {/* ============================================================ */}
      {activeTab === 'analytics' && (
        <div className="space-y-6" id="super-admin-analytics-tab">
          <SuperAdminTelemetryCard />
          <DashboardPerformanceSection />
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Total Platform Users</span>
                <Users className="w-4 h-4 text-purple-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white" suppressHydrationWarning>
                  {platformStats ? platformStats.clients.toLocaleString('en-US') : '—'}
                </span>
                {platformStats && (
                  <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                    <ArrowUpRight className="w-3.5 h-3.5" /> Live
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">
                {platformStats ? `${platformStats.clients} registered clients` : 'Loading from Supabase...'}
              </p>
            </div>
          </div>


            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Experiences</span>
                <Cpu className="w-4 h-4 text-sky-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white" suppressHydrationWarning>
                  {platformStats ? platformStats.experiences.toLocaleString('en-US') : '—'}
                </span>
                {platformStats && (
                  <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                    <ArrowUpRight className="w-3.5 h-3.5" /> Live
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">
                {platformStats ? `${platformStats.experiences} configured experiences` : 'Loading from Supabase...'}
              </p>
            </div>

            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Assets & Models</span>
                <HardDrive className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white" suppressHydrationWarning>
                  {platformStats ? platformStats.assets.toLocaleString('en-US') : '—'}
                </span>
                {platformStats && (
                  <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                    <ArrowUpRight className="w-3.5 h-3.5" /> Live
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">
                {platformStats ? `${platformStats.assets} production assets` : 'Loading from Supabase...'}
              </p>
            </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visualizer 1: Project Type Breakdown */}
            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-display text-white">Project Category Distribution</h3>
                  <p className="text-xs text-[#A1A1AA]">Live commissions divided by spatial format</p>
                </div>
                <span className="text-xs font-mono text-[#dbfcff] font-bold">Active 2025 Fleet</span>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  { name: 'VizSplat (Gaussian Splatting) & Spatial Captures', count: 78, pct: 36, color: 'bg-purple-500' },
                  { name: 'Still Renders (Exterior & Interior) & Walkthroughs', count: 64, pct: 30, color: 'bg-[#dbfcff]' },
                  { name: 'WebXR, WebAR & Virtual Reality Experiences', count: 46, pct: 21, color: 'bg-sky-500' },
                  { name: '360° Virtual Tours (Marzipano & Pano2VR)', count: 28, pct: 13, color: 'bg-amber-500' },
                ].map((item) => (
                  <div key={item.name} className="space-y-1.5 font-mono text-xs">
                    <div className="flex items-center justify-between text-zinc-300">
                      <span>{item.name}</span>
                      <span className="font-bold text-white">
                        {item.count} projects ({item.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#353436] overflow-hidden">
                      <div
                        className={`h-full ${item.color} rounded-full transition-all duration-500`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Visualizer 2: Average Turnaround & Velocity */}
            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-display text-white">Studio Pipeline Velocity</h3>
                  <p className="text-xs text-[#A1A1AA]">Average stage progression and client approval speed</p>
                </div>
                <span className="text-xs font-mono text-purple-400 font-bold">SLA Tracker</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                  <div className="text-[10px] font-mono text-[#A1A1AA] uppercase">Average Turnaround</div>
                  <div className="text-xl font-bold font-display text-white">8.4 Days</div>
                  <div className="text-[10px] text-emerald-400 font-mono">-2.1 days vs 2024</div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                  <div className="text-[10px] font-mono text-[#A1A1AA] uppercase">Milestone Approval Speed</div>
                  <div className="text-xl font-bold font-display text-white">4.2 Hours</div>
                  <div className="text-[10px] text-emerald-400 font-mono">Fast-tracked VIP portal</div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                  <div className="text-[10px] font-mono text-[#A1A1AA] uppercase">Mesh Draco Compression</div>
                  <div className="text-xl font-bold font-display text-white">74.6% Avg</div>
                  <div className="text-[10px] text-sky-400 font-mono">1.2 GB saves daily</div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                  <div className="text-[10px] font-mono text-[#A1A1AA] uppercase">Client Retention Rate</div>
                  <div className="text-xl font-bold font-display text-white">96.8%</div>
                  <div className="text-[10px] text-purple-400 font-mono">Enterprise repeat studio</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: REVENUE TRACKING & MONTHLY RECURRING REVENUE (MRR)   */}
      {/* ============================================================ */}
      {activeTab === 'revenue' && (
        <div className="space-y-6" id="super-admin-revenue-tab">
          {/* Top Revenue Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-lg bg-gradient-to-br from-emerald-950/40 via-[#201f20] to-[#131314] border border-emerald-800/40 space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Monthly Recurring (MRR)</span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white" suppressHydrationWarning>
                  ${superAdmin.currentMRR.toLocaleString('en-US')}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3.5 h-3.5" /> +{superAdmin.growthRateMom}%
                </span>
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">Retainer studios & GPU hosting</p>
            </div>

            <div className="p-5 rounded-lg bg-gradient-to-br from-purple-950/40 via-[#201f20] to-[#131314] border border-purple-800/40 space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Annual Run Rate (ARR)</span>
                <TrendingUp className="w-4 h-4 text-purple-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white">
                  ${(superAdmin.currentARR / 1000000).toFixed(2)}M
                </span>
                <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3.5 h-3.5" /> Proj. $2.4M
                </span>
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">12-month forward projection</p>
            </div>

            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">August Total Gross</span>
                <BarChart3 className="w-4 h-4 text-sky-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white">$357,000</span>
                <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                  <ArrowUpRight className="w-3.5 h-3.5" /> +14.1%
                </span>
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">Commissions + Subscriptions</p>
            </div>

            <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-2">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-xs font-mono uppercase tracking-wider font-bold">Net Operating Margin</span>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold font-display text-white">80.1%</span>
                <span className="text-xs font-mono font-bold text-emerald-400 flex items-center">
                  +$286,000 Net
                </span>
              </div>
              <p className="text-[11px] text-[#71717A] font-mono">After GPU cluster & cloud egress</p>
            </div>
          </div>

          {/* Interactive Historical Revenue Trend Chart (SVG / Bar) */}
          <div className="p-5 rounded-lg bg-[#201f20] border border-[#353436] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold font-display text-white">Monthly Revenue & MRR Growth Trajectory</h3>
                <p className="text-xs text-[#A1A1AA]">Historical breakdown of MRR vs. one-off bespoke commissions vs. expenses</p>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500" /> Total Revenue
                </span>
                <span className="flex items-center gap-1.5 text-purple-400">
                  <span className="w-3 h-3 rounded-sm bg-purple-500" /> MRR Retainers
                </span>
                <span className="flex items-center gap-1.5 text-rose-400">
                  <span className="w-3 h-3 rounded-sm bg-rose-500/80" /> Cloud Expenses
                </span>
              </div>
            </div>

            {/* Bar Visualizer */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {superAdmin.revenueHistory.map((metric) => {
                const maxTotal = 400000;
                const totalHeightPct = Math.min(100, Math.round((metric.total / maxTotal) * 100));
                const mrrHeightPct = Math.min(100, Math.round((metric.mrr / maxTotal) * 100));
                const expenseHeightPct = Math.min(100, Math.round((metric.expenses / maxTotal) * 100));

                return (
                  <div
                    key={metric.month}
                    className="p-3 rounded-lg bg-[#131314] border border-[#353436] hover:border-purple-500/50 transition-all flex flex-col justify-between group"
                  >
                    <div className="text-center font-mono space-y-1">
                      <div className="text-xs font-bold text-white">{metric.month}</div>
                      <div className="text-[10px] text-emerald-400 font-bold">${(metric.total / 1000).toFixed(0)}k Gross</div>
                    </div>

                    {/* Bars */}
                    <div className="h-40 flex items-end justify-center gap-1.5 py-2 border-b border-[#353436]">
                      {/* Total Bar */}
                      <div className="w-4 bg-[#353436] rounded-t relative h-full flex items-end">
                        <div
                          className="w-full bg-emerald-500 rounded-t group-hover:bg-emerald-400 transition-all"
                          style={{ height: `${totalHeightPct}%` }}
                          title={`Total: $${metric.total.toLocaleString('en-US')}`}
                        />
                      </div>

                      {/* MRR Bar */}
                      <div className="w-4 bg-[#353436] rounded-t relative h-full flex items-end">
                        <div
                          className="w-full bg-purple-500 rounded-t group-hover:bg-purple-400 transition-all"
                          style={{ height: `${mrrHeightPct}%` }}
                          title={`MRR: $${metric.mrr.toLocaleString('en-US')}`}
                        />
                      </div>

                      {/* Expense Bar */}
                      <div className="w-2.5 bg-[#353436] rounded-t relative h-full flex items-end">
                        <div
                          className="w-full bg-rose-500/80 rounded-t group-hover:bg-rose-400 transition-all"
                          style={{ height: `${expenseHeightPct}%` }}
                          title={`Expenses: $${metric.expenses.toLocaleString('en-US')}`}
                        />
                      </div>
                    </div>

                    <div className="pt-2 text-center text-[10px] font-mono space-y-0.5">
                      <div className="text-[#A1A1AA]">Net Margin:</div>
                      <div className="text-white font-bold">${(metric.netMargin / 1000).toFixed(0)}k</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Invoices Ledger */}
          <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden">
            <div className="p-4 bg-[#131314] border-b border-[#353436] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-mono font-bold uppercase text-white tracking-wider">
                  Recent High-Value Studio Invoices
                </h4>
              </div>
              <span className="text-[11px] font-mono text-[#A1A1AA]">Stripe & Wire Auto-Reconciled</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#353436] bg-[#131314] text-[#71717A] text-[10px] uppercase">
                    <th className="py-2.5 px-4">Invoice #</th>
                    <th className="py-2.5 px-4">Client Organization</th>
                    <th className="py-2.5 px-4">Project / Milestone</th>
                    <th className="py-2.5 px-4">Amount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#353436]/50">
                  {[
                    { id: 'INV-2025-0891', client: 'Vance Luxury Towers LLC (Dubai)', project: 'The Apex Tower (Stage 4)', amount: '$28,500.00', status: 'PAID', date: 'Aug 26, 2025' },
                    { id: 'INV-2025-0890', client: 'Nordic Monolith Architects (Stockholm)', project: 'Nordic Monolith (Retainer)', amount: '$14,200.00', status: 'PAID', date: 'Aug 24, 2025' },
                    { id: 'INV-2025-0889', client: 'Solarium Holdings (London)', project: 'VR Penthouse Experience', amount: '$36,000.00', status: 'PENDING', date: 'Aug 22, 2025' },
                    { id: 'INV-2025-0888', client: 'Tokyo Waterfront Urban Development', project: 'VizSplat & WebXR Waterfront Masterplan', amount: '$18,500.00', status: 'PAID', date: 'Aug 19, 2025' },
                  ].map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#353436]/30">
                      <td className="py-3 px-4 font-bold text-purple-400">{inv.id}</td>
                      <td className="py-3 px-4 text-white font-sans font-medium">{inv.client}</td>
                      <td className="py-3 px-4 text-[#A1A1AA]">{inv.project}</td>
                      <td className="py-3 px-4 font-bold text-white">{inv.amount}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => showToast(`Generated PDF receipt for ${inv.id}`, 'success')}
                          className="px-2.5 py-1 rounded bg-[#353436] hover:bg-[#3F3F46] text-white text-[11px] font-mono transition-colors cursor-pointer"
                        >
                          PDF Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 4: FEATURE TOGGLES SWITCHBOARD                           */}
      {/* ============================================================ */}
      {activeTab === 'feature-toggles' && (
        <div className="space-y-6" id="super-admin-toggles-tab">
          {/* Top Filter and Info Bar */}
          <div className="p-4 rounded-lg bg-[#201f20] border border-[#353436] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="text"
                  placeholder="Filter feature flags & kill-switches..."
                  value={featureSearch}
                  onChange={(e) => setFeatureSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff] font-mono"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={featureCategory}
                onChange={(e) => setFeatureCategory(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-xs text-[#e5e2e3] font-mono focus:outline-none focus:border-[#dbfcff] cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="xr">Spatial WebXR &amp; AR</option>
                <option value="rendering">Studio Rendering &amp; VizSplat</option>
                <option value="storage">Multi-Cloud Storage</option>
                <option value="security">Security &amp; 2FA</option>
                <option value="communications">Communications</option>
                <option value="core">Core Platform</option>
              </select>

              {confirmResetFlags ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      superAdmin.resetFeatureToggles();
                      setConfirmResetFlags(false);
                      showToast('Reset all feature toggles to factory state.', 'info');
                    }}
                    className="px-3 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetFlags(false)}
                    className="px-2.5 py-2 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white text-xs font-mono cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetFlags(true)}
                  className="px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff]/40 text-[#A1A1AA] hover:text-white text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              )}
            </div>
          </div>

          {/* Toggle Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFeatures.map((toggle) => (
              <div
                key={toggle.key}
                className={`p-5 rounded-lg border transition-colors space-y-3 flex flex-col justify-between ${
                  toggle.enabled
                    ? 'bg-[#201f20] border-[#353436] hover:border-[#dbfcff]/40'
                    : 'bg-[#131314] border-[#353436]/80 opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-white text-sm font-display">
                          {toggle.name || toggle.label || toggle.key}
                        </h4>
                        <span className="px-2 py-0.5 rounded text-[9px] font-mono uppercase bg-[#131314] border border-[#353436] text-[#A1A1AA]">
                          {toggle.category || 'general'}
                        </span>
                      </div>
                      <p className="text-xs text-[#A1A1AA] leading-relaxed">
                        {toggle.description || 'No description configured.'}
                      </p>
                    </div>

                    {/* Master Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={toggle.enabled}
                      onClick={() => {
                        const next = !toggle.enabled;
                        void superAdmin.toggleFeature(toggle.key, next);
                        syncFrontendFeatureFlag(toggle.key);
                        showToast(
                          `${toggle.name || toggle.label || toggle.key} is now ${next ? 'ENABLED' : 'DISABLED'}.`,
                          next ? 'success' : 'info'
                        );
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-md border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        toggle.enabled ? 'bg-[#63D7E8]' : 'bg-[#353436]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-md bg-[#131314] shadow transition duration-200 ease-in-out ${
                          toggle.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#131314] border border-[#353436] font-mono text-[10px] text-[#71717A] flex items-center justify-between">
                    <span className="text-[#dbfcff] font-semibold">{toggle.key}</span>
                    <span>Env: {toggle.environment || 'production'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#353436] flex items-center justify-between text-[10px] font-mono text-[#71717A]">
                  <div>Modified by {toggle.lastModifiedBy || 'System'}</div>
                  <div className="tabular-nums">
                    {toggle.lastModifiedAt || toggle.updatedAt
                      ? new Date(toggle.lastModifiedAt || toggle.updatedAt || '').toLocaleDateString()
                      : '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 6: GLOBAL SYSTEM HEALTH & LIVE ERROR LOGS                */}
      {/* ============================================================ */}
      {activeTab === 'system-health' && (
        <div className="space-y-6" id="super-admin-health-tab">
          {/* Subsystem Health Status Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { service: 'PostgreSQL DB', status: 'Operational', ping: '12ms' },
              { service: 'Firebase Auth', status: 'Operational', ping: '24ms' },
              { service: 'Google Meet Fleet', status: 'Operational', ping: '38ms' },
              { service: 'AWS S3 & Cloudflare', status: 'Operational', ping: '16ms' },
              { service: 'TURN Signaling', status: 'Operational', ping: '19ms' },
              { service: 'Gemini AI Vision', status: 'Operational', ping: '140ms' },
            ].map((sub) => (
              <div key={sub.service} className="p-3.5 rounded-lg bg-[#201f20] border border-[#353436] space-y-1.5 font-mono">
                <div className="flex items-center justify-between">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="text-[10px] text-[#71717A] tabular-nums">{sub.ping}</span>
                </div>
                <div className="text-xs font-bold text-white truncate">{sub.service}</div>
                <div className="text-[10px] text-emerald-400 font-semibold">{sub.status}</div>
              </div>
            ))}
          </div>

          {/* Diagnostic Log Console */}
          <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden space-y-0">
            {/* Terminal Header */}
            <div className="p-4 bg-[#131314] border-b border-[#353436] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-4 h-4 text-[#dbfcff]" />
                <h4 className="text-xs font-mono font-bold uppercase text-white tracking-wider">
                  Live Global Diagnostic &amp; Telemetry Stream
                </h4>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-semibold">
                  ACTIVE
                </span>
              </div>

              {/* Filter & Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#71717A]" />
                  <input
                    type="text"
                    placeholder="Search logs..."
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs text-white placeholder-[#71717A] focus:outline-none focus:border-purple-500 font-mono w-40"
                  />
                </div>

                <select
                  value={logLevelFilter}
                  onChange={(e) => setLogLevelFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs text-zinc-300 font-mono focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Levels</option>
                  <option value="info">INFO</option>
                  <option value="warn">WARN</option>
                  <option value="error">ERROR</option>
                  <option value="critical">CRITICAL</option>
                </select>

                <button
                  onClick={() => {
                    superAdmin.addLog({
                      level: 'warn',
                      service: 'ManualHealthCheck',
                      message: `Super Admin triggered simulated diagnostic ping to cluster. All nodes responsive.`
                    });
                    showToast('Dispatched manual health check ping.', 'info');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#353436] hover:bg-[#3F3F46] text-white text-xs font-mono transition-colors cursor-pointer"
                >
                  Ping Diagnostic
                </button>

                <button
                  onClick={() => {
                    superAdmin.clearLogs();
                    showToast('Cleared diagnostic logs.', 'info');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-mono transition-colors cursor-pointer"
                >
                  Clear Logs
                </button>
              </div>
            </div>

            {/* Log Stream Viewer */}
            <div className="p-4 max-h-96 overflow-y-auto space-y-2 font-mono text-xs divide-y divide-[#353436]/40 scrollbar-thin">
              {filteredLogs.length === 0 ? (
                <div className="py-8 text-center text-[#71717A]">
                  No log entries matching the current filter.
                </div>
              ) : (
                filteredLogs.map((log) => {
                  const isErr = log.level === 'error' || log.level === 'critical';
                  const isWarn = log.level === 'warn';

                  return (
                    <div key={log.id} className="pt-2 flex items-start gap-3 group">
                      <span className="text-[#71717A] text-[11px] shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>

                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 uppercase ${
                          log.level === 'critical'
                            ? 'bg-rose-600 text-white'
                            : isErr
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                            : isWarn
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                            : 'bg-sky-500/20 text-sky-400 border border-sky-500/40'
                        }`}
                      >
                        {log.level}
                      </span>

                      <span className="text-[#dbfcff] font-semibold shrink-0">[{log.service}]</span>

                      <div className="flex-1 text-zinc-200">
                        <span>{log.message}</span>
                        {log.details && (
                          <div className="text-[11px] text-[#A1A1AA] mt-0.5">{log.details}</div>
                        )}
                      </div>

                      {log.region && (
                        <span className="text-[10px] text-[#71717A] shrink-0 font-mono">
                          {log.region}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 7: RBAC PERMISSIONS MATRIX                              */}
      {/* ============================================================ */}
      {activeTab === 'permissions-matrix' && (
        <div className="space-y-6" id="super-admin-matrix-tab">
          <div className="p-4 rounded-lg bg-[#201f20] border border-[#353436]">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold font-display text-white">
                Role-Based Access Control (RBAC) Governance Matrix
              </h3>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Granular breakdown of system actions allowed across Super Admin, Studio Admin, 3D Artist, and VIP Client accounts.
            </p>
          </div>

          <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#353436] bg-[#131314] text-[#A1A1AA] uppercase text-[11px]">
                    <th className="py-3 px-4 font-bold">System Capability / Action</th>
                    <th className="py-3 px-4 font-bold text-center text-purple-400">Super Admin</th>
                    <th className="py-3 px-4 font-bold text-center text-[#dbfcff]">Studio Admin</th>
                    <th className="py-3 px-4 font-bold text-center text-sky-400">3D Artist</th>
                    <th className="py-3 px-4 font-bold text-center text-amber-400">VIP Client</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#353436]/60 text-zinc-300">
                  {[
                    { action: 'Manage Super Admins & Demote Roles', superAdmin: true, admin: false, artist: false, client: false },
                    { action: 'Configure Global Feature Toggles & Switchboard', superAdmin: true, admin: false, artist: false, client: false },
                    { action: 'Manage XR World Runtimes & Storage Quotas', superAdmin: true, admin: false, artist: false, client: false },
                    { action: 'View Full Revenue, MRR & Financial Ledgers', superAdmin: true, admin: false, artist: false, client: false },
                    { action: 'Full CMS Editing (Pages, Blogs, SEO, Theme)', superAdmin: true, admin: true, artist: false, client: false },
                    { action: 'Create New Projects & Assign Team Members', superAdmin: true, admin: true, artist: false, client: false },
                    { action: 'Upload & Optimize 3D Assets (Draco GLB)', superAdmin: true, admin: true, artist: true, client: false },
                    { action: 'Log Hours & Update Stage Task Status', superAdmin: true, admin: true, artist: true, client: false },
                    { action: 'View Assigned Project Pipelines & 360 Tours', superAdmin: true, admin: true, artist: true, client: true },
                    { action: 'Download Final 8K Master Deliverables & Invoices', superAdmin: true, admin: true, artist: true, client: true },
                  ].map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#353436]/40 transition-colors">
                      <td className="py-3 px-4 font-sans font-medium text-white">{row.action}</td>
                      <td className="py-3 px-4 text-center">
                        {row.superAdmin ? (
                          <Check className="w-4 h-4 text-purple-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-[#71717A] mx-auto" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {row.admin ? (
                          <Check className="w-4 h-4 text-[#dbfcff] mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-[#71717A] mx-auto" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {row.artist ? (
                          <Check className="w-4 h-4 text-sky-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-[#71717A] mx-auto" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {row.client ? (
                          <Check className="w-4 h-4 text-amber-400 mx-auto" />
                        ) : (
                          <X className="w-4 h-4 text-[#71717A] mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
)}

      {activeTab === 'model-settings' && (
        <div className="space-y-6" id="super-admin-model-settings-tab">
          <AIModelSettings />
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 9: GA4 CREDENTIALS MANAGEMENT                            */}
      {/* ============================================================ */}
      {activeTab === 'ga4-credentials' && (
        <div className="space-y-6" id="super-admin-ga4-credentials-tab">
          <GA4CredentialsTab 
            credentials={superAdmin.ga4Credentials}
            loading={superAdmin.ga4CredentialsLoading}
            error={superAdmin.ga4CredentialsError}
            onFetch={superAdmin.fetchGA4Credentials}
            onCreate={superAdmin.createGA4Credentials}
            onUpdate={superAdmin.updateGA4Credentials}
            onDelete={superAdmin.deleteGA4Credentials}
            onSetActive={superAdmin.setActiveGA4Credentials}
          />
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 10: GOOGLE TAG MANAGER SETTINGS                          */}
      {/* ============================================================ */}
      {activeTab === 'gtm-settings' && (
        <div className="space-y-6" id="super-admin-gtm-settings-tab">
          <GTMSettingsTab
            settings={superAdmin.gtmSettings}
            loading={superAdmin.gtmSettingsLoading}
            error={superAdmin.gtmSettingsError}
            onSave={superAdmin.updateGTMSettings}
            onRefresh={superAdmin.fetchGTMSettings}
          />
        </div>
      )}
        </motion.div>
      </AnimatePresence>

      {/* ============================================================ */}
      {/* MODAL: ADD NEW ADMIN / USER                               */}
      {/* ============================================================ */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-lg bg-[#201f20] border border-[#353436] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#353436] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#131314] border border-[#dbfcff]/30 text-[#dbfcff] flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold font-display text-white">
                  Add New Administrator or User
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs font-mono">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Liam Sterling"
                  value={newUserForm.name ?? ''}
                  onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div>
                <label className="block text-[#A1A1AA] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. liam.sterling@viztr.studio"
                  value={newUserForm.email ?? ''}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Role Assignment *</label>
                  <select
                    value={newUserForm.role ?? 'user'}
                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff] cursor-pointer"
                  >
                    <option value="super_admin">SUPER_ADMIN (Root Access)</option>
                    <option value="admin">ADMIN (Studio Operations)</option>
                    <option value="user">USER (3D Artist / Team)</option>
                    <option value="client">CLIENT (External VIP)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#A1A1AA] mb-1">Account Status</label>
                  <select
                    value={newUserForm.status ?? 'active'}
                    onChange={(e) => setNewUserForm({ ...newUserForm, status: e.target.value as UserStatus })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff] cursor-pointer"
                  >
                    <option value="active">Active (Immediate Login)</option>
                    <option value="invited">Invited (Send Email Link)</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Department</label>
                  <input
                    type="text"
                    value={newUserForm.department ?? ''}
                    onChange={(e) => setNewUserForm({ ...newUserForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Company / Studio</label>
                  <input
                    type="text"
                    value={newUserForm.company ?? ''}
                    onChange={(e) => setNewUserForm({ ...newUserForm, company: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-[#A1A1AA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(newUserForm.twoFactorEnabled)}
                    onChange={(e) => setNewUserForm({ ...newUserForm, twoFactorEnabled: e.target.checked })}
                    className="rounded accent-[#63D7E8]"
                  />
                  <span>Enforce Two-Factor Authentication (2FA)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#353436]">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#131314] border border-[#353436] hover:text-white text-[#A1A1AA] font-mono text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#dbfcff] hover:bg-[#63D7E8] text-[#131314] font-mono text-xs font-bold cursor-pointer"
                >
                  Create User Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: EDIT USER & ROLE SWITCH                               */}
      {/* ============================================================ */}
      {isEditUserModalOpen && userToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-lg bg-[#201f20] border border-[#353436] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#353436] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#131314] border border-[#dbfcff]/30 text-[#dbfcff] flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold font-display text-white">
                  Edit User Profile &amp; Role Privileges
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditUserModalOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedUser} className="space-y-4 text-xs font-mono">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={userToEdit.name ?? ''}
                  onChange={(e) => setUserToEdit({ ...userToEdit, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div>
                <label className="block text-[#A1A1AA] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={userToEdit.email ?? ''}
                  onChange={(e) => setUserToEdit({ ...userToEdit, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Assigned Role</label>
                  <select
                    value={userToEdit.role ?? 'user'}
                    onChange={(e) => setUserToEdit({ ...userToEdit, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff] cursor-pointer"
                  >
                    <option value="super_admin">SUPER_ADMIN (Root Authority)</option>
                    <option value="admin">ADMIN (Studio Operations)</option>
                    <option value="user">USER (3D Artist / Team)</option>
                    <option value="client">CLIENT (External VIP)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#A1A1AA] mb-1">Account Status</label>
                  <select
                    value={userToEdit.status ?? 'active'}
                    onChange={(e) => setUserToEdit({ ...userToEdit, status: e.target.value as UserStatus })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff] cursor-pointer"
                  >
                    <option value="active">Active</option>
                    <option value="invited">Invited</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Department</label>
                  <input
                    type="text"
                    value={userToEdit.department || ''}
                    onChange={(e) => setUserToEdit({ ...userToEdit, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Company</label>
                  <input
                    type="text"
                    value={userToEdit.company || ''}
                    onChange={(e) => setUserToEdit({ ...userToEdit, company: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] text-white focus:outline-none focus:border-[#dbfcff]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-[#A1A1AA] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(userToEdit.twoFactorEnabled)}
                    onChange={(e) => setUserToEdit({ ...userToEdit, twoFactorEnabled: e.target.checked })}
                    className="rounded accent-[#63D7E8]"
                  />
                  <span>Two-Factor Authentication (2FA)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#353436]">
                <button
                  type="button"
                  onClick={() => setIsEditUserModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#131314] border border-[#353436] hover:text-white text-[#A1A1AA] font-mono text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#dbfcff] hover:bg-[#63D7E8] text-[#131314] font-mono text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
