'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Box,
  Building,
  Calendar,
  ChevronRight,
  Database,
  ExternalLink,
  FileCheck,
  FileText,
  Globe,
  HardDrive,
  Headset,
  KeyRound,
  Shield,
  SlidersHorizontal,
  Table2,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface AdminSidebarItem {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  queryMode?: 'view' | 'section';
  defaultTab?: string;
  badge?: string;
  tooltip?: string;
}

export interface AdminSidebarGroup {
  title: string;
  items: AdminSidebarItem[];
}

export const ADMIN_SIDEBAR_GROUPS: AdminSidebarGroup[] = [
  {
    title: 'Executive & Pipeline',
    items: [
      { id: 'overview', label: 'Platform Overview', icon: Activity, queryMode: 'view' },
      { id: 'commissions', label: 'Commissions & Projects', icon: Database, queryMode: 'view' },
      { id: 'sessions', label: 'Live XR Sessions', icon: Headset, queryMode: 'view' },
    ],
  },
  {
    title: 'Studio Operations & CRM',
    items: [
      { id: 'organizations', label: 'Client Organizations', icon: Building, queryMode: 'view' },
      { id: 'discovery', label: 'Inbound Quotes & Discovery', icon: FileCheck, queryMode: 'view' },
      { id: 'bookings', label: 'Meetings, Bookings & Support', icon: Calendar, queryMode: 'view' },
      {
        id: 'doc-studio-crm',
        label: 'Doc Studio & CRM',
        icon: FileText,
        href: '/app/admin/workspace?tab=docs',
      },
    ],
  },
  {
    title: 'Spatial & XR Production',
    items: [
      {
        id: 'spatial-pipeline',
        label: 'Spatial Releases (Pano2VR)',
        icon: Globe,
        queryMode: 'section',
        badge: '5 XR',
        tooltip: 'Virtual Tour, Virtual Reality, WebXR, VizSplat & Tabletop AR',
      },
      {
        id: 'vr-configurator',
        label: 'VR Tour Builder',
        icon: Headset,
        href: '/xr-world/virtual-tour/tour-builder',
      },
      {
        id: 'ar-links',
        label: 'AR QuickLook & XR Links',
        icon: Box,
        queryMode: 'view',
      },
    ],
  },
  {
    title: 'Content & Experience (CMS)',
    items: [
      { id: 'cms', label: 'Master CMS & Live Editor', icon: Shield, queryMode: 'view' },
      { id: 'pages-cms', label: 'Pages, Templates & SEO', icon: Table2, queryMode: 'view' },
      { id: 'content-cms', label: 'Blog & Services CMS', icon: FileText, queryMode: 'view' },
      { id: 'media-theme', label: 'Media, Storage & Theme', icon: HardDrive, queryMode: 'view' },
    ],
  },
  {
    title: 'Governance, Cloud & Infrastructure',
    items: [
      { id: 'rbac', label: '7-Role RBAC & Users', icon: Users, queryMode: 'view' },
      { id: 'features', label: 'Feature Switchboard', icon: SlidersHorizontal, queryMode: 'view' },
      { id: 'audit-health', label: 'Security, Audit & Health', icon: Shield, queryMode: 'view' },
      { id: 'analytics', label: 'Analytics, Revenue & GA4/GTM', icon: BarChart3, queryMode: 'view' },
      {
        id: 'platform-config',
        label: 'AI, Credentials & Settings',
        icon: KeyRound,
        queryMode: 'view',
      },
    ],
  },
];

export interface AdminSidebarProps {
  activeSection: string;
  onSelectSection: (section: string, tab?: string) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (v: boolean) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}

export default function AdminSidebar({
  activeSection,
  onSelectSection,
  mobileSidebarOpen,
  setMobileSidebarOpen,
  collapsed,
  setCollapsed,
}: AdminSidebarProps) {
  const router = useRouter();

  return (
    <>
      <aside
        aria-label="Super Admin Navigation"
        className={`flex flex-col justify-between overflow-y-auto shrink-0 border-r border-[#353436] bg-[#171718] transition-all z-30 duration-300 ${
          mobileSidebarOpen
            ? 'fixed inset-y-16 left-0 shadow-2xl z-50 w-[264px]'
            : collapsed
            ? 'w-[64px] hidden md:flex'
            : 'w-[264px] hidden md:flex'
        }`}
      >
        <div className="p-3 space-y-4">
          {/* Collapse toggle button */}
          <button
            type="button"
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-md bg-[#131314] border border-[#353436] cursor-pointer hover:border-[#63D7E8]/40 hover:bg-[#201f20] transition-colors"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {!collapsed && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#A1A1AA]">
                Navigation
              </span>
            )}
            <ChevronRight
              className={`w-4 h-4 text-[#A1A1AA] transition-transform duration-300 ${
                collapsed ? 'mx-auto' : 'rotate-180'
              }`}
            />
          </button>

          {ADMIN_SIDEBAR_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed ? (
                <h4 className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#71717A] px-2.5 pt-1 truncate">
                  {group.title}
                </h4>
              ) : (
                <div className="h-px bg-[#353436]/70 mx-2 my-1" />
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = !item.href && activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={collapsed ? item.label : item.tooltip}
                      onClick={() => {
                        if (item.href) {
                          router.push(item.href);
                        } else {
                          onSelectSection(item.id, item.defaultTab);
                        }
                        setMobileSidebarOpen(false);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-md text-xs font-mono transition-colors text-left cursor-pointer w-full px-2.5 py-1.5 whitespace-nowrap ${
                        isActive
                          ? 'bg-[#63D7E8]/15 text-[#dbfcff] font-semibold border border-[#63D7E8]/40'
                          : 'text-[#A1A1AA] hover:text-white hover:bg-[#201f20] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 flex items-center justify-center shrink-0">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? 'text-[#63D7E8]' : 'text-[#71717A]'
                            }`}
                          />
                        </span>
                        <span className={collapsed ? 'hidden' : 'truncate'}>{item.label}</span>
                      </span>
                      {!collapsed && item.badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#131314] border border-[#353436] text-[9px] font-mono text-[#63D7E8] shrink-0">
                          {item.badge}
                        </span>
                      )}
                      {item.href && !collapsed && (
                        <ExternalLink className="w-3 h-3 text-[#71717A] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-[#353436] bg-[#131314] text-[11px] font-mono text-[#A1A1AA] flex items-center justify-between whitespace-nowrap">
          {collapsed ? (
            <Link
              href="/app/admin/workspace"
              title="Google Workspace Hub"
              className="mx-auto text-[#71717A] hover:text-[#dbfcff] transition-colors"
            >
              <Globe className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/app/admin/workspace"
                className="hover:text-[#dbfcff] transition-colors truncate"
              >
                Workspace Hub
              </Link>
              <span className="text-[#63D7E8] text-[10px]">5 Groups · 19 Modules</span>
            </>
          )}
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
