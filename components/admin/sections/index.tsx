'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  FolderKanban,
  Globe,
  Headset,
  KeyRound,
  Layers,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  StopCircle,
  Users,
  X,
} from 'lucide-react';
import SuperAdminGA4Dashboard from '../SuperAdminGA4Dashboard';
import CommissionBudgetHoursChart from '@/components/dashboard/CommissionBudgetHoursChart';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import type { ManagedProject, PaymentStatus, ProjectStatus } from '@/lib/projects-data';

export interface DashboardOverviewProps {
  projects?: ManagedProject[];
  totalProjectsCount?: number;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  selectedProjectId?: string;
  onSelectProject?: (id: string) => void;
  onUpdateProject?: (updated: ManagedProject) => void;
  onNavigateView?: (view: string, tab?: string) => void;
  onOpenHoursDrawer?: () => void;
}

const MODAL_STATUS_OPTIONS: ProjectStatus[] = [
  'Work in Progress',
  'Client Review',
  'Complete',
  'Awaited',
  'Hold',
];

const MODAL_PAYMENT_OPTIONS: PaymentStatus[] = [
  'Deposit Received',
  'Partial 50%',
  'Invoiced',
  'Milestone Pending',
  'Paid',
];

function deriveAccessCode(project: ManagedProject, frontendCode?: string): string {
  if (project.accessCode && project.accessCode.trim()) return project.accessCode.trim();
  if (frontendCode && frontendCode.trim()) return frontendCode.trim();
  const clean = project.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `VZT-${(clean.slice(-6) || '2026').padEnd(4, '0')}`;
}

export function DashboardOverview({
  projects = [],
  totalProjectsCount,
  hasActiveFilters = false,
  onResetFilters,
  selectedProjectId,
  onSelectProject,
  onUpdateProject,
  onNavigateView,
  onOpenHoursDrawer,
}: DashboardOverviewProps) {
  const { state, endVRSession } = useFrontendData();
  const { showToast } = useAppStore();

  // Commission Inspector Pop-Up Modal state
  const [inspectedProjectId, setInspectedProjectId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ProjectStatus>('Work in Progress');
  const [draftPayment, setDraftPayment] = useState<PaymentStatus>('Partial 50%');
  const [draftProgress, setDraftProgress] = useState<number>(0);
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);

  const inspectedProject = useMemo(
    () => projects.find((p) => p.id === inspectedProjectId) ?? null,
    [projects, inspectedProjectId]
  );

  const openInspectorModal = (project: ManagedProject) => {
    setInspectedProjectId(project.id);
    setDraftStatus(project.status);
    setDraftPayment(project.paymentStatus);
    setDraftProgress(Number(project.progress) || 0);
    setDraftNotes(project.notes ?? '');
    setCopiedCode(false);
  };

  useEffect(() => {
    if (!inspectedProjectId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedProjectId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedProjectId]);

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

  const fleetCount = totalProjectsCount ?? projects.length;

  const matchedFrontendProject = useMemo(() => {
    if (!inspectedProject) return undefined;
    return state.projects.find(
      (fp) =>
        fp.id === inspectedProject.id ||
        fp.title.toLowerCase() === inspectedProject.name.toLowerCase()
    );
  }, [inspectedProject, state.projects]);

  const handleSaveInspectorChanges = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectedProject) return;
    const updated: ManagedProject = {
      ...inspectedProject,
      status: draftStatus,
      paymentStatus: draftPayment,
      progress: Math.max(0, Math.min(100, Number(draftProgress) || 0)),
      notes: draftNotes,
      lastUpdate: new Date().toISOString().slice(0, 10),
    };
    onUpdateProject?.(updated);
    showToast(`Saved updates for ${inspectedProject.name}.`, 'success');
    setInspectedProjectId(null);
  };

  const handleCycleMilestone = (stageIndex: number) => {
    if (!inspectedProject || !onUpdateProject) return;
    const stages = inspectedProject.pipeline?.stages ?? [];
    if (!stages[stageIndex]) return;
    const nextStages = stages.map((st, idx) => {
      if (idx !== stageIndex) return st;
      const nextStatus =
        st.status === 'pending'
          ? 'in_progress'
          : st.status === 'in_progress'
          ? 'completed'
          : 'pending';
      return {
        ...st,
        status: nextStatus,
        progress: nextStatus === 'completed' ? 100 : nextStatus === 'in_progress' ? 55 : 0,
      };
    });
    const completedCount = nextStages.filter((s) => s.status === 'completed').length;
    const recomputedProgress =
      nextStages.length > 0 ? Math.round((completedCount / nextStages.length) * 100) : draftProgress;
    setDraftProgress(recomputedProgress);
    onUpdateProject({
      ...inspectedProject,
      progress: recomputedProgress,
      pipeline: {
        ...inspectedProject.pipeline,
        stages: nextStages,
      },
    });
    showToast(`Milestone "${stages[stageIndex].name}" updated.`, 'info');
  };

  const handleCopyAccessCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(true);
    showToast(`Client access code ${code} copied.`, 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-6" data-testid="overview-single-view">
      {/* 1. 4-KPI EXECUTIVE STRIP (CLICKABLE DRILL-DOWN CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateView?.('analytics', 'revenue')}
          className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/60 hover:bg-[#262527] transition-all space-y-2 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#63D7E8]/40"
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span className="group-hover:text-white transition-colors">Pipeline Value</span>
            <DollarSign className="w-4 h-4 text-[#63D7E8]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white" suppressHydrationWarning>
            ${metrics.totalPipelineUsd.toLocaleString('en-US')}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#71717A]" suppressHydrationWarning>
            <span>${metrics.settledUsd.toLocaleString('en-US')} settled invoices</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateView?.('commissions')}
          className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/60 hover:bg-[#262527] transition-all space-y-2 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#63D7E8]/40"
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span className="group-hover:text-white transition-colors">Active Production</span>
            <FolderKanban className="w-4 h-4 text-[#63D7E8]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.activeProductionCount}{' '}
            <span className="text-sm font-normal text-[#71717A]">
              / {metrics.totalCommissions}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#71717A]">
            <span>
              {hasActiveFilters
                ? `Filtered (${projects.length} of ${fleetCount})`
                : 'Active studio commissions'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#63D7E8] group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateView?.('sessions')}
          className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-emerald-400/60 hover:bg-[#262527] transition-all space-y-2 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span className="group-hover:text-white transition-colors">Live XR Sessions</span>
            <Headset className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.activeSessions.length}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#71717A]">
            <span>{metrics.publishedExperiences} of {metrics.totalExperiences} XR worlds published</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => (onOpenHoursDrawer ? onOpenHoursDrawer() : onNavigateView?.('commissions'))}
          className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/60 hover:bg-[#262527] transition-all space-y-2 text-left cursor-pointer group focus:outline-none focus:ring-2 focus:ring-[#63D7E8]/40"
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA]">
            <span className="group-hover:text-white transition-colors">Studio Hours Burn</span>
            <Clock className="w-4 h-4 text-[#94A3B8]" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums text-white">
            {metrics.loggedHours.toLocaleString('en-US')}h{' '}
            <span className="text-sm font-normal text-[#71717A]">
              ({metrics.burnPct}%)
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#71717A]">
            <span>{metrics.estimatedHours.toLocaleString('en-US')}h allocated across fleet</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] group-hover:translate-x-0.5 transition-all shrink-0" />
          </div>
        </button>
      </div>

      {/* 2. PRIMARY ANALYTICAL SPLIT: BUDGET VS. HOURS + LIVE XR SESSIONS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 min-w-0">
          <CommissionBudgetHoursChart
            onSelectProject={onSelectProject}
            onNavigateView={onNavigateView}
            onOpenHoursDrawer={onOpenHoursDrawer}
          />
        </div>

        <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 bg-[#131314] border-b border-[#353436] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-white truncate">
                Live XR Sessions
              </h3>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-emerald-400 shrink-0">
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
                <div
                  key={session.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onNavigateView?.('sessions')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigateView?.('sessions');
                    }
                  }}
                  className="p-3.5 space-y-2 hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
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
                      onClick={(e) => {
                        e.stopPropagation();
                        endVRSession(session.id);
                        showToast(`Ended XR session for ${session.experienceTitle}.`, 'info');
                      }}
                      className="px-2 py-1 rounded-md bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/70 text-rose-300 text-[10px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <StopCircle className="w-3 h-3" />
                      <span>End</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#71717A] tabular-nums">
                    <span className="text-[#63D7E8]">{session.runtime}</span>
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

      {/* 3. ACTIVE COMMISSIONS LEDGER (LIVE-FILTERED + CLICKABLE INSPECTOR MODAL) */}
      <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#131314] border-b border-[#353436] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderKanban className="w-4 h-4 text-[#63D7E8] shrink-0" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-white">
              Active Commissions
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
              · {projects.length} of {fleetCount} shown · Click row to inspect
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasActiveFilters && onResetFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-2.5 py-1 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/50 text-[11px] font-mono text-[#A1A1AA] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Filters</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateView?.('commissions')}
                className="text-xs font-mono font-semibold text-[#dbfcff] hover:text-[#63D7E8] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>All Commissions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {projects.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-white">No commissions match the active filters</p>
              <p className="text-xs font-mono text-[#71717A]">
                Adjust your search, status, or discipline filters in the Pipeline Filter drawer.
              </p>
              {onResetFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-2 px-3.5 py-1.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#dbfcff] text-xs font-mono font-semibold cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
            </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[#353436] bg-[#131314]/60 text-[11px] text-[#71717A]">
                  <th className="py-2.5 px-4 font-semibold">Commission</th>
                  <th className="py-2.5 px-4 font-semibold">Client</th>
                  <th className="py-2.5 px-4 font-semibold">Discipline</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Hours</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#353436]/70">
                {projects.slice(0, 8).map((project) => {
                  const isSelected = project.id === selectedProjectId || project.id === inspectedProjectId;
                  const spent = Number(project?.hoursMonitoring?.hoursSpent) || 0;
                  const est = Number(project?.hoursMonitoring?.estimatedHours) || 0;
                  return (
                    <tr
                      key={project.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openInspectorModal(project)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openInspectorModal(project);
                        }
                      }}
                      className={`transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#63D7E8]/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-sans font-semibold text-white">{project.name}</div>
                        <div className="text-[11px] text-[#71717A]">{project.id}</div>
                      </td>
                      <td className="py-2.5 px-4 text-[#A1A1AA]">
                        <div>{project.clientCompany || project.clientName || '—'}</div>
                        <div className="text-[11px] text-[#71717A]">{project.leadArchitect || '—'}</div>
                      </td>
                      <td className="py-2.5 px-4 text-[#63D7E8] whitespace-nowrap">
                        {project.projectType}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#e5e2e3]">
                        {project.status} · {project.progress}%
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#A1A1AA] whitespace-nowrap">
                        {spent.toFixed(0)}h / {est.toFixed(0)}h
                      </td>
                      <td
                        className="py-2.5 px-4 text-right tabular-nums font-semibold text-white whitespace-nowrap"
                        suppressHydrationWarning
                      >
                        ${(Number(project.bookingAmount) || 0).toLocaleString('en-US')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. OPERATIONAL QUICK ACTIONS */}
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
            title: 'Spatial Releases',
            subtitle: 'Pano2VR & 5-track release manager',
            icon: Layers,
            view: 'spatial-pipeline',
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
                className="p-3.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/50 hover:bg-[#262527] transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8] shrink-0">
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
              className="p-3.5 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/50 hover:bg-[#262527] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-md bg-[#131314] border border-[#353436] flex items-center justify-center text-[#63D7E8] shrink-0">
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

      {/* COMMISSION INSPECTOR POP-UP MODAL */}
      {inspectedProject && (() => {
        const accessCode = deriveAccessCode(inspectedProject, matchedFrontendProject?.code);
        const spent = Number(inspectedProject.hoursMonitoring?.hoursSpent) || 0;
        const est = Number(inspectedProject.hoursMonitoring?.estimatedHours) || 0;
        const burnPct = est > 0 ? Math.min(100, Math.round((spent / est) * 100)) : 0;
        const stages = inspectedProject.pipeline?.stages ?? [];

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="commission-inspector-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setInspectedProjectId(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-[#201f20] border border-[#353436] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-[#131314] border-b border-[#353436] flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#63D7E8]">
                    <FolderKanban className="w-3.5 h-3.5" />
                    <span>Commission Inspector · {inspectedProject.id}</span>
                  </div>
                  <h3
                    id="commission-inspector-title"
                    className="text-lg font-display font-bold text-white truncate"
                  >
                    {inspectedProject.name}
                  </h3>
                  <p className="text-xs font-mono text-[#A1A1AA]">
                    {inspectedProject.clientCompany || inspectedProject.clientName || 'Studio Client'}
                    {inspectedProject.leadArchitect ? ` · Lead: ${inspectedProject.leadArchitect}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedProjectId(null)}
                  aria-label="Close commission inspector"
                  className="p-1.5 rounded-md bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#63D7E8]/40 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleSaveInspectorChanges} className="p-5 space-y-5">
                {/* Scope & Access Code Telemetry Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                      Project Scope
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#dbfcff]">
                      {inspectedProject.projectType || inspectedProject.type || 'WebXR'}
                    </div>
                    <div className="text-[11px] font-mono text-[#A1A1AA] truncate">
                      {inspectedProject.pipeline?.pipelineType || inspectedProject.category || 'Spatial Production'}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A] inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3 text-[#63D7E8]" />
                        Client Access Code
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyAccessCode(accessCode)}
                        className="text-[10px] font-mono text-[#63D7E8] hover:text-[#dbfcff] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <div className="text-sm font-mono font-bold tracking-wider text-white tabular-nums">
                      {accessCode}
                    </div>
                    <div className="text-[11px] font-mono text-[#71717A]">
                      Portal unlock key
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#131314] border border-[#353436] space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                      Contract &amp; Burn
                    </div>
                    <div className="text-sm font-mono font-bold text-white tabular-nums">
                      ${(Number(inspectedProject.bookingAmount) || 0).toLocaleString('en-US')}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                      {spent.toFixed(0)}h / {est.toFixed(0)}h ({burnPct}%)
                    </div>
                  </div>
                </div>

                {/* Milestone Status Pipeline */}
                <div className="rounded-lg bg-[#131314] border border-[#353436] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Milestone Status
                    </span>
                    <span className="text-[11px] font-mono text-[#71717A]">
                      Click milestone to cycle state
                    </span>
                  </div>
                  {stages.length === 0 ? (
                    <div className="text-xs font-mono text-[#71717A]">
                      Standard studio delivery milestones active ({draftProgress}% complete).
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {stages.map((stage, idx) => {
                        const isDone = stage.status === 'completed';
                        const isActive = stage.status === 'in_progress' || stage.status === 'review';
                        return (
                          <button
                            key={stage.id || `${stage.name}-${idx}`}
                            type="button"
                            onClick={() => handleCycleMilestone(idx)}
                            className={`px-3 py-2 rounded-md border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              isDone
                                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                                : isActive
                                ? 'bg-[#63D7E8]/10 border-[#63D7E8]/40 text-[#dbfcff]'
                                : 'bg-[#201f20] border-[#353436] text-[#A1A1AA] hover:border-[#64748B]'
                            }`}
                          >
                            <span className="text-xs font-mono truncate">{stage.name}</span>
                            <span className="text-[10px] font-mono uppercase shrink-0 inline-flex items-center gap-1">
                              {isDone && <CheckCircle2 className="w-3 h-3" />}
                              {String(stage.status || 'pending').replace('_', ' ')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quick-Edit Form */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[#A1A1AA] block">
                      Commission Status
                    </label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as ProjectStatus)}
                      className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
                    >
                      {MODAL_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[#A1A1AA] block">
                      Payment Status
                    </label>
                    <select
                      value={draftPayment}
                      onChange={(e) => setDraftPayment(e.target.value as PaymentStatus)}
                      className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
                    >
                      {MODAL_PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[#A1A1AA] flex items-center justify-between">
                      <span>Completion</span>
                      <span className="text-[#63D7E8] tabular-nums">{draftProgress}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={draftProgress}
                      onChange={(e) => setDraftProgress(Number(e.target.value))}
                      className="w-full accent-[#63D7E8] mt-2 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-[#A1A1AA] block">
                    Production Scope &amp; Delivery Notes
                  </label>
                  <textarea
                    rows={2}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Add milestone notes, spatial handoff links, or client feedback summary..."
                    className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
                  />
                </div>

                {/* Modal Footer Actions */}
                <div className="pt-3 border-t border-[#353436] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const id = inspectedProject.id;
                        setInspectedProjectId(null);
                        onSelectProject?.(id);
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8]/50 text-xs font-mono text-[#A1A1AA] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>Log Hours Drawer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedProjectId(null);
                        onNavigateView?.('commissions');
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8]/50 text-xs font-mono text-[#dbfcff] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>Open Commissions</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedProjectId(null)}
                      className="px-3 py-1.5 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-[#A1A1AA] hover:text-white cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/50 hover:bg-[#63D7E8]/25 text-[#dbfcff] text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export function SuperAdminGA4Analytics() {
  const { showToast } = useAppStore();
  const [measurementId, setMeasurementId] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [trackSpatialEvents, setTrackSpatialEvents] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/settings?scope=ga4', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        setMeasurementId(String(json.data.measurementId || ''));
        setPropertyId(String(json.data.propertyId || ''));
        setIsEnabled(json.data.isEnabled !== undefined ? Boolean(json.data.isEnabled) : true);
        setTrackSpatialEvents(
          json.data.trackSpatialEvents !== undefined ? Boolean(json.data.trackSpatialEvents) : true
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSaveGa4Config = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedFlag(false);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: 'ga4',
          measurementId: measurementId.trim().toUpperCase(),
          propertyId: propertyId.trim(),
          isEnabled,
          trackSpatialEvents,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || 'Failed to save GA4 settings');
      }
      setSavedFlag(true);
      showToast('GA4 configuration saved and persisted.', 'success');
      setTimeout(() => setSavedFlag(false), 3000);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save GA4 configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-[11px] font-mono text-[#dbfcff] font-semibold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>Google Analytics 4</span>
        </div>
        <h3 className="text-lg font-bold font-display text-white">
          GA4 Configuration &amp; Conversion Telemetry
        </h3>
        <p className="text-xs text-[#A1A1AA]">
          Configure GA4 measurement stream identifiers and review acquisition, spatial engagement, and conversion metrics.
        </p>
      </div>

      <form
        onSubmit={handleSaveGa4Config}
        className="p-4 rounded-lg bg-[#201f20] border border-[#353436] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4 space-y-1">
          <label className="text-[11px] font-mono text-[#A1A1AA] block">
            GA4 Measurement ID
          </label>
          <input
            type="text"
            value={measurementId}
            onChange={(e) => setMeasurementId(e.target.value)}
            placeholder="G-XXXXXXXXXX"
            className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
        </div>
        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] font-mono text-[#A1A1AA] block">
            GA4 Property ID
          </label>
          <input
            type="text"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            placeholder="e.g. 429180321"
            className="w-full px-3 py-2 rounded-md bg-[#131314] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#dbfcff]"
          />
        </div>
        <div className="md:col-span-3 flex items-center gap-4 py-2 text-xs font-mono text-[#A1A1AA]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="accent-[#dbfcff]"
            />
            <span>Active</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={trackSpatialEvents}
              onChange={(e) => setTrackSpatialEvents(e.target.checked)}
              className="accent-[#dbfcff]"
            />
            <span>XR Events</span>
          </label>
        </div>
        <div className="md:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full md:w-auto px-4 py-2 rounded-md bg-[#dbfcff] hover:bg-[#63D7E8] text-[#131314] text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {savedFlag ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : savedFlag ? 'Saved' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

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
  onNavigateView,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: SectionDirectoryCard[];
  onNavigateView?: (view: string) => void;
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
        {cards.map((card) => {
          const internalMatch = card.href.match(/^\/admin\/dashboard\?(?:section|view)=([^&]+)/);
          if (internalMatch && onNavigateView) {
            const targetSection = decodeURIComponent(internalMatch[1]);
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => onNavigateView(targetSection)}
                className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/50 hover:bg-[#262527] transition-colors flex flex-col justify-between gap-3 group text-left cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-display font-semibold text-white">
                      {card.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#dbfcff] shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{card.description}</p>
                </div>
                <div className="text-[11px] font-mono text-[#71717A] pt-2 border-t border-[#353436]">
                  {card.meta}
                </div>
              </button>
            );
          }
          return (
            <Link
              key={card.title}
              href={card.href}
              className="p-4 rounded-lg bg-[#201f20] border border-[#353436] hover:border-[#dbfcff]/50 hover:bg-[#262527] transition-colors flex flex-col justify-between gap-3 group"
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
          );
        })}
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
          title: 'VR Tour Builder (Pano2VR)',
          description: 'Manage multi-node 360° panoramas, floorplans, and Pano2VR Web Output releases.',
          href: '/xr-world/virtual-tour/tour-builder',
          meta: 'Pano2VR Authoring',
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