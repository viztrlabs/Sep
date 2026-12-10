'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  Shield,
  ArrowLeft,
  Cpu,
  Activity,
  Database,
  Users,
  Box,
  Server,
  Layers,
  Sparkles,
  Search,
  Bell,
  LogOut,
  Settings,
  FileText,
  Calendar,
  LifeBuoy,
  Globe,
  Sliders,
  Palette,
  Eye,
  Headset,
  Share2,
  TrendingUp,
  UserCheck,
  Building,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
  ChevronRight,
  Menu,
  X,
  MessageSquare,
  HardDrive,
  Video,
  DollarSign,
  Filter,
  Plus,
  SlidersHorizontal,
  KeyRound,
  Zap,
  Download,
  Brain,
  BarChart3,
  Mail,
  Tag,
  Loader2,
  Table2,
} from 'lucide-react';
import { ViztrLogoMark } from '@/components/ui/Logo';
import HermesButton from '@/components/admin/HermesButton';
import CollapsibleLeftFilterPanel from '@/components/dashboard/CollapsibleLeftFilterPanel';
import CollapsibleRightInspectorPanel from '@/components/dashboard/CollapsibleRightInspectorPanel';
import { useAppStore } from '@/lib/store';
import { useAdminRealtime } from '@/lib/useRealtime';
import { useDashboardAnalytics } from '@/hooks/use-dashboard-analytics';
import { clearAssetCache } from '@/lib/asset-pipeline';
import {
  ManagedProject,
  ProjectType,
  ProjectStatus,
  PaymentStatus,
  TimesheetEntry,
  INITIAL_MANAGED_PROJECTS,
} from '@/lib/projects-data';
import { FolderKanban, QrCode, FileCheck } from 'lucide-react';
import InContextEditor from '@/components/admin/live-editor/in-context/InContextEditor';
import ServicesManager from '@/components/admin/ServicesManager';
import ModelManager from '@/components/admin/ModelManager';
import SpatialPipelineManager from '@/components/admin/SpatialPipelineManager';
import AdminSidebar from '@/components/admin/AdminSidebar';
import {
  AdminTabbedContainer,
  InlineSupportTicketsPanel,
} from '@/components/admin/AdminTabbedViews';

import {
  DashboardOverview,
  SuperAdminGovernance,
  CoreSystemsFleet,
  SuperAdminCMS,
  DocStudioCRMSection,
  XRRealTimeEngine,
  MeetingsBookings,
  CloudInfrastructure,
  ClientDiscoveryForm,
  SuperAdminGA4Analytics,
} from '@/components/admin/sections';

// =====================================================================
// ADMIN DASHBOARD SECTION MODULES (STATIC IMPORTS — ZERO CHUNK LOAD ERRORS)
// =====================================================================

import SuperAdminPanel from '@/components/admin/SuperAdminPanel';
import DocStudioCRMFull from '@/components/admin/DocStudioCRM';
import SuperAdminCMSManager from '@/components/admin/SuperAdminCMSManager';
import PagesMetadataTableView from '@/components/admin/PagesMetadataTableView';
import MasterCMSEngine from '@/components/admin/MasterCMSEngine';
import SuperAdminProjectManager from '@/components/admin/SuperAdminProjectManager';
import ProjectManagementSystem from '@/components/admin/ProjectManagementSystem';
import XRLinkGenerator from '@/components/admin/XRLinkGenerator';
import TourShowcaseFleet from '@/components/admin/TourShowcaseFleet';
import FileStorageManager from '@/components/admin/FileStorageManager';
import GoogleDriveAdminManager from '@/components/admin/GoogleDriveAdminManager';
import GoogleWorkspaceHub from '@/components/workspace/GoogleWorkspaceHub';
import GoogleMeetAdminManager from '@/components/admin/GoogleMeetAdminManager';
import ApiCredentialsManager from '@/components/admin/ApiCredentialsManager';
import AIDashboardPanel from '@/components/admin/AIDashboardPanel';
import ClientDiscoveryManager from '@/components/admin/ClientDiscoveryManager';
import BookingManager from '@/components/admin/BookingManager';
import ContactManager from '@/components/admin/ContactManager';
import MessagingSettings from '@/components/admin/MessagingSettings';
import KnowledgeManager from '@/components/admin/KnowledgeManager';
import SettingsManager from '@/components/admin/SettingsManager';
import LiveChatSettings from '@/components/admin/LiveChatSettings';
import VRSessionMonitor from '@/components/admin/VRSessionMonitor';
import SuperAdminGovernanceSuite, {
  CanonicalRbacMatrixTable,
} from '@/components/admin/SuperAdminGovernanceSuite';

// =====================================================================
// SECTION TYPE DEFINITIONS
// =====================================================================

type ActiveSection =
  | 'dashboard'
  | 'client-discovery'
  | 'asset-pipeline'
  | 'super-admin-panel'
  | 'super-admin-users'
  | 'super-admin-analytics'
  | 'super-admin-revenue'
  | 'super-admin-toggles'
  | 'super-admin-health'
  | 'vr-session-monitor'
  | 'gtm-settings'
  | 'project-management'
  | 'xr-links'
  | 'file-storage'
  | 'cms-manager'
  | 'live-editor'
  | 'pages'
  | 'pages-seo'
  | 'blog'
  | 'cms-services'
  | 'media'
  | 'design-themes'
  | 'projects'
  | 'vr-configurator'
  | 'ar'
  | 'streaming'
  | 'google-meet'
  | 'bookings'
  | 'support'
  | 'google-drive'
  | 'ai-credentials'
  | 'settings'
  | 'super-admin-crud'
  | 'admins'
  | 'models'
  | 'seo'
  | 'testimonials'
  | 'navigation'
  | 'social'
  | 'users'
  | 'analytics'
  | 'revenue'
  | 'clients'
  | 'inquiries'
  | 'doc-studio-crm'
  | 'virtual-tour-config'
  | 'tour-showcase-fleet'
  | 'ai-platform'
  | 'messaging-settings'
  | 'knowledge-manager'
  | string;

interface NormalizedRoute {
  section: ActiveSection;
  tab?: string;
}

const DEFAULT_TABS_BY_SECTION: Record<string, string> = {
  commissions: 'pipelines',
  discovery: 'discovery',
  bookings: 'meet',
  'spatial-pipeline': 'releases',
  'ar-links': 'ar',
  'pages-cms': 'pages',
  'content-cms': 'blog',
  'media-theme': 'media',
  'audit-health': 'audit',
  analytics: 'analytics',
  'platform-config': 'credentials',
};

function normalizeSectionAndTab(
  rawSection: string | null | undefined,
  rawTab?: string | null | undefined
): NormalizedRoute {
  const key = String(rawSection ?? '').trim().toLowerCase();
  const explicitTab = String(rawTab ?? '').trim().toLowerCase() || undefined;

  if (!key || key === 'overview' || key === 'dashboard') {
    return { section: 'overview' };
  }
  if (key === 'commissions' || key === 'project-management' || key === 'admins') {
    return { section: 'commissions', tab: explicitTab || 'pipelines' };
  }
  if (key === 'projects' || key === 'super-admin-crud') {
    return { section: 'commissions', tab: explicitTab || 'supabase' };
  }
  if (key === 'sessions' || key === 'vr-session-monitor') {
    return { section: 'sessions' };
  }
  if (key === 'organizations' || key === 'governance-orgs') {
    return { section: 'organizations' };
  }
  if (key === 'discovery' || key === 'client-discovery') {
    return { section: 'discovery', tab: explicitTab || 'discovery' };
  }
  if (key === 'inquiries') {
    return { section: 'discovery', tab: explicitTab || 'contact' };
  }
  if (key === 'bookings') {
    return { section: 'bookings', tab: explicitTab || 'bookings' };
  }
  if (key === 'google-meet') {
    return { section: 'bookings', tab: explicitTab || 'meet' };
  }
  if (key === 'support') {
    return { section: 'bookings', tab: explicitTab || 'support' };
  }
  if (key === 'spatial-pipeline' || key === 'virtual-tour-config') {
    return { section: 'spatial-pipeline', tab: explicitTab || 'releases' };
  }
  if (key === 'tour-fleet' || key === 'tour-showcase-fleet') {
    return { section: 'spatial-pipeline', tab: explicitTab || 'showcase' };
  }
  if (key === 'ar-links' || key === 'ar' || key === 'models' || key === 'vr-configurator') {
    return { section: 'ar-links', tab: explicitTab || 'ar' };
  }
  if (key === 'xr-links') {
    return { section: 'ar-links', tab: explicitTab || 'xr-links' };
  }
  if (key === 'playcanvas-engine') {
    return { section: 'ar-links', tab: 'xr-links' };
  }
  if (key === 'splat-engine') {
    return { section: 'spatial-pipeline', tab: 'releases' };
  }
  if (key === 'cms' || key === 'cms-manager') {
    return { section: 'cms' };
  }
  if (key === 'live-editor') {
    return { section: 'live-editor' };
  }
  if (
    key === 'pages-cms' ||
    key === 'pages' ||
    key === 'navigation' ||
    key === 'testimonials' ||
    key === 'social'
  ) {
    return { section: 'pages-cms', tab: explicitTab || 'pages' };
  }
  if (key === 'pages-seo' || key === 'seo') {
    return { section: 'pages-cms', tab: explicitTab || 'seo' };
  }
  if (key === 'content-cms' || key === 'blog') {
    return { section: 'content-cms', tab: explicitTab || 'blog' };
  }
  if (key === 'cms-services') {
    return { section: 'content-cms', tab: explicitTab || 'services-cms' };
  }
  if (key === 'services-publishing') {
    return { section: 'content-cms', tab: explicitTab || 'services-publishing' };
  }
  if (key === 'media-theme' || key === 'media') {
    return { section: 'media-theme', tab: explicitTab || 'media' };
  }
  if (key === 'asset-pipeline') {
    return { section: 'media-theme', tab: explicitTab || 'asset-pipeline' };
  }
  if (key === 'file-storage') {
    return { section: 'media-theme', tab: explicitTab || 'storage' };
  }
  if (key === 'design-themes') {
    return { section: 'media-theme', tab: explicitTab || 'theme' };
  }
  if (
    key === 'rbac' ||
    key === 'super-admin-users' ||
    key === 'super-admin-panel' ||
    key === 'users' ||
    key === 'clients' ||
    key === 'permissions-matrix'
  ) {
    return { section: 'rbac' };
  }
  if (key === 'features' || key === 'super-admin-toggles') {
    return { section: 'features' };
  }
  if (key === 'audit-health' || key === 'audit' || key === 'governance-audit') {
    return { section: 'audit-health', tab: explicitTab || 'audit' };
  }
  if (key === 'super-admin-health') {
    return { section: 'audit-health', tab: explicitTab || 'health' };
  }
  if (key === 'analytics' || key === 'super-admin-analytics' || key === 'super-analytics') {
    return { section: 'analytics', tab: explicitTab || 'analytics' };
  }
  if (key === 'super-admin-revenue' || key === 'revenue') {
    return { section: 'analytics', tab: explicitTab || 'revenue' };
  }
  if (key === 'ga4' || key === 'ga4-analytics' || key === 'ga4-credentials') {
    return { section: 'analytics', tab: explicitTab || 'ga4' };
  }
  if (key === 'gtm' || key === 'gtm-settings') {
    return { section: 'analytics', tab: explicitTab || 'gtm' };
  }
  if (key === 'platform-config' || key === 'ai-credentials') {
    return { section: 'platform-config', tab: explicitTab || 'credentials' };
  }
  if (key === 'ai-platform') {
    return { section: 'platform-config', tab: explicitTab || 'ai-platform' };
  }
  if (key === 'knowledge-manager') {
    return { section: 'platform-config', tab: explicitTab || 'knowledge' };
  }
  if (key === 'messaging-settings') {
    return { section: 'platform-config', tab: explicitTab || 'messaging' };
  }
  if (key === 'live-chat-settings') {
    return { section: 'platform-config', tab: explicitTab || 'live-chat' };
  }
  if (key === 'settings') {
    return { section: 'platform-config', tab: explicitTab || 'settings' };
  }
  return { section: key, tab: explicitTab };
}

function SectionFallback() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 border-4 border-[#dbfcff]/30 border-t-[#dbfcff] rounded-full animate-spin mx-auto" />
        <p className="text-xs font-mono text-[#71717A]">Loading section...</p>
      </div>
    </div>
  );
}

interface SectionErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  message: string;
}

class SectionErrorBoundary extends React.Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  constructor(props: SectionErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isChunkError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): SectionErrorBoundaryState {
    const msg = error?.message || 'Failed to load dashboard module.';
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      msg.includes('Loading chunk') ||
      msg.includes('ChunkLoadError');
    return { hasError: true, isChunkError, message: msg };
  }

  componentDidUpdate(prevProps: SectionErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, isChunkError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-lg bg-[#201f20] border border-[#353436] text-center space-y-3">
          <div className="text-sm font-display font-bold text-white">
            {this.state.isChunkError
              ? 'Module bundle updated — reload required'
              : 'Unable to render this section'}
          </div>
          <p className="text-xs font-mono text-[#A1A1AA] max-w-lg mx-auto">
            {this.state.message}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, isChunkError: false, message: '' })}
              className="px-3.5 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white hover:border-[#dbfcff] cursor-pointer"
            >
              Retry Section
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-1.5 rounded-md bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer"
            >
              Reload Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// =====================================================================
// ADMIN TOP BAR COMPONENT
// =====================================================================

function AdminTopBar({ 
  searchQuery, 
  setSearchQuery, 
  isFilterDrawerOpen, 
  setIsFilterDrawerOpen, 
  isHoursDrawerOpen, 
  setIsHoursDrawerOpen,
  activeFilterCount,
  setMobileSidebarOpen,
  showToast,
  user,
  activityCount,
  saved,
}: {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isFilterDrawerOpen: boolean;
  setIsFilterDrawerOpen: (v: boolean) => void;
  isHoursDrawerOpen: boolean;
  setIsHoursDrawerOpen: (v: boolean) => void;
  activeFilterCount: number;
  setMobileSidebarOpen: (v: boolean) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  user: any;
  activityCount: number;
  saved: boolean;
}) {
  return (
    <header className="h-16 border-b border-[#353436] bg-[#201f20] px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-40 w-full">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="md:hidden p-2 rounded-md bg-[#131314] border border-[#353436] text-white"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
        <Link href="/" className="flex items-center gap-2.5 group whitespace-nowrap shrink-0">
          <ViztrLogoMark className="w-7 h-7 group-hover:scale-105 transition-transform" />
          <span className="font-serif font-bold text-lg tracking-wider text-white">VizTR</span>
          <span className="hidden sm:inline text-xs font-mono text-[#A1A1AA]">
            · Super Admin Command Center
          </span>
        </Link>
      </div>
      <div className="hidden md:flex items-center gap-4 max-w-lg w-full">
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects, client tokens, assets, hour logs..."
            className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <div
          role="status"
          aria-live="polite"
          data-testid="admin-save-indicator"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono border transition-colors whitespace-nowrap shrink-0 ${
            saved
              ? 'bg-[#131314] text-emerald-400 border-emerald-500/30'
              : 'bg-[#131314] text-amber-300 border-amber-500/30'
          }`}
          title={saved ? 'All changes saved' : 'Saving changes...'}
        >
          {saved ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Saved</span>
            </>
          ) : (
            <>
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              <span className="hidden sm:inline">Saving...</span>
            </>
          )}
        </div>
        <button
          type="button"
          data-testid="toggle-filter-drawer"
          aria-expanded={isFilterDrawerOpen}
          onClick={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
          className={`px-2.5 py-1.5 rounded-md text-xs font-mono border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            isFilterDrawerOpen
              ? 'bg-[#63D7E8]/15 text-[#dbfcff] border-[#63D7E8]/40'
              : 'bg-[#131314] text-[#A1A1AA] border-[#353436] hover:text-white'
          }`}
          title="Toggle Pipeline Filter Drawer"
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Filters</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-[#dbfcff] text-[#131314] text-[10px] font-bold tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
        <button
          type="button"
          data-testid="toggle-hours-drawer"
          aria-expanded={isHoursDrawerOpen}
          onClick={() => setIsHoursDrawerOpen(!isHoursDrawerOpen)}
          className={`px-2.5 py-1.5 rounded-md text-xs font-mono border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            isHoursDrawerOpen
              ? 'bg-[#63D7E8]/15 text-[#dbfcff] border-[#63D7E8]/40'
              : 'bg-[#131314] text-[#A1A1AA] border-[#353436] hover:text-white'
          }`}
          title="Toggle Hours & Pipeline Telemetry Drawer"
        >
          <Clock className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Hours &amp; Pipeline</span>
        </button>
        <button
          onClick={() => showToast('Cluster healthy: 0 critical pipeline alerts.', 'info')}
          className="p-2 rounded-md bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white relative cursor-pointer"
          title={activityCount > 0 ? `${activityCount} live activity updates` : 'Notifications'}
        >
          <Bell className="w-4 h-4" />
          {activityCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded bg-[#dbfcff] text-black text-[9px] font-mono font-bold flex items-center justify-center">
              {activityCount > 99 ? '99+' : activityCount}
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-sm bg-[#dbfcff] absolute top-1.5 right-1.5" />
          )}
        </button>
        <div className="flex items-center gap-2 pl-2 border-l border-[#353436]">
          <div className="w-8 h-8 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 flex items-center justify-center text-xs font-mono font-bold text-[#dbfcff]">SA</div>
          <div className="hidden xl:block text-left">
            <div className="text-xs font-mono font-bold text-white">SuperAdmin Master</div>
            <div className="text-[10px] font-mono text-[#dbfcff]">Full Authority</div>
          </div>
        </div>
        <Link
          href="/client-dashboard"
          className="px-3 py-1.5 rounded-md bg-[#353436] hover:bg-[#dbfcff] hover:text-black border border-[#353436] text-xs font-mono font-bold text-white transition-all whitespace-nowrap shrink-0"
          title="Switch to Client Portal View"
        >
          Client View &rarr;
        </Link>
      </div>
    </header>
  );
}

// AdminSidebar is imported from '@/components/admin/AdminSidebar'

// =====================================================================
// ADMIN LAYOUT BOUNDARY: RAW ROW -> ManagedProject MAPPER
// =====================================================================
//
// Realtime payloads (`payload.new`) arrive as raw snake_case Supabase rows with
// no `hoursMonitoring`/camelCase fields, while `/api/admin/projects` rows are
// already mapped. This normalizer accepts both shapes idempotently, so every
// render-path consumer always sees a complete `ManagedProject` — no `as` casts,
// defensive defaults throughout.

const KNOWN_PROJECT_TYPES: ProjectType[] = [
  'WebXR',
  'WebAR',
  'Virtual Reality',
  'Virtual Tour 360',
  'Animation',
  'Still Renders',
];

const KNOWN_PROJECT_STATUSES: ProjectStatus[] = [
  'Complete',
  'Work in Progress',
  'Client Review',
  'Awaited',
  'Hold',
];

const KNOWN_PAYMENT_STATUSES: PaymentStatus[] = [
  'Paid',
  'Partial 50%',
  'Milestone Pending',
  'Invoiced',
  'Deposit Received',
];

function toProjectType(value: unknown): ProjectType {
  const match = KNOWN_PROJECT_TYPES.find((t) => t === value);
  return match ?? 'WebXR';
}

function toProjectStatus(value: unknown): ProjectStatus {
  const match = KNOWN_PROJECT_STATUSES.find((s) => s === value);
  return match ?? 'Awaited';
}

function toPaymentStatus(value: unknown): PaymentStatus {
  const match = KNOWN_PAYMENT_STATUSES.find((s) => s === value);
  return match ?? 'Deposit Received';
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toSafeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

// Normalizes a raw Supabase/API row into a complete ManagedProject.
// Idempotent: already-mapped rows pass through with identical values.
function mapApiProjectToManagedProject(row: Record<string, any>): ManagedProject {
  const hours = row.hoursMonitoring ?? row.hours_monitoring ?? {};
  const timesheetEntries = Array.isArray(hours.timesheetEntries)
    ? hours.timesheetEntries
    : Array.isArray(hours.timesheet_entries)
      ? hours.timesheet_entries
      : [];
  const pipeline = row.pipeline ?? {};
  return {
    id: toSafeString(row.id),
    name: toSafeString(row.name ?? row.title, 'Untitled project'),
    clientName: toSafeString(row.clientName ?? row.client_name),
    clientEmail: toSafeString(row.clientEmail ?? row.client_email),
    clientCompany: toSafeString(row.clientCompany ?? row.client_company ?? row.client_name),
    category: toSafeString(row.category),
    projectType: toProjectType(row.projectType ?? row.project_type),
    status: toProjectStatus(row.status),
    paymentStatus: toPaymentStatus(row.paymentStatus ?? row.payment_status),
    bookingAmount: toFiniteNumber(row.bookingAmount ?? row.booking_amount),
    progress: toFiniteNumber(row.progress),
    leadArchitect: toSafeString(row.leadArchitect ?? row.lead_architect),
    image: toSafeString(row.image),
    lastUpdate: toSafeString(row.lastUpdate ?? row.last_update ?? row.updated_at ?? row.created_at),
    xrAvailable: Boolean(row.xrAvailable ?? row.xr_available ?? false),
    hoursMonitoring: {
      estimatedHours: toFiniteNumber(
        hours.estimatedHours ?? hours.estimated_hours ?? row.estimated_hours
      ),
      hoursSpent: toFiniteNumber(hours.hoursSpent ?? hours.hours_spent ?? row.hours_spent),
      hourlyRate: toFiniteNumber(hours.hourlyRate ?? hours.hourly_rate),
      disciplineBreakdown: Array.isArray(hours.disciplineBreakdown)
        ? hours.disciplineBreakdown
        : [],
      timesheetEntries,
    },
    pipeline: {
      pipelineType: toSafeString(pipeline.pipelineType ?? pipeline.pipeline_type),
      currentStageIndex: toFiniteNumber(
        pipeline.currentStageIndex ?? pipeline.current_stage_index
      ),
      stages: Array.isArray(pipeline.stages) ? pipeline.stages : [],
    },
    documents: Array.isArray(row.documents) ? row.documents : [],
    pendingRevisionsCount: toFiniteNumber(
      row.pendingRevisionsCount ?? row.pending_revisions_count
    ),
    revisionsSummary: toSafeString(row.revisionsSummary ?? row.revisions_summary),
    notes: row.notes ?? undefined,
  };
}

// =====================================================================
// MAIN LAYOUT COMPONENT
// =====================================================================

export default function AdminDashboardClient() {
  const searchParams = useSearchParams();
  const initialRoute = normalizeSectionAndTab(
    searchParams?.get('view') || searchParams?.get('section'),
    searchParams?.get('tab')
  );
  const [activeSection, setActiveSection] = useState<ActiveSection>(initialRoute.section);
  const [activeTab, setActiveTab] = useState<string>(
    initialRoute.tab || DEFAULT_TABS_BY_SECTION[initialRoute.section] || ''
  );
  const [activeRoleView, setActiveRoleView] = useState<'super_admin' | 'admin' | 'user' | 'client'>('super_admin');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [isHoursDrawerOpen, setIsHoursDrawerOpen] = useState<boolean>(false);
  const [saved, setSaved] = useState<boolean>(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSaveCycle = useCallback(() => {
    setSaved(false);
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      setSaved(true);
      saveTimerRef.current = null;
    }, 600);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // Close open slide-over drawers on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFilterDrawerOpen(false);
        setIsHoursDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [filterCriteria, setFilterCriteria] = useState<{
    searchQuery: string;
    projectType: ProjectType | 'all';
    status: ProjectStatus | 'all';
    paymentStatus: PaymentStatus | 'all';
    category: string | 'all';
    budgetTier: 'all' | 'under50k' | '50kTo100k' | 'over100k';
  }>({
    searchQuery: '',
    projectType: 'all',
    status: 'all',
    paymentStatus: 'all',
    category: 'all',
    budgetTier: 'all',
  });

  const { user, showToast } = useAppStore();

  const handleSelectSection = useCallback((section: ActiveSection, tab?: string) => {
    const normalized = normalizeSectionAndTab(section, tab);
    const resolvedTab =
      normalized.tab || DEFAULT_TABS_BY_SECTION[normalized.section] || '';
    setActiveSection(normalized.section);
    setActiveTab(resolvedTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('section');
      url.searchParams.delete('tab');
      if (normalized.section === 'spatial-pipeline') {
        url.searchParams.set('section', 'spatial-pipeline');
        if (resolvedTab && resolvedTab !== 'releases') {
          url.searchParams.set('tab', resolvedTab);
        }
      } else {
        url.searchParams.set('view', normalized.section);
        if (resolvedTab) {
          url.searchParams.set('tab', resolvedTab);
        }
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const handleSelectTab = useCallback(
    (tabKey: string) => {
      setActiveTab(tabKey);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', tabKey);
        window.history.replaceState(null, '', url.toString());
      }
    },
    []
  );

  useDashboardAnalytics({ role: 'super_admin', activeSection });

  // --- Phase 2 Task 2: Supabase Realtime wiring (admin scope) ---
  useAdminRealtime((table, payload) => {
    if (table === 'projects' && payload?.eventType !== 'DELETE' && payload?.new?.id) {
      useAppStore.getState().upsertProject(mapApiProjectToManagedProject(payload.new));
    }
    if (table === 'activity_logs' && payload?.eventType === 'INSERT') {
      const action = payload?.new?.action ?? 'activity';
      showToast(`Live activity: ${action}`, 'info');
    }
  });

  const rawProjects = useAppStore((s) => s.projects);
  const projectsList: ManagedProject[] = useMemo(
    () =>
      rawProjects.length > 0
        ? rawProjects.map(mapApiProjectToManagedProject)
        : INITIAL_MANAGED_PROJECTS,
    [rawProjects]
  );

  const experiences = useAppStore((s) => s.experiences);
  const assets = useAppStore((s) => s.assets);
  const deliverables = useAppStore((s) => s.deliverables);
  const activityFeed = useAppStore((s) => s.activityFeed);
  const feedbackItems = useAppStore((s) => s.feedbackItems);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const selectedProject =
    projectsList.find((p) => p.id === selectedProjectId) ||
    projectsList[0] ||
    INITIAL_MANAGED_PROJECTS[0];

  // Sync activeSection & activeTab reactively from Next.js searchParams (handles <Link href="/admin/dashboard?view=..."> & back/forward)
  const searchParamSection = searchParams?.get('view') || searchParams?.get('section') || '';
  const searchParamTab = searchParams?.get('tab') || '';
  useEffect(() => {
    const next = normalizeSectionAndTab(searchParamSection, searchParamTab);
    setActiveSection(next.section);
    setActiveTab(next.tab || DEFAULT_TABS_BY_SECTION[next.section] || '');
  }, [searchParamSection, searchParamTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromPopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const next = normalizeSectionAndTab(sp.get('view') || sp.get('section'), sp.get('tab'));
      setActiveSection(next.section);
      setActiveTab(next.tab || DEFAULT_TABS_BY_SECTION[next.section] || '');
    };
    window.addEventListener('popstate', syncFromPopState);
    return () => window.removeEventListener('popstate', syncFromPopState);
  }, []);

  // One-time hydration: the existing /api/admin/* fetches populate the
  // canonical store slices. Realtime (useAdminRealtime above) covers every
  // later update — no polling.
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await fetch('/api/admin/projects?pageSize=100');
        const data = await res.json();
        const items = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.data?.data)
            ? data.data.data
            : [];
        if (items.length > 0) {
          useAppStore.getState().setProjects(items.map(mapApiProjectToManagedProject));
          setSelectedProjectId((prev) => prev || items[0].id);
        }
      } catch {
        // Store stays as-is; realtime updates still flow when connected.
      }
    };
    fetchProjects();
  }, []);

  // Admin-global hydration for slices whose endpoints allow unscoped reads.
  // experiences/assets/deliverables require a projectId-scoped endpoint, so
  // at admin scope those slices populate via realtime only.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/activity?limit=50', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.logs)) {
          useAppStore.getState().setActivityFeed(data.logs);
        }
      })
      .catch(() => {});
    fetch('/api/feedback', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.feedback)) {
          useAppStore.getState().setFeedbackItems(data.feedback);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddProject = (newProject: ManagedProject) => {
    triggerSaveCycle();
    const { projects, setProjects } = useAppStore.getState();
    setProjects([newProject, ...projects]);
    setSelectedProjectId(newProject.id);
  };

  const handleUpdateProject = (updated: ManagedProject) => {
    triggerSaveCycle();
    const { projects, setProjects } = useAppStore.getState();
    setProjects(projects.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleteProject = (id: string) => {
    triggerSaveCycle();
    const { projects, setProjects } = useAppStore.getState();
    setProjects(projects.filter((p) => p.id !== id));
  };

  const handleLogHours = (projectId: string, entry: Omit<TimesheetEntry, 'id'>) => {
    triggerSaveCycle();
    const newEntry: TimesheetEntry = {
      ...entry,
      id: `ts-${Date.now()}`,
    };
    const { setProjects } = useAppStore.getState();
    // Normalize on read: stored rows may include raw realtime rows, so every
    // entry is guaranteed a complete hoursMonitoring object here.
    const current = useAppStore.getState().projects.map(mapApiProjectToManagedProject);
    setProjects(
      current.map((p) => {
        if (p.id === projectId) {
          const updatedHoursSpent = p.hoursMonitoring.hoursSpent + entry.hours;
          return {
            ...p,
            hoursMonitoring: {
              ...p.hoursMonitoring,
              hoursSpent: updatedHoursSpent,
              timesheetEntries: [newEntry, ...p.hoursMonitoring.timesheetEntries],
            },
          };
        }
        return p;
      })
    );
  };

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setFilterCriteria({
      searchQuery: '',
      projectType: 'all',
      status: 'all',
      paymentStatus: 'all',
      category: 'all',
      budgetTier: 'all',
    });
    showToast('Filters reset.', 'info');
  }, [showToast]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (String(filterCriteria.searchQuery ?? '').trim()) count++;
    if (filterCriteria.projectType !== 'all') count++;
    if (filterCriteria.status !== 'all') count++;
    if (filterCriteria.paymentStatus !== 'all') count++;
    if (filterCriteria.category !== 'all') count++;
    if (filterCriteria.budgetTier !== 'all') count++;
    return count;
  }, [filterCriteria]);

  const filteredProjects = useMemo(() => {
    const q = String(filterCriteria.searchQuery ?? '').trim().toLowerCase();
    return projectsList.filter((p) => {
      if (q) {
        const matchesSearch =
          String(p?.name ?? '').toLowerCase().includes(q) ||
          String(p?.clientName ?? '').toLowerCase().includes(q) ||
          String(p?.clientCompany ?? '').toLowerCase().includes(q) ||
          String(p?.id ?? '').toLowerCase().includes(q) ||
          String(p?.leadArchitect ?? '').toLowerCase().includes(q) ||
          String(p?.category ?? '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      if (
        filterCriteria.projectType !== 'all' &&
        String(p?.projectType ?? '').toLowerCase() !==
          String(filterCriteria.projectType ?? '').toLowerCase()
      ) {
        return false;
      }

      if (
        filterCriteria.status !== 'all' &&
        String(p?.status ?? '').toLowerCase() !== String(filterCriteria.status ?? '').toLowerCase()
      ) {
        return false;
      }

      if (
        filterCriteria.paymentStatus !== 'all' &&
        String(p?.paymentStatus ?? '').toLowerCase() !==
          String(filterCriteria.paymentStatus ?? '').toLowerCase()
      ) {
        return false;
      }

      if (
        filterCriteria.category !== 'all' &&
        String(p?.category ?? '').toLowerCase() !==
          String(filterCriteria.category ?? '').toLowerCase()
      ) {
        return false;
      }

      const amount = Number(p?.bookingAmount) || 0;
      if (filterCriteria.budgetTier === 'under50k' && amount >= 50000) return false;
      if (filterCriteria.budgetTier === '50kTo100k' && (amount < 50000 || amount > 100000)) {
        return false;
      }
      if (filterCriteria.budgetTier === 'over100k' && amount <= 100000) return false;

      return true;
    });
  }, [projectsList, filterCriteria]);

  const totalHoursLogged = projectsList.reduce((acc, p) => acc + p.hoursMonitoring.hoursSpent, 0);
  const totalEstimatedHours = projectsList.reduce((acc, p) => acc + p.hoursMonitoring.estimatedHours, 0);
  const wipCount = projectsList.filter((p) => p.status === 'Work in Progress').length;
  const completeCount = projectsList.filter((p) => p.status === 'Complete').length;

  const handleInspectProject = useCallback((id: string) => {
    setSelectedProjectId(id);
    setIsHoursDrawerOpen(true);
  }, []);

  const sectionProps = {
    projectsList,
    filteredProjects,
    activeFilterCount,
    searchQuery,
    selectedProjectId,
    setSelectedProjectId,
    onInspectProject: handleInspectProject,
    onOpenHoursDrawer: () => setIsHoursDrawerOpen(true),
    activeTab,
    onSelectTab: handleSelectTab,
    setActiveSection: handleSelectSection,
    onAddProject: handleAddProject,
    onUpdateProject: handleUpdateProject,
    onDeleteProject: handleDeleteProject,
    onLogHours: handleLogHours,
    selectedProject,
    filterCriteria,
    setFilterCriteria,
    handleResetFilters,
    activeRoleView,
    setActiveRoleView,
    showToast,
    experiences,
    assets,
    deliverables,
    activityFeed,
    feedbackItems,
  };

  if (activeSection === 'live-editor') {
    return <InContextEditor onExit={() => handleSelectSection('cms')} />;
  }

  return (
    <div className="admin-precision min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col w-full">
      <AdminTopBar
        searchQuery={searchQuery}
        setSearchQuery={(q) => {
          setSearchQuery(q);
          setFilterCriteria((prev) => ({ ...prev, searchQuery: q }));
        }}
        isFilterDrawerOpen={isFilterDrawerOpen}
        setIsFilterDrawerOpen={setIsFilterDrawerOpen}
        isHoursDrawerOpen={isHoursDrawerOpen}
        setIsHoursDrawerOpen={setIsHoursDrawerOpen}
        activeFilterCount={activeFilterCount}
        setMobileSidebarOpen={setMobileSidebarOpen}
        showToast={showToast}
        user={user}
        activityCount={activityFeed.length}
        saved={saved}
      />
      <div className="flex-1 flex overflow-hidden w-full max-w-[2400px] mx-auto relative">
        <AdminSidebar
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          mobileSidebarOpen={mobileSidebarOpen}
          setMobileSidebarOpen={setMobileSidebarOpen}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 min-w-0 w-full">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSection}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: 'easeInOut' }}
              className="space-y-8"
            >
              <SectionErrorBoundary resetKey={`${activeSection}:${activeTab}`}>
                <Suspense fallback={<SectionFallback />}>
                  {renderSection(activeSection, sectionProps)}
                </Suspense>
              </SectionErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
        {/* Non-shifting Slide-Over Pipeline Filter Drawer (closed by default) */}
        <CollapsibleLeftFilterPanel
          variant="overlay"
          isOpen={isFilterDrawerOpen}
          onToggle={() => setIsFilterDrawerOpen((prev) => !prev)}
          projects={projectsList}
          selectedProjectId={selectedProjectId}
          onSelectProject={(id) => {
            setSelectedProjectId(id);
            setIsFilterDrawerOpen(false);
            handleSelectSection('commissions');
          }}
          filters={filterCriteria}
          onFilterChange={(next) => {
            setFilterCriteria(next);
            setSearchQuery(next.searchQuery);
          }}
          onResetFilters={handleResetFilters}
          userRole="SUPER_ADMIN"
        />
        {/* Non-shifting Slide-Over Hours & Pipeline Telemetry Drawer (closed by default) */}
        {selectedProject && (
          <CollapsibleRightInspectorPanel
            variant="overlay"
            isOpen={isHoursDrawerOpen}
            onToggle={() => setIsHoursDrawerOpen((prev) => !prev)}
            project={selectedProject}
            onLogHours={handleLogHours}
            userRole="SUPER_ADMIN"
            fleetSummary={{
              totalHoursLogged,
              totalEstimatedHours,
              wipCount,
              completeCount,
              totalCount: projectsList.length,
            }}
          />
        )}
      </div>
      <HermesButton user={user} />
    </div>
  );
}

// =====================================================================
// SECTION RENDERER
// =====================================================================

function renderSection(section: ActiveSection, props: {
  projectsList: ManagedProject[];
  filteredProjects: ManagedProject[];
  activeFilterCount: number;
  searchQuery: string;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  onInspectProject: (id: string) => void;
  onOpenHoursDrawer: () => void;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  setActiveSection: (s: ActiveSection, tab?: string) => void;
  onAddProject: (p: ManagedProject) => void;
  onUpdateProject: (p: ManagedProject) => void;
  onDeleteProject: (id: string) => void;
  onLogHours: (projectId: string, entry: Omit<TimesheetEntry, 'id'>) => void;
  selectedProject: ManagedProject | undefined;
  filterCriteria: any;
  setFilterCriteria: (f: any) => void;
  handleResetFilters: () => void;
  activeRoleView: 'super_admin' | 'admin' | 'user' | 'client';
  setActiveRoleView: (r: 'super_admin' | 'admin' | 'user' | 'client') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  experiences: Array<Record<string, any>>;
  assets: Array<Record<string, any>>;
  deliverables: Array<Record<string, any>>;
  activityFeed: Array<Record<string, any>>;
  feedbackItems: Array<Record<string, any>>;
}) {
  switch (section) {
    // ===============================================================
    // GROUP 1: EXECUTIVE & PIPELINE
    // ===============================================================
    case 'overview':
    case 'dashboard':
      return (
        <Suspense fallback={<SectionFallback />}>
          <DashboardOverview
            projects={props.filteredProjects}
            totalProjectsCount={props.projectsList.length}
            hasActiveFilters={props.activeFilterCount > 0}
            onResetFilters={props.handleResetFilters}
            selectedProjectId={props.selectedProjectId}
            onSelectProject={props.onInspectProject}
            onUpdateProject={props.onUpdateProject}
            onNavigateView={props.setActiveSection}
            onOpenHoursDrawer={props.onOpenHoursDrawer}
          />
        </Suspense>
      );

    case 'commissions':
    case 'project-management':
    case 'projects':
    case 'super-admin-crud':
    case 'admins': {
      const tab = props.activeTab === 'supabase' ? 'supabase' : 'pipelines';
      return (
        <AdminTabbedContainer
          eyebrow="Executive & Pipeline"
          title="Commissions & Projects"
          subtitle="Manage studio production pipelines, budgets, milestone hours, and live Supabase project records in one unified workspace."
          tabs={[
            { key: 'pipelines', label: 'Commissions & Pipelines', icon: Database },
            { key: 'supabase', label: 'Supabase Schema', icon: FolderKanban },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'supabase' ? (
              <SuperAdminProjectManager
                projects={props.filteredProjects}
                onAddProject={props.onAddProject}
                onUpdateProject={props.onUpdateProject}
                onDeleteProject={props.onDeleteProject}
              />
            ) : (
              <ProjectManagementSystem
                projects={props.filteredProjects}
                onAddProject={props.onAddProject}
                onUpdateProject={props.onUpdateProject}
                onDeleteProject={props.onDeleteProject}
              />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'sessions':
    case 'vr-session-monitor':
      return (
        <Suspense fallback={<SectionFallback />}>
          <div className="space-y-6">
            <SuperAdminGovernanceSuite
              initialTab="sessions"
              externalSearch={props.searchQuery}
            />
            <VRSessionMonitor />
          </div>
        </Suspense>
      );

    // ===============================================================
    // GROUP 2: STUDIO OPERATIONS & CRM
    // ===============================================================

    case 'organizations':
    case 'governance-orgs':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminGovernanceSuite
            initialTab="organizations"
            externalSearch={props.searchQuery}
          />
        </Suspense>
      );

    case 'discovery':
    case 'client-discovery':
    case 'inquiries': {
      const tab = props.activeTab === 'contact' ? 'contact' : 'discovery';
      return (
        <AdminTabbedContainer
          eyebrow="Studio Operations & CRM"
          title="Inbound Quotes & Discovery"
          subtitle="Review architectural discovery briefs, inbound client questionnaires, and public contact form submissions."
          tabs={[
            { key: 'discovery', label: 'Client Discovery Form', icon: FileCheck },
            { key: 'contact', label: 'Contact Submissions', icon: Mail },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'Public Quote Intake', href: '/request-quote', external: true },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'contact' ? <ContactManager /> : <ClientDiscoveryManager />}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'bookings':
    case 'google-meet':
    case 'support': {
      const tab =
        props.activeTab === 'bookings' || props.activeTab === 'support'
          ? props.activeTab
          : 'meet';
      return (
        <AdminTabbedContainer
          eyebrow="Studio Operations & CRM"
          title="Meetings, Bookings & Support"
          subtitle="Coordinate Google Meet review rooms, studio consultation bookings, and active client portal support tickets."
          tabs={[
            { key: 'meet', label: 'Google Meet Fleet', icon: Video },
            { key: 'bookings', label: 'All Bookings', icon: Calendar },
            { key: 'support', label: 'Support Tickets', icon: LifeBuoy },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'Public Scheduler', href: '/book-consultation', external: true },
            { label: 'Support Console', href: '/app/admin/support' },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'bookings' ? (
              <BookingManager />
            ) : tab === 'support' ? (
              <InlineSupportTicketsPanel />
            ) : (
              <GoogleMeetAdminManager isSuperAdmin={true} />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'doc-studio-crm':
      return (
        <Suspense fallback={<SectionFallback />}>
          <DocStudioCRMFull />
        </Suspense>
      );

    // ===============================================================
    // GROUP 3: SPATIAL & XR PRODUCTION
    // ===============================================================
    case 'spatial-pipeline':
    case 'virtual-tour-config':
    case 'tour-fleet':
    case 'tour-showcase-fleet': {
      const tab = props.activeTab === 'showcase' ? 'showcase' : 'releases';
      return (
        <AdminTabbedContainer
          eyebrow="Spatial & XR Production"
          title="Spatial Releases (Pano2VR)"
          subtitle="Upload and promote versioned Pano2VR spatial bundles, manage the hosted tour showcase fleet, or launch direct zero-iframe tours."
          tabs={[
            { key: 'releases', label: 'Spatial Releases', icon: Globe },
            { key: 'showcase', label: 'Showcase Fleet', icon: Layers },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            {
              label: 'Launch Direct Pano2VR Tour',
              href: '/virtual-tour/azure-sky-villa',
              external: true,
            },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'showcase' ? (
              <TourShowcaseFleet />
            ) : (
              <SpatialPipelineManager onToast={props.showToast} />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'ar-links':
    case 'ar':
    case 'xr-links':
    case 'vr-configurator':
    case 'models': {
      const tab = props.activeTab === 'xr-links' ? 'xr-links' : 'ar';
      return (
        <AdminTabbedContainer
          eyebrow="Spatial & XR Production"
          title="AR QuickLook & XR Links"
          subtitle="Manage paired .usdz/.glb QuickLook assets and generate signed client XR access links."
          tabs={[
            { key: 'ar', label: 'AR QuickLook Assets', icon: Box },
            { key: 'xr-links', label: 'XR Link Generator', icon: QrCode },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'VR Tour Builder', href: '/xr-world/virtual-tour/tour-builder' },
            { label: 'Pano2VR Showcase', href: '/virtual-tour/azure-sky-villa', external: true },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'xr-links' ? (
              <XRLinkGenerator projects={props.filteredProjects} />
            ) : (
              <ModelManager />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    // ===============================================================
    // GROUP 4: CONTENT & EXPERIENCE (CMS)
    // ===============================================================
    case 'cms':
    case 'cms-manager':
      return (
        <div className="space-y-5">
          <div className="rounded-lg bg-[#201f20] border border-[#353436] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#63D7E8] font-semibold">
                Content &amp; Experience (CMS)
              </div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-white">
                Master CMS &amp; Live Editor
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Orchestrate editorial blocks, publishing workflows, or jump directly into full-screen in-context visual editing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => props.setActiveSection('live-editor')}
              className="px-3.5 py-2 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 hover:bg-[#63D7E8]/25 text-xs font-mono font-semibold text-[#dbfcff] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <Eye className="w-3.5 h-3.5 text-[#63D7E8]" />
              <span>Launch Live Editor</span>
            </button>
          </div>
          <Suspense fallback={<SectionFallback />}>
            <MasterCMSEngine onOpenLiveEditor={() => props.setActiveSection('live-editor')} />
          </Suspense>
        </div>
      );

    case 'pages-cms':
    case 'pages':
    case 'pages-seo':
    case 'seo':
    case 'navigation':
    case 'testimonials':
    case 'social': {
      const tab = props.activeTab === 'seo' ? 'seo' : 'pages';
      return (
        <AdminTabbedContainer
          eyebrow="Content & Experience (CMS)"
          title="Pages, Templates & SEO"
          subtitle="Manage landing page templates, portfolio layouts, and bulk SEO metadata across all public routes."
          tabs={[
            { key: 'pages', label: 'Pages & Templates', icon: FileText },
            { key: 'seo', label: 'Pages Metadata & Bulk Status', icon: Table2 },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'View Portfolio', href: '/portfolio', external: true },
            { label: 'Live Editor', onClick: () => props.setActiveSection('live-editor') },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'seo' ? (
              <PagesMetadataTableView />
            ) : (
              <SuperAdminCMSManager key="cms-pages" initialTab="pages" />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'content-cms':
    case 'blog':
    case 'cms-services':
    case 'services-publishing': {
      const tab =
        props.activeTab === 'services-cms' || props.activeTab === 'services-publishing'
          ? props.activeTab
          : 'blog';
      return (
        <AdminTabbedContainer
          eyebrow="Content & Experience (CMS)"
          title="Blog & Services CMS"
          subtitle="Publish architectural journal articles, maintain service catalog copy, and toggle client-visible deliverables."
          tabs={[
            { key: 'blog', label: 'Blog Posts', icon: FileText },
            { key: 'services-cms', label: 'Services CMS', icon: Layers },
            { key: 'services-publishing', label: 'Services & Publishing', icon: Sliders },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'Open Public Blog', href: '/blog', external: true },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'services-cms' ? (
              <SuperAdminCMSManager key="cms-services" initialTab="services" />
            ) : tab === 'services-publishing' ? (
              <ServicesManager />
            ) : (
              <SuperAdminCMSManager key="cms-blog" initialTab="blog" />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'media-theme':
    case 'media':
    case 'asset-pipeline':
    case 'file-storage':
    case 'design-themes': {
      const tab =
        props.activeTab === 'asset-pipeline' ||
        props.activeTab === 'storage' ||
        props.activeTab === 'theme'
          ? props.activeTab
          : 'media';
      return (
        <AdminTabbedContainer
          eyebrow="Content & Experience (CMS)"
          title="Media, Storage & Theme"
          subtitle="Manage placeholder media libraries, Draco/KTX2 3D compression pipelines, multi-cloud buckets, and Obsidian theme tokens."
          tabs={[
            { key: 'media', label: 'Media & Placeholders', icon: Globe },
            { key: 'asset-pipeline', label: 'Asset Pipeline', icon: Box },
            { key: 'storage', label: 'Multi-Cloud Storage', icon: HardDrive },
            { key: 'theme', label: 'Theme & Layout', icon: Palette },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'asset-pipeline' ? (
              <ModelManager />
            ) : tab === 'storage' ? (
              <FileStorageManager projects={props.filteredProjects} />
            ) : tab === 'theme' ? (
              <SuperAdminCMSManager key="cms-theme" initialTab="theme-layout" />
            ) : (
              <SuperAdminCMSManager key="cms-media" initialTab="media" />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    // ===============================================================
    // GROUP 5: GOVERNANCE, CLOUD & INFRASTRUCTURE
    // ===============================================================
    case 'rbac':
    case 'super-admin-panel':
    case 'super-admin-users':
    case 'users':
    case 'clients':
    case 'permissions-matrix':
      return (
        <Suspense fallback={<SectionFallback />}>
          <div className="space-y-6">
            <CanonicalRbacMatrixTable />
            <SuperAdminPanel
              currentRoleView={props.activeRoleView}
              onSwitchRoleView={props.setActiveRoleView}
              initialTab="users"
              externalSearch={props.searchQuery}
            />
          </div>
        </Suspense>
      );

    case 'features':
    case 'super-admin-toggles':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="feature-toggles"
            externalSearch={props.searchQuery}
          />
        </Suspense>
      );

    case 'audit-health':
    case 'audit':
    case 'governance-audit':
    case 'super-admin-health': {
      const tab = props.activeTab === 'health' ? 'health' : 'audit';
      return (
        <AdminTabbedContainer
          eyebrow="Governance, Cloud & Infrastructure"
          title="Security, Audit & Health"
          subtitle="Inspect immutable security audit trails, role changes, global infrastructure uptime, and runtime error logs."
          tabs={[
            { key: 'audit', label: 'Security & Audit Log', icon: Shield },
            { key: 'health', label: 'Global Health & Error Logs', icon: Activity },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'health' ? (
              <SuperAdminPanel
                key="panel-health"
                currentRoleView={props.activeRoleView}
                onSwitchRoleView={props.setActiveRoleView}
                initialTab="system-health"
                externalSearch={props.searchQuery}
              />
            ) : (
              <SuperAdminGovernanceSuite
                initialTab="audit"
                externalSearch={props.searchQuery}
              />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'analytics':
    case 'super-admin-analytics':
    case 'super-analytics':
    case 'super-admin-revenue':
    case 'revenue':
    case 'ga4':
    case 'ga4-analytics':
    case 'ga4-credentials':
    case 'gtm':
    case 'gtm-settings': {
      const tab =
        props.activeTab === 'revenue' ||
        props.activeTab === 'ga4' ||
        props.activeTab === 'gtm'
          ? props.activeTab
          : 'analytics';
      return (
        <AdminTabbedContainer
          eyebrow="Governance, Cloud & Infrastructure"
          title="Analytics, Revenue & GA4/GTM"
          subtitle="Unified executive telemetry covering system & super-admin analytics, recurring revenue/MRR, Google Analytics 4, and Tag Manager."
          tabs={[
            { key: 'analytics', label: 'System & Super Admin Analytics', icon: BarChart3 },
            { key: 'revenue', label: 'Revenue & MRR', icon: DollarSign },
            { key: 'ga4', label: 'Google Analytics 4', icon: TrendingUp },
            { key: 'gtm', label: 'Google Tag Manager', icon: Tag },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'Dedicated Analytics View', href: '/app/super-admin/analytics' },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'revenue' ? (
              <SuperAdminPanel
                key="panel-revenue"
                currentRoleView={props.activeRoleView}
                onSwitchRoleView={props.setActiveRoleView}
                initialTab="revenue"
                externalSearch={props.searchQuery}
              />
            ) : tab === 'ga4' ? (
              <SuperAdminGA4Analytics />
            ) : tab === 'gtm' ? (
              <SuperAdminPanel
                key="panel-gtm"
                currentRoleView={props.activeRoleView}
                onSwitchRoleView={props.setActiveRoleView}
                initialTab="gtm-settings"
                externalSearch={props.searchQuery}
              />
            ) : (
              <SuperAdminPanel
                key="panel-analytics"
                currentRoleView={props.activeRoleView}
                onSwitchRoleView={props.setActiveRoleView}
                initialTab="analytics"
                externalSearch={props.searchQuery}
              />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'google-workspace':
      return (
        <Suspense fallback={<SectionFallback />}>
          <GoogleWorkspaceHub />
        </Suspense>
      );

    case 'google-drive':
      return (
        <Suspense fallback={<SectionFallback />}>
          <GoogleDriveAdminManager />
        </Suspense>
      );

    case 'platform-config':
    case 'ai-credentials':
    case 'ai-platform':
    case 'knowledge-manager':
    case 'messaging-settings':
    case 'live-chat-settings':
    case 'settings': {
      const validTabs = ['credentials', 'ai-platform', 'knowledge', 'messaging', 'live-chat', 'settings'];
      const tab = validTabs.includes(props.activeTab) ? props.activeTab : 'credentials';
      return (
        <AdminTabbedContainer
          eyebrow="Governance, Cloud & Infrastructure"
          title="AI, Credentials & Settings"
          subtitle="Configure AI providers & API credentials, knowledge bases, omnichannel messaging, live chat/Telegram, and global platform settings."
          tabs={[
            { key: 'credentials', label: 'AI & API Credentials', icon: KeyRound },
            { key: 'ai-platform', label: 'AI Platform', icon: Brain },
            { key: 'knowledge', label: 'Knowledge Manager', icon: Database },
            { key: 'messaging', label: 'Messaging', icon: MessageSquare },
            { key: 'live-chat', label: 'Live Chat & Telegram', icon: MessageSquare },
            { key: 'settings', label: 'Platform Settings', icon: Settings },
          ]}
          activeTab={tab}
          onTabChange={props.onSelectTab}
          quickActions={[
            { label: 'Google Drive Fleet', href: '/app/admin/workspace?tab=drive' },
          ]}
        >
          <Suspense fallback={<SectionFallback />}>
            {tab === 'ai-platform' ? (
              <AIDashboardPanel />
            ) : tab === 'knowledge' ? (
              <KnowledgeManager />
            ) : tab === 'messaging' ? (
              <MessagingSettings />
            ) : tab === 'live-chat' ? (
              <LiveChatSettings />
            ) : tab === 'settings' ? (
              <SettingsManager />
            ) : (
              <ApiCredentialsManager />
            )}
          </Suspense>
        </AdminTabbedContainer>
      );
    }

    case 'super-admin-governance':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminGovernance />
        </Suspense>
      );
    case 'core-systems-fleet':
      return (
        <Suspense fallback={<SectionFallback />}>
          <CoreSystemsFleet />
        </Suspense>
      );
    case 'super-admin-cms':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminCMS />
        </Suspense>
      );
    case 'xr-real-time-engine':
      return (
        <Suspense fallback={<SectionFallback />}>
          <XRRealTimeEngine />
        </Suspense>
      );
    case 'meetings-bookings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <MeetingsBookings />
        </Suspense>
      );
    case 'cloud-infrastructure':
      return (
        <Suspense fallback={<SectionFallback />}>
          <CloudInfrastructure />
        </Suspense>
      );
    default:
      return (
        <Suspense fallback={<SectionFallback />}>
          <DashboardOverview
            projects={props.filteredProjects}
            totalProjectsCount={props.projectsList.length}
            hasActiveFilters={props.activeFilterCount > 0}
            onResetFilters={props.handleResetFilters}
            selectedProjectId={props.selectedProjectId}
            onSelectProject={props.onInspectProject}
            onUpdateProject={props.onUpdateProject}
            onNavigateView={props.setActiveSection}
            onOpenHoursDrawer={props.onOpenHoursDrawer}
          />
        </Suspense>
      );
  }
}