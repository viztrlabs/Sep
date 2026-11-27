'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import { StatusBadge } from '@/components/workspace/WorkspaceDataTable';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  DollarSign,
  FolderOpen,
  Plus,
  Target,
  Users,
} from 'lucide-react';

interface OverviewProject {
  id: string;
  name: string;
  service: string;
  status: string;
  progress: number;
  budget: string;
}

const FALLBACK_PROJECTS: OverviewProject[] = [
  { id: 'VIZTR-882', name: 'Nordic Cliffside Pavilion', service: 'Still Renders', status: 'In Progress', progress: 75, budget: '$48,500' },
  { id: 'VIZTR-883', name: 'Azure Horizon Residences', service: 'Walkthrough & Animation', status: 'In Review', progress: 85, budget: '$89,000' },
  { id: 'VIZTR-884', name: 'Glass Pavilion WebXR Deck', service: 'WebXR', status: 'Approved', progress: 100, budget: '$62,000' },
  { id: 'VIZTR-885', name: 'Atrium Heritage VizSplat', service: 'VizSplat', status: 'Published', progress: 100, budget: '$34,000' },
];

export default function AdminDashboard() {
  const [projects, setProjects] = useState<OverviewProject[]>(FALLBACK_PROJECTS);
  const [counts, setCounts] = useState({ projects: 4, enquiries: 3, experiences: 5, bookings: 3 });

  useEffect(() => {
    let active = true;
    fetch('/api/workspace?scope=admin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.success) return;
        if (payload.counts) {
          setCounts({
            projects: payload.counts.projects || FALLBACK_PROJECTS.length,
            enquiries: payload.counts.enquiries || 3,
            experiences: payload.counts.experiences || 5,
            bookings: payload.counts.bookings || 3,
          });
        }
        if (Array.isArray(payload.projects) && payload.projects.length > 0) {
          setProjects(
            payload.projects.slice(0, 6).map((p: any) => ({
              id: p.id,
              name: p.name,
              service: p.service_slug || 'Studio',
              status: p.status || 'In Progress',
              progress: typeof p.progress === 'number' ? p.progress : 60,
              budget: p.budget_amount ? `$${Number(p.budget_amount).toLocaleString()}` : '—',
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <RoleLayout role="admin">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0B7A8C] dark:text-[#63D7E8]">
              Studio Operations
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">Admin Dashboard</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Manage active Studio &amp; XR World commissions, client enquiries, approvals, and team delivery.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/app/admin/leads"
              className="px-3.5 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 bg-white dark:bg-[#161A1E] hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors"
            >
              Review Leads
            </Link>
            <Link
              href="/app/user/projects/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </Link>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Projects', value: String(counts.projects), sub: 'Studio + XR World', icon: FolderOpen },
            { label: 'Open Enquiries', value: String(counts.enquiries), sub: 'Quote pipeline', icon: Target },
            { label: 'Published XR Nodes', value: String(counts.experiences), sub: 'WebXR / Tour / Splat', icon: CheckCircle2 },
            { label: 'Scheduled Reviews', value: String(counts.bookings), sub: 'Client walkthroughs', icon: DollarSign },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                    {kpi.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8]" />
                </div>
                <p className="text-2xl font-mono tabular-nums font-semibold mt-3">{kpi.value}</p>
                <p className="text-[11px] font-mono text-neutral-500 mt-1">{kpi.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Projects & Quick Actions */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-white/10">
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold">Active Production Queue</h2>
              <Link
                href="/app/admin/projects"
                className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline inline-flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-black/5 dark:divide-white/5">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/app/client/projects/${project.id}`}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-5 py-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">{project.name}</span>
                      <span className="text-[10px] font-mono text-neutral-500">{project.id}</span>
                    </div>
                    <p className="text-xs font-mono text-neutral-500 mt-0.5">
                      {project.service} · {project.budget}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="w-28">
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-neutral-500 mb-1">
                        <span>Progress</span>
                        <span>{project.progress}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#0B7A8C] dark:bg-[#63D7E8] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                        />
                      </div>
                    </div>
                    <StatusBadge status={project.status} />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3 h-fit">
            <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500">Quick Actions</h3>
            {[
              { label: 'Client Approvals Queue', href: '/app/admin/approvals', icon: CheckCircle2, desc: 'Sign-offs & revision gates' },
              { label: 'Enquiries & Quotes', href: '/app/admin/leads', icon: Target, desc: 'Respond to incoming briefs' },
              { label: 'Team Allocation', href: '/app/admin/team', icon: Users, desc: 'Artists & XR engineers' },
              { label: 'Super Admin Core', href: '/admin/dashboard', icon: ArrowUpRight, desc: 'Governance & VR monitor' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10 hover:border-[#0B7A8C]/50 dark:hover:border-[#63D7E8]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p className="text-[11px] font-mono text-neutral-500 truncate">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </RoleLayout>
  );
}
