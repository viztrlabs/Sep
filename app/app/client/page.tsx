'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import { StatusBadge } from '@/components/workspace/WorkspaceDataTable';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  MessageSquare,
} from 'lucide-react';

interface ClientProjectCard {
  id: string;
  name: string;
  service: string;
  status: string;
  progress: number;
}

const FALLBACK_CLIENT_PROJECTS: ClientProjectCard[] = [
  { id: 'VIZTR-882', name: 'Nordic Cliffside Pavilion', service: 'Still Renders · Exterior & Interior', status: 'In Progress', progress: 75 },
  { id: 'VIZTR-884', name: 'Glass Pavilion WebXR Deck', service: 'WebXR · Interactive Spatial Review', status: 'Approved', progress: 100 },
];

export default function ClientDashboard() {
  const [projects, setProjects] = useState<ClientProjectCard[]>(FALLBACK_CLIENT_PROJECTS);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace?scope=client', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.success) return;
        if (Array.isArray(payload.projects) && payload.projects.length > 0) {
          setProjects(
            payload.projects.map((p: any) => ({
              id: p.id,
              name: p.name,
              service: p.service_slug || 'Architectural Visualization',
              status: p.status || 'In Progress',
              progress: typeof p.progress === 'number' ? p.progress : 60,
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
    <RoleLayout role="client">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0B7A8C] dark:text-[#63D7E8]">
              Tenant-Isolated Client Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">Your Visualization Workspace</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Review high-resolution renders, launch WebXR / Virtual Tour deliverables, and approve milestones.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] hover:opacity-90 transition-opacity w-fit"
          >
            Request New Commission
          </Link>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Projects', value: String(projects.length), sub: 'Assigned to your org', icon: FolderOpen },
            { label: 'Pending Sign-Offs', value: '1', sub: 'Ready for review', icon: CheckCircle2 },
            { label: 'Upcoming Reviews', value: '1', sub: 'Scheduled walkthrough', icon: Calendar },
            { label: 'Unread Updates', value: '2', sub: 'Producer messages', icon: MessageSquare },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                    {stat.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8]" />
                </div>
                <p className="text-2xl font-mono tabular-nums font-semibold mt-3">{stat.value}</p>
                <p className="text-[11px] font-mono text-neutral-500 mt-1">{stat.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Projects & Schedule */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black/10 dark:border-white/10">
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold">Assigned Projects</h2>
              <Link
                href="/app/client/projects"
                className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline inline-flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-black/5 dark:divide-white/5">
              {projects.map((project) => (
                <div key={project.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <Link
                        href={`/app/client/projects/${project.id}`}
                        className="font-semibold text-base hover:text-[#0B7A8C] dark:hover:text-[#63D7E8] transition-colors"
                      >
                        {project.name}
                      </Link>
                      <p className="text-xs font-mono text-neutral-500 mt-0.5">
                        {project.id} · {project.service}
                      </p>
                    </div>
                    <StatusBadge status={project.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={`/app/client/projects/${project.id}/renders`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono border border-black/10 dark:border-white/10 hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Still Renders
                    </Link>
                    <Link
                      href={`/app/client/projects/${project.id}/webxr`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono border border-black/10 dark:border-white/10 hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" /> WebXR Review
                    </Link>
                    <Link
                      href={`/app/client/projects/${project.id}/approvals`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono border border-black/10 dark:border-white/10 hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approvals
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500">Upcoming Review</h3>
                <Link href="/app/client/meetings" className="text-[11px] font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline">
                  Schedule
                </Link>
              </div>
              <div className="p-3.5 rounded-lg bg-black/[0.03] dark:bg-white/[0.03] border border-black/5 dark:border-white/5">
                <p className="text-sm font-semibold">Nordic Cliffside — Lighting Sign-Off</p>
                <p className="text-xs font-mono text-neutral-500 mt-1">Thu · 14:00 UTC · 45 min</p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2">
                  Live review of dusk exterior pass and interior stone materiality.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500">Producer Updates</h3>
                <Link href="/app/client/messages" className="text-[11px] font-mono text-[#0B7A8C] dark:text-[#63D7E8] hover:underline">
                  Inbox
                </Link>
              </div>
              <div className="space-y-2.5">
                {[
                  { from: 'Elena Rostova (Director)', note: '8K dusk exterior hero renders uploaded for sign-off.', time: '2h ago' },
                  { from: 'Chloe Zhang (WebXR)', note: 'Glass Pavilion WebXR lighting bake published.', time: '1d ago' },
                ].map((msg) => (
                  <div
                    key={msg.from}
                    className="p-3 rounded-lg border border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{msg.from}</span>
                      <span className="text-[10px] font-mono text-neutral-500">{msg.time}</span>
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">{msg.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </RoleLayout>
  );
}
