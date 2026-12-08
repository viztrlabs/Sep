'use client';

import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Box as Cube,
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
// LAZY-LOADED HEAVY COMPONENTS
// =====================================================================

const SuperAdminPanel = lazy(() => import('@/components/admin/SuperAdminPanel').then(m => ({ default: m.default })));
const DocStudioCRMFull = lazy(() => import('@/components/admin/DocStudioCRM').then(m => ({ default: m.default })));
const SuperAdminCMSManager = lazy(() => import('@/components/admin/SuperAdminCMSManager').then(m => ({ default: m.default })));
const PagesMetadataTableView = lazy(() => import('@/components/admin/PagesMetadataTableView').then(m => ({ default: m.default })));
const MasterCMSEngine = lazy(() => import('@/components/admin/MasterCMSEngine').then(m => ({ default: m.default })));
const SuperAdminProjectManager = lazy(() => import('@/components/admin/SuperAdminProjectManager').then(m => ({ default: m.default })));
const ProjectManagementSystem = lazy(() => import('@/components/admin/ProjectManagementSystem').then(m => ({ default: m.default })));
const XRLinkGenerator = lazy(() => import('@/components/admin/XRLinkGenerator').then(m => ({ default: m.default })));
const TourShowcaseFleet = lazy(() => import('@/components/admin/TourShowcaseFleet').then(m => ({ default: m.default })));
const GaussianSplatFleet = lazy(() => import('@/components/admin/GaussianSplatFleet').then(m => ({ default: m.default })));
const FileStorageManager = lazy(() => import('@/components/admin/FileStorageManager').then(m => ({ default: m.default })));
const GoogleDriveAdminManager = lazy(() => import('@/components/admin/GoogleDriveAdminManager').then(m => ({ default: m.default })));
const GoogleWorkspaceHub = lazy(() => import('@/components/workspace/GoogleWorkspaceHub').then(m => ({ default: m.default })));
const GoogleMeetAdminManager = lazy(() => import('@/components/admin/GoogleMeetAdminManager').then(m => ({ default: m.default })));
const PlayCanvasEngineDashboardTile = lazy(() => import('@/components/admin/PlayCanvasEngineDashboardTile').then(m => ({ default: m.default })));
const ApiCredentialsManager = lazy(() => import('@/components/admin/ApiCredentialsManager').then(m => ({ default: m.default })));
const AIDashboardPanel = lazy(() => import('@/components/admin/AIDashboardPanel').then(m => ({ default: m.default })));
const ClientDiscoveryManager = lazy(() => import('@/components/admin/ClientDiscoveryManager').then(m => ({ default: m.default })));
const BookingManager = lazy(() => import('@/components/admin/BookingManager').then(m => ({ default: m.default })));
const ContactManager = lazy(() => import('@/components/admin/ContactManager').then(m => ({ default: m.default })));
const MessagingSettings = lazy(() => import('@/components/admin/MessagingSettings').then(m => ({ default: m.default })));
const KnowledgeManager = lazy(() => import('@/components/admin/KnowledgeManager').then(m => ({ default: m.default })));
const SettingsManager = lazy(() => import('@/components/admin/SettingsManager').then(m => ({ default: m.default })));
const LiveChatSettings = lazy(() => import('@/components/admin/LiveChatSettings').then(m => ({ default: m.default })));
const VRSessionMonitor = lazy(() => import('@/components/admin/VRSessionMonitor').then(m => ({ default: m.default })));
const SuperAdminGovernanceSuite = lazy(() =>
  import('@/components/admin/SuperAdminGovernanceSuite').then((m) => ({ default: m.default }))
);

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
  | 'splat-engine'
  | 'virtual-tour-config'
  | 'tour-showcase-fleet'
  | 'playcanvas-engine'
  | 'ai-platform'
  | 'messaging-settings'
  | 'knowledge-manager'
  | string;

const SIDEBAR_SECTIONS = [
  {
    title: 'Overview & Pipelines',
    items: [
      { id: 'dashboard', label: 'Platform Overview', icon: Activity },
      { id: 'projects', label: 'Commissions & Pipelines', icon: Database },
    ],
  },
  {
    title: 'Super Admin Governance',
    items: [
      { id: 'governance-orgs', label: 'Organizations & RBAC', icon: Building },
      { id: 'governance-audit', label: 'Security & Audit Log', icon: Shield },
      { id: 'super-admin-panel', label: 'Master Super Admin Panel', icon: Shield },
      { id: 'super-admin-users', label: 'Manage Admins & Users', icon: Users },
      { id: 'super-admin-analytics', label: 'System Analytics', icon: TrendingUp },
      { id: 'super-admin-revenue', label: 'Revenue & MRR Tracking', icon: DollarSign },
      { id: 'super-admin-toggles', label: 'Feature Toggles Switchboard', icon: SlidersHorizontal },
      { id: 'super-admin-health', label: 'Global Health & Error Logs', icon: Activity },
      { id: 'vr-session-monitor', label: 'VR Session Monitor', icon: Headset },
      { id: 'client-discovery', label: 'Client Discovery Form', icon: FileCheck },
      { id: 'inquiries', label: 'Contact Submissions', icon: Mail },
    ],
  },
  {
    title: 'Core Systems Fleet',
    items: [
      { id: 'spatial-pipeline', label: 'Pano2VR & Spatial Releases', icon: Globe },
      { id: 'project-management', label: 'Project Management', icon: FolderKanban },
      { id: 'services-publishing', label: 'Services & Publishing', icon: Layers },
      { id: 'xr-links', label: 'XR Link Generator', icon: Box },
      { id: 'file-storage', label: 'Multi-Cloud File Storage', icon: HardDrive },
      { id: 'asset-pipeline', label: 'Asset Pipeline', icon: Box },
    ],
  },
  {
    title: 'Super Admin CMS Suite',
    items: [
      { id: 'cms-manager', label: 'Master CMS Engine', icon: Shield },
      { id: 'live-editor', label: 'Live Editor', icon: Eye },
      { id: 'pages', label: 'Pages & Templates', icon: FileText, href: '/portfolio' },
      { id: 'pages-seo', label: 'Pages Metadata & Bulk Status', icon: Table2 },
      { id: 'blog', label: 'Blog Posts', icon: FileText, href: '/blog' },
      { id: 'cms-services', label: 'Services CMS', icon: Layers },
      { id: 'media', label: 'Media & Placeholders', icon: Globe },
      { id: 'design-themes', label: 'Theme & Layout', icon: Palette },
    ],
  },
  {
    title: 'Doc Studio & CRM',
    items: [
      { id: 'doc-studio-crm', label: 'Doc Studio & CRM', icon: FileText, href: '/app/admin/workspace?tab=docs' },
    ],
  },
  {
    title: 'XR Real-Time Engine',
    items: [
      { id: 'vr-configurator', label: 'VR Tour Builder', icon: Headset, href: '/xr-world/virtual-tour/tour-builder' },
      { id: 'tour-showcase-fleet', label: 'Tour Showcase Fleet', icon: Layers },
      { id: 'ar', label: 'AR QuickLook Assets', icon: Box },
      { id: 'splat-engine', label: 'Gaussian Splat Engine', icon: Cube, href: '/xr-world/vizsplat/editor' },
      { id: 'virtual-tour-config', label: 'Direct Pano2VR Tour', icon: Globe, href: '/virtual-tour/azure-sky-villa' },
    ],
  },
  {
    title: 'Meetings & Bookings',
    items: [
      { id: 'google-meet', label: 'Google Meet Fleet', icon: Video, href: '/book-consultation' },
      { id: 'bookings', label: 'All Bookings', icon: Calendar, href: '/book-consultation' },
      { id: 'support', label: 'Support Tickets', icon: LifeBuoy, href: '/app/admin/support' },
    ],
  },
  {
    title: 'Cloud Infrastructure',
    items: [
      { id: 'google-workspace', label: 'Google Workspace Hub', icon: Globe, href: '/app/admin/workspace' },
      { id: 'google-drive', label: 'Google Drive Fleet', icon: HardDrive, href: '/app/admin/workspace?tab=drive' },
      { id: 'ai-credentials', label: 'AI & API Credentials', icon: KeyRound },
      { id: 'messaging-settings', label: 'Messaging Settings', icon: MessageSquare },
      { id: 'live-chat-settings', label: 'Live Chat & Telegram', icon: MessageSquare },
      { id: 'knowledge-manager', label: 'Knowledge Manager', icon: Database },
      { id: 'playcanvas-engine', label: 'PlayCanvas XR Engine', icon: Cube },
      { id: 'settings', label: 'Platform Settings', icon: Settings },
      { id: 'ai-platform', label: 'AI Platform', icon: Brain },
      { id: 'super-analytics', label: 'Super Admin Analytics', icon: BarChart3, href: '/app/super-admin/analytics' },
    ],
  },
  {
    title: 'Google Analytics',
    items: [
      { id: 'ga4-analytics', label: 'Google Analytics 4', icon: TrendingUp },
      { id: 'gtm-settings', label: 'Google Tag Manager', icon: Tag },
    ],
  },
];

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
        <div className="p-6 rounded-xl bg-[#201f20] border border-[#353436] text-center space-y-3">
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
              className="px-3.5 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white hover:border-[#dbfcff] cursor-pointer"
            >
              Retry Section
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-1.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer"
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
  leftPanelOpen, 
  setLeftPanelOpen, 
  rightPanelOpen, 
  setRightPanelOpen,
  setMobileSidebarOpen,
  showToast,
  user,
  activityCount,
  saved,
}: {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  leftPanelOpen: boolean;
  setLeftPanelOpen: (v: boolean) => void;
  rightPanelOpen: boolean;
  setRightPanelOpen: (v: boolean) => void;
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
          onClick={() => setMobileSidebarOpen(true)}
          className="md:hidden p-2 rounded-lg bg-[#131314] border border-[#353436] text-white"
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
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <div
          role="status"
          aria-live="polite"
          data-testid="admin-save-indicator"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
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
          onClick={() => setLeftPanelOpen(!leftPanelOpen)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors flex items-center gap-1.5 cursor-pointer ${
            leftPanelOpen
              ? 'bg-[#dbfcff]/20 text-[#dbfcff] border-[#dbfcff]/40'
              : 'bg-[#131314] text-[#A1A1AA] border-[#353436] hover:text-white'
          }`}
          title="Toggle Left Filter Panel"
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Filters</span>
        </button>
        <button
          type="button"
          onClick={() => setRightPanelOpen(!rightPanelOpen)}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors flex items-center gap-1.5 cursor-pointer ${
            rightPanelOpen
              ? 'bg-[#dbfcff]/20 text-[#dbfcff] border-[#dbfcff]/40'
              : 'bg-[#131314] text-[#A1A1AA] border-[#353436] hover:text-white'
          }`}
          title="Toggle Right Hours & Pipeline Inspector"
        >
          <Clock className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Hours & Pipeline</span>
        </button>
        <button
          onClick={() => showToast('Cluster healthy: 0 critical pipeline alerts.', 'info')}
          className="p-2 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white relative cursor-pointer"
          title={activityCount > 0 ? `${activityCount} live activity updates` : 'Notifications'}
        >
          <Bell className="w-4 h-4" />
          {activityCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#dbfcff] text-black text-[9px] font-mono font-bold flex items-center justify-center">
              {activityCount > 99 ? '99+' : activityCount}
            </span>
          ) : (
            <span className="w-2 h-2 rounded-full bg-[#dbfcff] absolute top-1.5 right-1.5" />
          )}
        </button>
        <div className="flex items-center gap-2 pl-2 border-l border-[#353436]">
          <div className="w-8 h-8 rounded-full bg-[#dbfcff]/20 border border-[#dbfcff]/40 flex items-center justify-center text-xs font-mono font-bold text-[#dbfcff]">SA</div>
          <div className="hidden xl:block text-left">
            <div className="text-xs font-mono font-bold text-white">SuperAdmin Master</div>
            <div className="text-[10px] font-mono text-[#dbfcff]">Full Authority</div>
          </div>
        </div>
        <Link
          href="/client-dashboard"
          className="px-3 py-1.5 rounded-lg bg-[#353436] hover:bg-[#dbfcff] hover:text-black border border-[#353436] text-xs font-mono font-bold text-white transition-all"
          title="Switch to Client Portal View"
        >
          Client View &rarr;
        </Link>
      </div>
    </header>
  );
}

// =====================================================================
// ADMIN SIDEBAR COMPONENT
// =====================================================================

function AdminSidebar({
  activeSection,
  setActiveSection,
  mobileSidebarOpen,
  setMobileSidebarOpen,
  collapsed,
  setCollapsed,
}: {
  activeSection: ActiveSection;
  setActiveSection: (s: ActiveSection) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (v: boolean) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}) {
  const router = useRouter();
  return (
    <>
      <aside
        className={`flex flex-col justify-between overflow-y-auto shrink-0 transition-all z-30 duration-300 ${
          mobileSidebarOpen
            ? 'fixed inset-y-16 left-0 shadow-2xl z-50 w-[240px]'
            : collapsed
            ? 'w-[64px] hidden md:flex'
            : 'w-[240px] hidden md:flex'
        }`}
      >
        <div className="p-3.5 space-y-5">
          {/* Collapse toggle button */}
          <button
            type="button"
            className="w-full flex items-center justify-between p-2 rounded-lg bg-[#131314] border border-[#353436] cursor-pointer hover:bg-[#353436] transition-colors"
            onClick={() => setCollapsed(!collapsed)}
          >
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#A1A1AA]">
              {collapsed ? 'Expand' : 'Collapse'}
            </span>
            <ChevronRight className={`w-4 h-4 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
          </button>

          {SIDEBAR_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-1">
              <h4 className="text-[11px] font-mono font-semibold text-[#71717A] px-2 whitespace-nowrap">
                {section.title}
              </h4>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  const targetHref = (item as { href?: string }).href;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (targetHref) {
                          router.push(targetHref);
                        } else {
                          setActiveSection(item.id);
                        }
                        setMobileSidebarOpen(false);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-lg text-xs font-mono transition-colors text-left cursor-pointer w-full px-2.5 py-1.5 whitespace-nowrap ${
                        isActive
                          ? 'bg-[#131314] text-[#dbfcff] font-semibold border border-[#dbfcff]/30'
                          : 'text-[#A1A1AA] hover:text-white hover:bg-[#131314]/60 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 flex items-center justify-center shrink-0">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#dbfcff]' : 'text-[#71717A]'}`} />
                        </span>
                        <span className={collapsed ? 'hidden' : 'truncate'}>
                          {item.label}
                        </span>
                      </span>
                      {targetHref && !collapsed && (
                        <ExternalLink className="w-3 h-3 text-[#71717A] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-[#353436] text-[11px] font-mono text-[#A1A1AA] flex items-center justify-between whitespace-nowrap">
          <Link href="/app/admin/workspace" className="hover:text-[#dbfcff] transition-colors truncate">
            Workspace Hub
          </Link>
          <span className="text-[#71717A]">RBAC Active</span>
        </div>
      </aside>
      
      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-40 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
    </>
  );
}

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
  const [activeSection, setActiveSection] = useState<ActiveSection>('dashboard');
  const [activeRoleView, setActiveRoleView] = useState<'super_admin' | 'admin' | 'user' | 'client'>('super_admin');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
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

  useDashboardAnalytics({ role: 'super_admin', activeSection });

  // --- Phase 2 Task 2: Supabase Realtime wiring (admin scope) ---
  // The shared data provider lives in this layout, so the subscription lives
  // here. The shared hook writes raw rows into the store first; this callback
  // then (a) overwrites raw `projects` rows with the normalized ManagedProject
  // via `upsertProject`, and (b) fires toasts/counters. No polling — the hook's
  // channels cover every operational table.
  useAdminRealtime((table, payload) => {
    if (table === 'projects' && payload?.eventType !== 'DELETE' && payload?.new?.id) {
      useAppStore.getState().upsertProject(mapApiProjectToManagedProject(payload.new));
    }
    if (table === 'activity_logs' && payload?.eventType === 'INSERT') {
      const action = payload?.new?.action ?? 'activity';
      showToast(`Live activity: ${action}`, 'info');
    }
  });

  // Canonical realtime slices. projectsList is derived from the store's
  // projects slice through the boundary mapper (no casts), so admin sections
  // render live, fully-shaped ManagedProjects without refresh. The remaining
  // slices are consumed via sectionProps below (activityFeed also feeds the
  // top-bar live counter).
  const rawProjects = useAppStore((s) => s.projects);
  const projectsList: ManagedProject[] =
    rawProjects.length > 0
      ? rawProjects.map(mapApiProjectToManagedProject)
      : INITIAL_MANAGED_PROJECTS;
  // NOTE: experiences/assets/deliverables have no unscoped (admin-global)
  // hydration endpoint — /api/experiences, /api/assets and /api/deliverables
  // all require a projectId — so these slices are realtime-only until an
  // admin-global endpoint exists.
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

  // Sync activeSection from ?section=... query param (deep-link support)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const section = sp.get('section');
    if (!section) return;
    const known = SIDEBAR_SECTIONS.some((g) => g.items.some((i) => i.id === section));
    if (known) {
      setActiveSection(section as ActiveSection);
    }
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

  const handleResetFilters = () => {
    setFilterCriteria({
      searchQuery: '',
      projectType: 'all',
      status: 'all',
      paymentStatus: 'all',
      category: 'all',
      budgetTier: 'all',
    });
    showToast('Filters reset.', 'info');
  };

  const totalRevenue = projectsList.reduce((acc, p) => acc + p.bookingAmount, 0);
  const totalHoursLogged = projectsList.reduce((acc, p) => acc + p.hoursMonitoring.hoursSpent, 0);
  const totalEstimatedHours = projectsList.reduce((acc, p) => acc + p.hoursMonitoring.estimatedHours, 0);
  const wipCount = projectsList.filter((p) => p.status === 'Work in Progress').length;
  const completeCount = projectsList.filter((p) => p.status === 'Complete').length;
  const activeProjectsCount = projectsList.filter((p) => p.status === 'Work in Progress' || p.status === 'Client Review').length;

  const sectionProps = {
    projectsList,
    selectedProjectId,
    setSelectedProjectId,
    setActiveSection,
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
    // Live store slices available to every section render path (Task 3
    // consumers read experiences/assets/deliverables from here; activityFeed
    // additionally feeds the top-bar live counter above).
    experiences,
    assets,
    deliverables,
    activityFeed,
    feedbackItems,
  };

  if (activeSection === 'live-editor') {
    return <InContextEditor onExit={() => setActiveSection('cms-manager')} />;
  }

  return (
    <div className="min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col w-full">
      <AdminTopBar
        searchQuery={searchQuery}
        setSearchQuery={(q) => {
          setSearchQuery(q);
          setFilterCriteria((prev) => ({ ...prev, searchQuery: q }));
        }}
        leftPanelOpen={leftPanelOpen}
        setLeftPanelOpen={setLeftPanelOpen}
        rightPanelOpen={rightPanelOpen}
        setRightPanelOpen={setRightPanelOpen}
        setMobileSidebarOpen={setMobileSidebarOpen}
        showToast={showToast}
        user={user}
        activityCount={activityFeed.length}
        saved={saved}
      />
      <div className="flex-1 flex overflow-hidden w-full max-w-[2400px] mx-auto">
        <AdminSidebar
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          mobileSidebarOpen={mobileSidebarOpen}
          setMobileSidebarOpen={setMobileSidebarOpen}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
        />
        <CollapsibleLeftFilterPanel
          isOpen={leftPanelOpen}
          onToggle={() => setLeftPanelOpen(!leftPanelOpen)}
          projects={projectsList}
          selectedProjectId={selectedProjectId}
          onSelectProject={(id) => {
            setSelectedProjectId(id);
            setActiveSection('projects');
          }}
          filters={filterCriteria}
          onFilterChange={setFilterCriteria}
          onResetFilters={handleResetFilters}
          userRole="SUPER_ADMIN"
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSection}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="space-y-8"
            >
              <SectionErrorBoundary resetKey={activeSection}>
                <Suspense fallback={<SectionFallback />}>
                  {renderSection(activeSection, sectionProps)}
                </Suspense>
              </SectionErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
        {/* Selected project resolves after store hydration; until then the
            inspector has nothing to show (it requires a project). */}
        {selectedProject && (
          <CollapsibleRightInspectorPanel
            isOpen={rightPanelOpen}
            onToggle={() => setRightPanelOpen(!rightPanelOpen)}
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
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  setActiveSection: (s: ActiveSection) => void;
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
    case 'dashboard':
      return (
        <Suspense fallback={<SectionFallback />}>
          <DashboardOverview />
        </Suspense>
      );
    case 'governance-orgs':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminGovernanceSuite initialTab="organizations" />
        </Suspense>
      );
    case 'governance-audit':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminGovernanceSuite initialTab="audit" />
        </Suspense>
      );
    case 'super-admin-panel':
    case 'super-admin-users':
    case 'users':
    case 'clients':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="users"
          />
        </Suspense>
      );
    case 'super-admin-analytics':
    case 'analytics':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="analytics"
          />
        </Suspense>
      );
    case 'super-admin-revenue':
    case 'revenue':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="revenue"
          />
        </Suspense>
      );
    case 'super-admin-toggles':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="feature-toggles"
          />
        </Suspense>
      );
    case 'super-admin-health':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="system-health"
          />
        </Suspense>
      );
    case 'gtm-settings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
            initialTab="gtm-settings"
          />
        </Suspense>
      );
    case 'vr-session-monitor':
      return (
        <Suspense fallback={<SectionFallback />}>
          <div className="space-y-6">
            <SuperAdminGovernanceSuite initialTab="sessions" />
            <VRSessionMonitor />
          </div>
        </Suspense>
      );
    case 'inquiries':
      return (
        <Suspense fallback={<SectionFallback />}>
          <ContactManager />
        </Suspense>
      );
    case 'project-management':
    case 'projects':
    case 'admins':
      return (
        <Suspense fallback={<SectionFallback />}>
          <ProjectManagementSystem
            projects={props.projectsList}
            onAddProject={props.onAddProject}
            onUpdateProject={props.onUpdateProject}
            onDeleteProject={props.onDeleteProject}
          />
        </Suspense>
      );
    case 'xr-links':
      return (
        <Suspense fallback={<SectionFallback />}>
          <XRLinkGenerator projects={props.projectsList} />
        </Suspense>
      );
    case 'spatial-pipeline':
      return <SpatialPipelineManager onToast={props.showToast} />;
    case 'virtual-tour-config':
      return <SpatialPipelineManager onToast={props.showToast} />;
    case 'tour-showcase-fleet':
      return (
        <Suspense fallback={<SectionFallback />}>
          <TourShowcaseFleet />
        </Suspense>
      );
    case 'splat-engine':
      return (
        <Suspense fallback={<SectionFallback />}>
          <GaussianSplatFleet />
        </Suspense>
      );
    case 'file-storage':
      return (
        <Suspense fallback={<SectionFallback />}>
          <FileStorageManager projects={props.projectsList} />
        </Suspense>
      );
    case 'super-admin-crud':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminProjectManager
            projects={props.projectsList}
            onAddProject={props.onAddProject}
            onUpdateProject={props.onUpdateProject}
            onDeleteProject={props.onDeleteProject}
          />
        </Suspense>
      );
    case 'cms-manager':
      return (
        <Suspense fallback={<SectionFallback />}>
          <MasterCMSEngine onOpenLiveEditor={() => props.setActiveSection('live-editor')} />
        </Suspense>
      );
    case 'pages-seo':
      return (
        <Suspense fallback={<SectionFallback />}>
          <PagesMetadataTableView />
        </Suspense>
      );
    case 'pages':
    case 'blog':
    case 'cms-services':
    case 'media':
    case 'design-themes':
    case 'seo':
    case 'testimonials':
    case 'navigation':
    case 'social':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminCMSManager />
        </Suspense>
      );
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
    case 'bookings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <BookingManager />
        </Suspense>
      );
    case 'google-meet':
      return (
        <Suspense fallback={<SectionFallback />}>
          <GoogleMeetAdminManager isSuperAdmin={true} />
        </Suspense>
      );
    case 'doc-studio-crm':
      return (
        <Suspense fallback={<SectionFallback />}>
          <DocStudioCRMFull />
        </Suspense>
      );
    case 'playcanvas-engine':
      return (
        <Suspense fallback={<SectionFallback />}>
          <PlayCanvasEngineDashboardTile />
        </Suspense>
      );
    case 'ai-platform':
      return (
        <Suspense fallback={<SectionFallback />}>
          <AIDashboardPanel />
        </Suspense>
      );
    case 'messaging-settings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <MessagingSettings />
        </Suspense>
      );
    case 'live-chat-settings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <LiveChatSettings />
        </Suspense>
      );
    case 'knowledge-manager':
      return (
        <Suspense fallback={<SectionFallback />}>
          <KnowledgeManager />
        </Suspense>
      );
    case 'settings':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SettingsManager />
        </Suspense>
      );
    case 'client-discovery':
      return (
        <Suspense fallback={<SectionFallback />}>
          <ClientDiscoveryManager />
        </Suspense>
      );
    case 'asset-pipeline':
      return (
        <div className="space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#dbfcff] font-bold uppercase">
              <Box className="w-4 h-4" />
              <span>ASSET PIPELINE</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
              3D Asset Loading & Compression Pipeline
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Auto-detects GLB/GLTF formats with Draco geometry compression, KTX2 texture transcoding, and Meshopt mesh optimization.
            </p>
          </div>
          <ModelManager />
        </div>
      );
    case 'vr-configurator':
    case 'ar':
    case 'models':
      return (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-display text-white">Spatial 3D & WebXR Asset Manager</h2>
            <p className="text-xs text-[#A1A1AA]">Upload GLB/GLTF geometry, inspect Draco polygon compression, and toggle WebXR surface anchoring.</p>
          </div>
          <ModelManager />
        </div>
      );
    case 'services-publishing':
      return (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-display text-white">Services & Publishing</h2>
            <p className="text-xs text-[#A1A1AA]">
              Enable or pause purchased services per project and control which experiences are visible to the client.
            </p>
          </div>
          <ServicesManager />
        </div>
      );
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
    case 'super-analytics':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminPanel
            currentRoleView={props.activeRoleView}
            onSwitchRoleView={props.setActiveRoleView}
          />
        </Suspense>
      );
    case 'ai-credentials':
      return (
        <Suspense fallback={<SectionFallback />}>
          <ApiCredentialsManager />
        </Suspense>
      );
    case 'ga4-analytics':
      return (
        <Suspense fallback={<SectionFallback />}>
          <SuperAdminGA4Analytics />
        </Suspense>
      );
    default:
      return (
        <Suspense fallback={<SectionFallback />}>
          <DashboardOverview />
        </Suspense>
      );
  }
}