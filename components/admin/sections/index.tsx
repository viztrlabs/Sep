'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Clock,
  DollarSign,
  ExternalLink,
  FolderKanban,
  Globe,
  Headset,
  Layers,
  Shield,
  SlidersHorizontal,
  StopCircle,
  Users,
} from 'lucide-react';
import SuperAdminGA4Dashboard from '../SuperAdminGA4Dashboard';
import CommissionBudgetHoursChart from '@/components/dashboard/CommissionBudgetHoursChart';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import type { ManagedProject } from '@/lib/projects-data';

export interface DashboardOverviewProps {
  projects?: ManagedProject[];
  onNavigateView?: (view: string) => void;
}

export function DashboardOverview({
  projects = [],
  onNavigateView,
}: DashboardOverviewProps) {
  const { state, endVRSession } = useFrontendData();
  const { showToast } = useAppStore();

  const metrics = useMemo(() => {
    const projectSource = projects.length > 0 ? projects : [];
    const totalPipelineUsd =
      projectSource.length > 0
        ? projectSource.reduce((acc, p) => acc + (Number(p?.bookingAmount) || 0), 0)
        : (state.projects || []).reduce((acc, p) => acc + (Number(p?.budgetUsd) || 0), 0);

    const activeProductionCount =
      projectSource.length > 0
        ? projectSource.filter(
            (p) => p?.status === 'Work in Progress' || p?.status === 'Client Review'
          ).length
        : (state.projects || []).filter((p) => String(p?.status || '').toLowerCase() !== 'completed').length;

    const totalCommissions =
      projectSource.length > 0 ? projectSource.length : (state.projects || []).length;

    const loggedHours = projectSource.reduce(
      (acc, p) => acc + (Number(p?.hoursMonitoring?.hoursSpent) || 0),
      0
    );
    const estimatedHours = projectSource.reduce(
      (acc, p) => acc + (Number(p?.hoursMonitoring?.estimatedHours) || 0),
      0
    );
    const burnPct =
      estimatedHours > 0 ? Math.round((loggedHours / estimatedHours) * 100) : 0;

    const activeSessions = (state.vrSessions || []).filter((s) => s?.status === 'active');
    const publishedExperiences = (state.experiences || []).filter(
      (e) => e?.status === 'published'
    ).length;

    const settledUsd = (state.invoices || [])
      .filter((inv) => inv?.status === 'paid')
      .reduce((acc, inv) => acc + (Number(inv?.amountUsd) || 0), 0);

    return {
      totalPipelineUsd,
      activeProductionCount,
      totalCommissions,
      loggedHours,
      estimatedHours,
      burnPct,
      activeSessions,
      totalSessions: (state.vrSessions || []).length,
      publishedExperiences,
      totalExperiences: (state.experiences || []).length,
      settledUsd,
    };
  }, [projects, state.projects, state.vrSessions, state.experiences, state.invoices]);

  return (
    <div className="space-y-6" data-testid="overview-single-view">
      {/* 1. 4-KPI EXECUTIVE STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#201f20] border border-[#353436] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span>Pipeline Value</span>
            <DollarSign className="w-4 h-4 text-[#dbfcff]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white" suppressHydrationWarning>
            ${metrics.totalPipelineUsd.toLocaleString('en-US')}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#71717A]" suppressHydrationWarning>
            ${metrics.settledUsd.toLocaleString('en-US')} settled invoices
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#201f20] border border-[#353436] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span>Active Production</span>
            <FolderKanban className="w-4 h-4 text-[#63D7E8]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.activeProductionCount}{' '}
            <span className="text-sm font-normal text-[#71717A]">
              / {metrics.totalCommissions}
            </span>
          </div>
          <div className="text-[11px] font-mono text-[#71717A]">
            Active studio commissions
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#201f20] border border-[#353436] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span>Live XR Sessions</span>
            <Headset className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.activeSessions.length}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#71717A]">
            {metrics.publishedExperiences} of {metrics.totalExperiences} XR worlds published
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#201f20] border border-[#353436] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span>Studio Hours Burn</span>
            <Clock className="w-4 h-4 text-[#dbfcff]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.loggedHours.toLocaleString('en-US')}h{' '}
            <span className="text-sm font-normal text-[#71717A]">
              ({metrics.burnPct}%)
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#71717A]">
            {metrics.estimatedHours.toLocaleString('en-US')}h allocated across fleet
          </div>
        </div>
      </div>

      {/* 2. PRIMARY ANALYTICAL SPLIT: BUDGET VS. HOURS + LIVE XR SESSIONS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 min-w-0">
          <CommissionBudgetHoursChart />
        </div>

        <div className="rounded-xl bg-[#201f20] border border-[#353436] overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 bg-[#131314] border-b border-[#353436] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-white truncate">
                Live XR Sessions
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-semibold tabular-nums shrink-0">
              {metrics.activeSessions.length} active
            </span>
          </div>

          <div className="divide-y divide-[#353436]">
            {metrics.activeSessions.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <p className="text-xs font-mono text-[#A1A1AA]">
                  No active headset or WebXR streams right now.
                </p>
                <p className="text-[11px] font-mono text-[#71717A]">
                  {metrics.totalSessions} total sessions recorded today.
                </p>
              </div>
            ) : (
              metrics.activeSessions.slice(0, 4).map((session) => (
                <div key={session.id} className="p-3.5 space-y-2 hover:bg-[#131314]/50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {session.experienceTitle}
                      </div>
                      <div className="text-[11px] font-mono text-[#A1A1AA] truncate">
                        {session.projectTitle} · {session.userName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        endVRSession(session.id);
                        showToast(`Ended XR session for ${session.experienceTitle}.`, 'info');
                      }}
                      className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/70 text-rose-300 text-[10px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <StopCircle className="w-3 h-3" />
                      <span>End</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                    <span className="text-[#dbfcff]">{session.runtime}</span>
                    <span>
                      {session.fpsEstimate} fps · {session.latencyMs}ms
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-3 bg-[#131314] border-t border-[#353436] flex items-center justify-between">
            <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
              {metrics.totalSessions} sessions today
            </span>
            {onNavigateView ? (
              <button
                type="button"
                onClick={() => onNavigateView('sessions')}
                className="text-xs font-mono font-semibold text-[#dbfcff] hover:text-[#63D7E8] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Open Monitor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <Link
                href="/admin/dashboard?view=sessions"
                className="text-xs font-mono font-semibold text-[#dbfcff] hover:text-[#63D7E8] inline-flex items-center gap-1 transition-colors"
              >
                <span>Open Monitor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 3. OPERATIONAL QUICK ACTIONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            title: 'Team & User RBAC',
            subtitle: '7-role matrix & user accounts',
            icon: Users,
            view: 'rbac',
          },
          {
            title: 'Feature Switchboard',
            subtitle: 'Unified platform capability flags',
            icon: SlidersHorizontal,
            view: 'features',
          },
          {
            title: 'Master CMS Engine',
            subtitle: 'Portfolio, blog, SEO & live editor',
            icon: Layers,
            view: 'cms',
          },
          {
            title: 'Google Workspace Hub',
            subtitle: 'Docs, Drive, Sheets, Calendar & CRM',
            icon: Globe,
            href: '/app/admin/workspace',
          },
        ].map((item) => {
          const Icon = item.icon;
          if (item.href) {
            return (
              <Link
                key={item.title}
                href={item.href}
                className="p-3.5 rounded-xl bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/40 transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#131314] border border-[#353436] flex items-center justify-center text-[#dbfcff] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#71717A] truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] shrink-0 transition-colors" />
              </Link>
            );
          }
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => onNavigateView?.(item.view!)}
              className="p-3.5 rounded-xl bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/40 transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#131314] border border-[#353436] flex items-center justify-center text-[#dbfcff] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-white truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[#71717A] truncate">
                    {item.subtitle}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] shrink-0 transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SuperAdminGA4Analytics() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-[11px] font-mono text-[#dbfcff] font-semibold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>Google Analytics 4</span>
        </div>
        <h3 className="text-lg font-bold font-display text-white">
          Traffic, Acquisition &amp; Conversion Telemetry
        </h3>
        <p className="text-xs text-[#A1A1AA]">
          Website traffic, visitor behavior, acquisition channels, and conversion tracking.
        </p>
      </div>
      <SuperAdminGA4Dashboard />
    </div>
  );
}

interface SectionDirectoryCard {
  title: string;
  description: string;
  href: string;
  meta: string;
}

function AdminSectionDirectory({
  eyebrow,
  title,
  subtitle,
  cards,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: SectionDirectoryCard[];
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-1 pb-4 border-b border-[#353436]">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#dbfcff] font-semibold">
          {eyebrow}
        </div>
        <h3 className="text-xl font-display font-bold text-white">{title}</h3>
        <p className="text-xs text-[#A1A1AA] max-w-2xl">{subtitle}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="p-4 rounded-xl bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/50 transition-colors flex flex-col justify-between gap-3 group"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-display font-semibold text-white">
                  {card.title}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] shrink-0" />
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{card.description}</p>
            </div>
            <div className="text-[11px] font-mono text-[#71717A] pt-2 border-t border-[#353436]">
              {card.meta}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function SuperAdminGovernance() {
  return (
    <AdminSectionDirectory
      eyebrow="Super Admin Governance"
      title="Organizations, RBAC & Platform Audit"
      subtitle="Manage client organizations, canonical role assignments, feature flags, and system security logs."
      cards={[
        {
          title: 'Organizations & RBAC',
          description: 'Review client organizations and assign studio operator permissions.',
          href: '/admin/dashboard?section=governance-orgs',
          meta: 'RBAC Matrix · Active',
        },
        {
          title: 'Security & Audit Log',
          description: 'Inspect authentication, project release, and configuration audit events.',
          href: '/admin/dashboard?section=governance-audit',
          meta: 'Append-Only Ledger',
        },
        {
          title: 'Feature Switchboard',
          description: 'Control platform capabilities across studio, XR, and client portals.',
          href: '/admin/dashboard?section=super-admin-toggles',
          meta: 'Global Flags',
        },
      ]}
    />
  );
}

export function CoreSystemsFleet() {
  return (
    <AdminSectionDirectory
      eyebrow="Core Systems Fleet"
      title="Spatial Releases, Projects & Multi-Cloud Storage"
      subtitle="Coordinate multi-service architectural commissions, versioned Pano2VR bundles, and storage backends."
      cards={[
        {
          title: 'Pano2VR & Spatial Releases',
          description: 'Upload .zip or folder builds, parse pano.xml, and promote or roll back versions.',
          href: '/admin/dashboard?section=spatial-pipeline',
          meta: 'Zero-Iframe · Dual Storage',
        },
        {
          title: 'Project Management',
          description: 'Track commission milestones, hours burn, and client delivery schedules.',
          href: '/admin/dashboard?section=project-management',
          meta: 'Commissions Pipeline',
        },
        {
          title: 'Multi-Cloud File Storage',
          description: 'Inspect Supabase Storage, S3/Cloudflare R2 buckets, and CDN delivery paths.',
          href: '/admin/dashboard?section=file-storage',
          meta: 'Supabase + S3/R2',
        },
      ]}
    />
  );
}

export function SuperAdminCMS() {
  return (
    <AdminSectionDirectory
      eyebrow="Super Admin CMS Suite"
      title="Editorial Content, Portfolio & SEO"
      subtitle="Manage showcase case studies, architectural blog articles, metadata tables, and live in-context edits."
      cards={[
        {
          title: 'Master CMS Engine',
          description: 'Edit homepage modules, showcase entries, and publishing workflows.',
          href: '/admin/dashboard?section=cms-manager',
          meta: 'Editorial Console',
        },
        {
          title: 'Pages Metadata & Bulk Status',
          description: 'Audit page titles, OpenGraph metadata, and publication states.',
          href: '/admin/dashboard?section=pages-seo',
          meta: 'SEO Governance',
        },
        {
          title: 'Portfolio Showcase',
          description: 'Inspect public architectural commissions and direct spatial links.',
          href: '/portfolio',
          meta: 'Public Showcase',
        },
      ]}
    />
  );
}

export function DocStudioCRMSection() {
  return (
    <AdminSectionDirectory
      eyebrow="Doc Studio & CRM"
      title="Proposals, Contracts & Client Workspace"
      subtitle="Open the integrated workspace for architectural proposals, schedules, and client records."
      cards={[
        {
          title: 'Open Doc Studio & CRM',
          description: 'Draft architectural proposals, manage quotes, and track client communications.',
          href: '/app/admin/workspace?tab=docs',
          meta: 'Workspace Hub',
        },
      ]}
    />
  );
}

export function XRRealTimeEngine() {
  return (
    <AdminSectionDirectory
      eyebrow="XR Real-Time Engine"
      title="Direct-Route Spatial Services"
      subtitle="Launch standalone full-screen spatial runtimes with zero embedded iframes."
      cards={[
        {
          title: 'Direct Pano2VR Virtual Tour',
          description: 'Canonical direct full-page redirect to the live hosted Pano2VR product page.',
          href: '/virtual-tour/azure-sky-villa',
          meta: 'HTTP 307 · Zero Iframe',
        },
        {
          title: 'Gaussian Splat Engine (VizSplat)',
          description: 'Open the dedicated WebGL2 3D Gaussian Splatting editor and showcase.',
          href: '/xr-world/vizsplat/editor',
          meta: 'SparkJS 2.0 WebGL2',
        },
        {
          title: 'AR QuickLook & Tabletop WebAR',
          description: 'Manage paired .usdz and .glb tabletop architectural models.',
          href: '/admin/dashboard?section=ar',
          meta: 'QuickLook + ARCore',
        },
      ]}
    />
  );
}

export function MeetingsBookings() {
  return (
    <AdminSectionDirectory
      eyebrow="Meetings & Bookings"
      title="Consultations, Reviews & Support"
      subtitle="Manage client walkthrough bookings, design review sessions, and active support tickets."
      cards={[
        {
          title: 'Consultation Scheduler',
          description: 'Review incoming studio consultations and design discovery calls.',
          href: '/book-consultation',
          meta: 'Calendar Fleet',
        },
        {
          title: 'Support Tickets',
          description: 'Respond to active client portal and spatial delivery inquiries.',
          href: '/app/admin/support',
          meta: 'Client Support',
        },
      ]}
    />
  );
}

export function CloudInfrastructure() {
  return (
    <AdminSectionDirectory
      eyebrow="Cloud Infrastructure"
      title="Workspace Integrations, Credentials & Settings"
      subtitle="Configure cloud storage providers, workspace hubs, messaging integrations, and platform settings."
      cards={[
        {
          title: 'Google Workspace Hub',
          description: 'Manage Drive files, Docs, and client workspace collaboration.',
          href: '/app/admin/workspace',
          meta: 'Workspace Hub',
        },
        {
          title: 'AI & API Credentials',
          description: 'Review configured service integrations and environment health.',
          href: '/admin/dashboard?section=ai-credentials',
          meta: 'Server Credentials',
        },
        {
          title: 'Platform Settings',
          description: 'Adjust global workspace configuration and delivery defaults.',
          href: '/admin/dashboard?section=settings',
          meta: 'System Config',
        },
      ]}
    />
  );
}

export function ClientDiscoveryForm() {
  return (
    <AdminSectionDirectory
      eyebrow="Client Discovery"
      title="Inbound Briefs & Discovery Intake"
      subtitle="Review submitted architectural briefs, project scopes, and spatial deliverable selections."
      cards={[
        {
          title: 'Client Discovery Manager',
          description: 'Inspect incoming client questionnaires and convert briefs into projects.',
          href: '/admin/dashboard?section=client-discovery',
          meta: 'Intake Queue',
        },
      ]}
    />
  );
}