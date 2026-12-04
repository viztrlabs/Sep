'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { getNavigationForRole, normalizeUserRole, type UserRole } from '@/lib/rbac';
import { useTheme } from '@/lib/theme-provider';
import { useDashboardAnalytics } from '@/hooks/use-dashboard-analytics';
import { ViztrLogoMark } from '@/components/ui/Logo';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { createClient as createSupabaseBrowserClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import PreviewRoleBar from '@/components/dashboard/PreviewRoleBar';
import {
  Activity,
  BarChart3,
  Bell,
  Box,
  Building2,
  Calendar,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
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

const ROLE_META: Record<string, { label: string; home: string }> = {
  super_admin: { label: 'Super Admin', home: '/app/super-admin' },
  admin: { label: 'Admin / PM', home: '/app/admin' },
  team: { label: 'Editor / Builder', home: '/app/builder' },
  user: { label: 'Editor / Builder', home: '/app/builder' },
  editor: { label: 'Editor / Builder', home: '/app/builder' },
  client: { label: 'Client Portal', home: '/app/client' },
  viewer: { label: 'Client Portal', home: '/app/client' },
  guest: { label: 'Workspace', home: '/app/account' },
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
  if (segments.length === 0) return [{ label: roleLabel, href: '/' }];
  const baseHref = '/' + segments.slice(0, Math.min(2, segments.length)).join('/');
  const crumbs: Array<{ label: string; href: string }> = [{ label: roleLabel, href: baseHref }];
  if (segments.length > 2) {
    let acc = baseHref;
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
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { resolvedTheme, setTheme } = useTheme();
  const { activeProfile, clearPreviewRole } = useFrontendData();

  const toggleTheme = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  const normalizedRole = normalizeUserRole(role);
  useDashboardAnalytics({ role: normalizedRole });
  const meta = ROLE_META[normalizedRole] || ROLE_META.user;
  const navigation = useMemo(() => getNavigationForRole(normalizedRole), [normalizedRole]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState('');

  useEffect(() => {
    if (!sidebarOpen && !userMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, userMenuOpen]);

  const notificationsHref =
    normalizedRole === 'client' || normalizedRole === 'viewer'
      ? '/app/client/messages'
      : normalizedRole === 'editor' || normalizedRole === 'team'
      ? '/app/builder'
      : '/app/admin/leads';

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
  const displayName = activeProfile.name;
  const displayEmail = activeProfile.email;
  const initials = displayName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSignOut = async () => {
    clearPreviewRole();
    setUserMenuOpen(false);
    if (isSupabaseBrowserAuthReady()) {
      try {
        await createSupabaseBrowserClient().auth.signOut();
      } catch {
        // Best-effort browser session clear
      }
    }
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-[var(--vz-radius-sm)] focus:bg-[var(--vz-accent)] focus:text-[var(--vz-accent-fg)] focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-[var(--vz-bg-surface)] border-r border-[var(--vz-border)] transform transition-all duration-200 lg:translate-x-0 flex flex-col ${
          sidebarCollapsed ? 'lg:w-20 w-64' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand Header (Zero-pill, clean hierarchy) */}
        <div className="h-16 px-4 border-b border-[var(--vz-border)] flex items-center justify-between shrink-0 gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <ViztrLogoMark className="w-7 h-7 shrink-0" />
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <span className="font-display font-semibold text-base tracking-tight text-[var(--vz-text-primary)] block truncate">
                  VizTR
                </span>
                <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)] block truncate">
                  {meta.label}
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-[var(--vz-radius-sm)] text-[var(--vz-text-tertiary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] cursor-pointer"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Sidebar Quick Filter */}
        {!sidebarCollapsed && (
          <div className="px-3.5 pt-3 pb-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Jump to view..."
                className="w-full h-9 pl-8 pr-3 rounded-[var(--vz-radius-sm)] text-xs bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
              />
            </div>
          </div>
        )}

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5" aria-label="Workspace navigation">
          {groupedNav.map(([group, items]) => (
            <div key={group} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-2.5 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[var(--vz-text-tertiary)]">
                  {group}
                </div>
              )}
              {items.map((item) => {
                const Icon = ICON_MAP[item.icon] || LayoutDashboard;
                const isExact = pathname === item.href;
                const isNested =
                  item.href !== '/app/admin' &&
                  item.href !== '/app/client' &&
                  item.href !== '/app/user' &&
                  item.href !== '/app/super-admin' &&
                  pathname.startsWith(item.href + '/');
                const isActive = isExact || isNested;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={sidebarCollapsed ? item.name : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 h-10 rounded-[var(--vz-radius-sm)] text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vz-accent)] ${
                      sidebarCollapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-[var(--vz-accent)]/12 text-[var(--vz-accent)] font-semibold'
                        : 'text-[var(--vz-text-secondary)] hover:bg-[var(--vz-bg-elevated)] hover:text-[var(--vz-text-primary)] font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.name}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Workspace Actions */}
        <div className="p-3.5 border-t border-[var(--vz-border)] space-y-2.5 shrink-0">
          {normalizedRole !== 'client' && normalizedRole !== 'viewer' && (
            <Link
              href="/creator/3d-editor"
              title="Launch 3D / XR Studio"
              className="w-full h-9 flex items-center justify-center gap-2 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs font-semibold hover:bg-[var(--vz-accent-hover)] transition-colors whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>3D / XR Studio</span>}
            </Link>
          )}
          {!sidebarCollapsed && (
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--vz-text-tertiary)] px-1">
              <Link href="/studio" className="hover:text-[var(--vz-accent)] transition-colors">
                Studio
              </Link>
              <Link href="/xr-world" className="hover:text-[var(--vz-accent)] transition-colors">
                XR World
              </Link>
              <Link href="/portfolio" className="hover:text-[var(--vz-accent)] transition-colors">
                Portfolio
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div
        className={`flex flex-col min-h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-30 h-16 bg-[var(--vz-bg-surface)]/95 backdrop-blur-md border-b border-[var(--vz-border)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle workspace navigation"
              aria-expanded={sidebarOpen}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] hover:bg-[var(--vz-bg-elevated)] cursor-pointer"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs sm:text-sm truncate"
            >
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.href}>
                  {idx > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] shrink-0" />
                  )}
                  <Link
                    href={crumb.href}
                    aria-current={idx === breadcrumbs.length - 1 ? 'page' : undefined}
                    className={`truncate ${
                      idx === breadcrumbs.length - 1
                        ? 'font-semibold text-[var(--vz-text-primary)]'
                        : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)]'
                    }`}
                  >
                    {crumb.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PreviewRoleBar />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-9 h-9 inline-flex items-center justify-center rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <Link
              href={notificationsHref}
              aria-label="Notifications"
              className="w-9 h-9 inline-flex items-center justify-center rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] transition-colors"
            >
              <Bell className="w-4 h-4" />
            </Link>

            <div className="relative">
              <button
                type="button"
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 pl-2 pr-2.5 h-9 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] hover:bg-[var(--vz-bg-elevated)] transition-colors cursor-pointer"
              >
                <div className="w-6 h-6 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent)]/15 text-[var(--vz-accent)] flex items-center justify-center text-[11px] font-mono font-bold">
                  {initials}
                </div>
                <span className="hidden md:inline text-xs font-medium truncate max-w-[120px] text-[var(--vz-text-primary)]">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)]" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-[var(--vz-radius-lg)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-xl py-1.5 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-[var(--vz-border)]">
                      <div className="text-xs font-semibold truncate text-[var(--vz-text-primary)]">
                        {displayName}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] truncate">
                        {displayEmail}
                      </div>
                    </div>
                    <Link
                      href="/app/account"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)]"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Account &amp; Profile
                    </Link>
                    <Link
                      href="/app/dashboard"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)]"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Workspace Hub
                    </Link>
                    <div className="my-1 border-t border-[var(--vz-border)]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--vz-danger)] hover:bg-[var(--vz-danger)]/10 cursor-pointer"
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

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto focus:outline-none"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}