'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDefaultDashboard, normalizeUserRole, type UserRole } from '@/lib/rbac';
import {
  ArrowRight,
  Box,
  Briefcase,
  Building2,
  Layers,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

interface RolePortalCard {
  role: UserRole;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
  icon: React.ElementType;
}

const PORTALS: RolePortalCard[] = [
  {
    role: 'super_admin',
    title: 'Super Admin Governance',
    subtitle: 'System security, RBAC directory, GA4 analytics vault, and real-time VR session monitor.',
    href: '/admin/dashboard',
    badge: 'Executive',
    icon: ShieldCheck,
  },
  {
    role: 'admin',
    title: 'Studio Admin Operations',
    subtitle: 'Manage all active projects, incoming leads, quotes, approvals, invoices, and team capacity.',
    href: '/app/admin',
    badge: 'Operations',
    icon: Building2,
  },
  {
    role: 'user',
    title: 'Team & Creator Studio',
    subtitle: 'Create projects, manage 3D assets, publish WebXR / WebAR / Virtual Tours, and edit VizSplats.',
    href: '/app/user',
    badge: 'Production',
    icon: Briefcase,
  },
  {
    role: 'client',
    title: 'Client Review Portal',
    subtitle: 'Tenant-isolated project workspace for 8K stills, XR walkthroughs, feedback, and sign-offs.',
    href: '/app/client',
    badge: 'Client',
    icon: UserCheck,
  },
];

export default function DashboardPage() {
  const [sessionUser, setSessionUser] = useState<{ name?: string; email?: string; role?: UserRole } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        setSessionUser({
          name: data.user.name || undefined,
          email: data.user.email || undefined,
          role: normalizeUserRole(data.user.role),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const primaryHref = sessionUser?.role ? getDefaultDashboard(sessionUser.role) : '/app/user';

  return (
    <div className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8]">
      <header className="border-b border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#161A1E]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="text-lg font-display font-bold tracking-tight">VizTR</span>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] px-2 py-0.5 rounded bg-black/5 dark:bg-white/5 text-neutral-500">
              Workspace Hub
            </span>
          </Link>
          <div className="flex items-center gap-3">
            {sessionUser?.email ? (
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11]"
              >
                Continue as {sessionUser.role?.replace('_', ' ')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11]"
              >
                Sign In <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-10">
        <div className="max-w-2xl">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0B7A8C] dark:text-[#63D7E8]">
            Unified RBAC Ecosystem
          </p>
          <h1 className="text-3xl sm:text-4xl font-display font-semibold mt-2">
            Select Your VizTR Workspace
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
            Role-scoped consoles covering Studio (Still Renders, Walkthrough &amp; Animation) and XR World (WebXR, WebAR, Virtual Reality, Virtual Tour, VizSplat).
          </p>
        </div>

        {/* Role Portals */}
        <div className="grid md:grid-cols-2 gap-5">
          {PORTALS.map((portal) => {
            const Icon = portal.icon;
            const isCurrent = sessionUser?.role === portal.role;
            return (
              <Link
                key={portal.role}
                href={portal.href}
                className={`group rounded-2xl bg-white dark:bg-[#161A1E] border p-6 transition-all flex flex-col justify-between gap-6 ${
                  isCurrent
                    ? 'border-[#0B7A8C] dark:border-[#63D7E8]'
                    : 'border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/60 dark:hover:border-[#63D7E8]/60'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 text-neutral-600 dark:text-neutral-300">
                      {isCurrent ? 'Your Role' : portal.badge}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-semibold">{portal.title}</h2>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                      {portal.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
                  <span>Open Workspace</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Creator Launchers */}
        <div className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-neutral-500">
            Interactive Studio Tools
          </h2>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { title: '3D Scene Editor', desc: 'Inspect and configure GLB / GLTF assemblies', href: '/creator/3d-editor', icon: Box },
              { title: 'VizSplat Studio', desc: 'Edit and stream Gaussian Splat captures', href: '/creator/supersplat', icon: Sparkles },
              { title: 'Asset Vault', desc: 'Supabase-backed private & public asset library', href: '/creator/assets', icon: Layers },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/50 dark:hover:border-[#63D7E8]/50 p-5 transition-colors flex items-start gap-3.5"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                    <p className="text-xs text-neutral-500 mt-1">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
