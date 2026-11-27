'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { getNavigationForRole, normalizeUserRole, type UserRole } from '@/lib/rbac';
import { useTheme } from '@/lib/theme-provider';
import { useDashboardAnalytics } from '@/hooks/use-dashboard-analytics';
import { ViztrLogoMark } from '@/components/ui/Logo';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  Building2,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Database,
  File,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PenTool,
  Plus,
  Receipt,
  Search,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Sun,
  Target,
  User,
  Users,
  X,
} from 'lucide-react';

interface RoleLayoutProps {
  children: React.ReactNode;
  role: UserRole;
  title?: string;
}

const ROLE_META: Record<
  string,
  { label: string; accent: string; badge: string; home: string }
> = {
  super_admin: {
    label: 'Super Admin',
    accent: 'text-[#63D7E8] dark:text-[#63D7E8]',
    badge: 'bg-[#63D7E8]/15 text-[#0B7A8C] dark:text-[#63D7E8] border-[#0B7A8C]/30 dark:border-[#63D7E8]/30',
    home: '/admin/dashboard',
  },
  admin: {
    label: 'Studio Admin',
    accent: 'text-[#0B7A8C] dark:text-[#63D7E8]',
    badge: 'bg-[#0B7A8C]/12 dark:bg-[#63D7E8]/15 text-[#0B7A8C] dark:text-[#63D7E8] border-[#0B7A8C]/25 dark:border-[#63D7E8]/30',
    home: '/app/admin',
  },
  team: {
    label: 'Team & Creator',
    accent: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
    home: '/app/user',
  },
  user: {
    label: 'Team & Creator',
    accent: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
    home: '/app/user',
  },
  editor: {
    label: 'Editor',
    accent: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
    home: '/app/user',
  },
  client: {
    label: 'Client Portal',
    accent: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25',
    home: '/app/client',
  },
  viewer: {
    label: 'Client Viewer',
    accent: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25',
    home: '/app/client',
  },
  guest: {
    label: 'Workspace',
    accent: 'text-[#0B7A8C] dark:text-[#63D7E8]',
    badge: 'bg-zinc-500/12 text-zinc-700 dark:text-zinc-300 border-zinc-500/25',
    home: '/app/dashboard',
  },
};

const ICON_MAP: Record<string, React.ElementType> = {
  Activity,
  BarChart3,
  Box,
  Building2,
  Calendar,
  CheckCircle,
  CreditCard,
  Database,
  File,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  Image: ImageIcon,
  Layers,
  LayoutDashboard,
  MessageSquare,
  PenTool,
  Plus,
  Receipt,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Target,
  User,
  Users,
};

function buildBreadcrumbs(pathname: string, roleLabel: string) {
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: Array<{ label: string; href: string }> = [{ label: roleLabel, href: '/' + segments.slice(0, 2).join('/') }];
  if (segments.length > 2) {
    let acc = '/' + segments.slice(0, 2).join('/');
    for (let i = 2; i < segments.length; i++) {
      acc += '/' + segments[i];
      const label = segments[i]
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      crumbs.push({ label, href: acc });
    }
  }
  return crumbs;
}

export default function RoleLayout({ children, role }: RoleLayoutProps) {
  const pathname = usePathname() || '/';
  const { data: session } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const toggleTheme = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  const normalizedRole = normalizeUserRole(role);
  useDashboardAnalytics({ role: normalizedRole });
  const meta = ROLE_META[normalizedRole] || ROLE_META.user;
  const navigation = useMemo(() => getNavigationForRole(normalizedRole), [normalizedRole]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState('');

  const groupedNav = useMemo(() => {
    const groups = new Map<string, typeof navigation>();
    const q = quickFilter.trim().toLowerCase();
    for (const item of navigation) {
      if (q && !item.name.toLowerCase().includes(q)) continue;
      const g = item.group || 'Workspace';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(item);
    }
    return Array.from(groups.entries());
  }, [navigation, quickFilter]);

  const breadcrumbs = useMemo(() => buildBreadcrumbs(pathname, meta.label), [pathname, meta.label]);
  const displayName = session?.user?.name || `${meta.label} Workspace`;
  const displayEmail = session?.user?.email || 'Authenticated Session';
  const initials = displayName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8] transition-colors">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Fixed Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#FFFFFF] dark:bg-[#161A1E] border-r border-black/10 dark:border-white/10 transform transition-transform duration-200 lg:translate-x-0 flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand & Role Header */}
        <div className="h-16 px-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group">
            <ViztrLogoMark className="w-7 h-7 transition-transform group-hover:scale-105" />
            <span className="font-display font-semibold text-base tracking-tight">VizTR</span>
          </Link>
          <span
            className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase tracking-wider ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>

        {/* Sidebar Quick Filter */}
        <div className="px-3.5 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Jump to view..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
            />
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
          {groupedNav.map(([group, items]) => (
            <div key={group} className="space-y-1">
              <div className="px-2.5 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
                {group}
              </div>
              {items.map((item) => {
                const Icon = ICON_MAP[item.icon] || LayoutDashboard;
                const isExact = pathname === item.href;
                const isNested =
                  item.href !== '/app/admin' &&
                  item.href !== '/app/client' &&
                  item.href !== '/app/user' &&
                  pathname.startsWith(item.href + '/');
                const isActive = isExact || isNested;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0B7A8C]/12 dark:bg-[#63D7E8]/15 text-[#0B7A8C] dark:text-[#63D7E8] font-semibold'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Workspace Switcher / Editor Launch */}
        <div className="p-3.5 border-t border-black/10 dark:border-white/10 space-y-2 shrink-0">
          {normalizedRole !== 'client' && (
            <Link
              href="/creator/3d-editor"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <Box className="w-3.5 h-3.5" />
              Launch 3D / XR Studio
            </Link>
          )}
          <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500 px-1">
            <Link href="/studio" className="hover:text-[#0B7A8C] dark:hover:text-[#63D7E8] transition-colors">
              Studio
            </Link>
            <Link href="/xr-world" className="hover:text-[#0B7A8C] dark:hover:text-[#63D7E8] transition-colors">
              XR World
            </Link>
            <Link href="/portfolio" className="hover:text-[#0B7A8C] dark:hover:text-[#63D7E8] transition-colors">
              Portfolio
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top Bar Contract: Breadcrumbs left, controls right */}
        <header className="sticky top-0 z-30 h-16 bg-[#FFFFFF]/90 dark:bg-[#161A1E]/90 backdrop-blur-md border-b border-black/10 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle workspace navigation"
              className="lg:hidden p-2 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm truncate">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.href}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />}
                  <Link
                    href={crumb.href}
                    className={`truncate ${
                      idx === breadcrumbs.length - 1
                        ? 'font-semibold text-[#14171A] dark:text-white'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-[#0B7A8C] dark:hover:text-[#63D7E8]'
                    }`}
                  >
                    {crumb.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href={normalizedRole === 'client' ? '/app/client/messages' : '/app/admin/leads'}
              aria-label="Notifications"
              className="p-2 rounded-lg border border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <Bell className="w-4 h-4" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-md bg-[#0B7A8C]/15 dark:bg-[#63D7E8]/20 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center text-xs font-mono font-bold">
                  {initials}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold truncate max-w-[130px]">{displayName}</div>
                  <div className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                    {meta.label}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#FFFFFF] dark:bg-[#1B2025] border border-black/10 dark:border-white/10 shadow-xl py-1.5 z-50">
                    <div className="px-4 py-2.5 border-b border-black/10 dark:border-white/10">
                      <div className="text-xs font-semibold truncate">{displayName}</div>
                      <div className="text-[11px] font-mono text-neutral-500 truncate">{displayEmail}</div>
                    </div>
                    <Link
                      href={normalizedRole === 'client' ? '/app/client/profile' : `/app/${normalizedRole === 'admin' || normalizedRole === 'super_admin' ? 'admin' : 'user'}/settings`}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Settings className="w-3.5 h-3.5 text-neutral-400" />
                      Account Settings
                    </Link>
                    <Link
                      href="/app/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Layers className="w-3.5 h-3.5 text-neutral-400" />
                      Workspace Hub
                    </Link>
                    <div className="my-1 border-t border-black/10 dark:border-white/10" />
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: '/login' })}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}