'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import {
  CreateProjectDialog,
  ProjectInspectorDrawer,
  formatLabel,
  projectStatusTone,
} from '@/components/dashboard/AdminProjectModals';
import CommissionBudgetHoursChart from '@/components/dashboard/CommissionBudgetHoursChart';
import {
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  SectionHeader,
  StatusLabel,
  Surface,
  type DataTableColumn,
} from '@/components/ui';
import type { Project } from '@/lib/frontend/types';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FolderOpen,
  Plus,
  Target,
  Users,
} from 'lucide-react';

export default function AdminDashboard() {
  const {
    state,
    uiMode,
    setUiMode,
    activeProfile,
    submitApprovalDecision,
    updateLeadStatus,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const openLeads = useMemo(
    () => state.leads.filter((l) => l.status === 'new' || l.status === 'qualified' || l.status === 'proposal_sent'),
    [state.leads]
  );

  const pendingApprovals = useMemo(
    () =>
      state.approvals.filter(
        (a) => a.state === 'pending' || a.state === 'changes_requested'
      ),
    [state.approvals]
  );

  const scheduledMeetings = useMemo(
    () => state.meetings.filter((m) => m.status === 'scheduled'),
    [state.meetings]
  );

  const totalBudgetUsd = useMemo(
    () => state.projects.reduce((sum, p) => sum + p.budgetUsd, 0),
    [state.projects]
  );

  const projectColumns: Array<DataTableColumn<Project>> = [
    {
      key: 'project',
      header: 'Commission & Client',
      render: (row) => (
        <div className="min-w-0">
          <div className="font-semibold text-[var(--vz-text-primary)] truncate">{row.title}</div>
          <div className="text-xs text-[var(--vz-text-secondary)] truncate">
            <span className="font-mono text-[var(--vz-text-tertiary)]">{row.code}</span> ·{' '}
            {row.clientOrganization}
          </div>
        </div>
      ),
    },
    {
      key: 'services',
      header: 'Scoped Services',
      render: (row) => {
        const studio = row.services.filter((s) => s.pillar === 'studio').length;
        const xr = row.services.filter((s) => s.pillar === 'xr-world').length;
        return (
          <div className="text-xs font-mono text-[var(--vz-text-secondary)]">
            {row.services.length} total{' '}
            <span className="text-[var(--vz-text-tertiary)]">
              ({studio} Studio · {xr} XR)
            </span>
          </div>
        );
      },
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row) => (
        <div className="w-28 space-y-1">
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-[var(--vz-text-secondary)]">
            <span>{row.spentHours}h</span>
            <span>{row.progressPercent}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] overflow-hidden">
            <div
              className="h-full bg-[var(--vz-accent)] rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, row.progressPercent))}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'budget',
      header: 'Contract',
      align: 'right',
      mono: true,
      render: (row) => `$${row.budgetUsd.toLocaleString('en-US')}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusLabel tone={projectStatusTone(row.status)} label={formatLabel(row.status)} />
      ),
    },
  ];

  return (
    <RoleLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Studio Operations · Admin / Project Management"
          title="Project Management Desk"
          description="Orchestrate active VizTR Studio and XR World commissions, attach canonical services, triage inbound public leads, and clear client sign-off gates."
          actions={
            <>
              <Link href="/app/admin/leads">
                <Button variant="secondary" size="sm">
                  <Target className="w-3.5 h-3.5" />
                  Leads ({openLeads.length})
                </Button>
              </Link>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                New Project
              </Button>
            </>
          }
        />

        {/* KPI STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Active Commissions</span>
              <FolderOpen className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {state.projects.length}
            </div>
            <div className="text-xs font-mono text-[var(--vz-text-secondary)] tabular-nums">
              ${totalBudgetUsd.toLocaleString('en-US')} contract pipeline
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Open Leads &amp; Briefs</span>
              <Target className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {openLeads.length}
            </div>
            <div className="text-xs font-mono text-[var(--vz-text-secondary)]">
              Synced from Quote &amp; Contact forms
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Pending Approvals</span>
              <CheckCircle2 className="w-4 h-4 text-[var(--vz-warning)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {pendingApprovals.length}
            </div>
            <div className="text-xs font-mono text-[var(--vz-text-secondary)]">
              Client review &amp; revision gates
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Scheduled Reviews</span>
              <Calendar className="w-4 h-4 text-[var(--vz-success)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {scheduledMeetings.length}
            </div>
            <div className="text-xs font-mono text-[var(--vz-text-secondary)]">
              Synced from Book Consultation
            </div>
          </Surface>
        </div>

        {uiMode === 'error' ? (
          <ErrorState
            title="Unable to sync Admin operations state"
            description="A simulated preview error is active. Click retry to restore live project operations."
            onRetry={() => setUiMode('ready')}
          />
        ) : (
          <div className="space-y-6">
            <CommissionBudgetHoursChart
              projects={state.projects}
              onSelectProject={(projectId) => setSelectedProjectId(projectId)}
            />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT: ACTIVE COMMISSIONS TABLE (8 COLS) */}
            <div className="xl:col-span-8 space-y-3">
              <SectionHeader
                title="Active Production Queue"
                description="Select any commission to inspect services, attach canonical XR formats, log hours, or jump to Builder."
                actions={
                  <Link
                    href="/app/admin/projects"
                    className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1"
                  >
                    <span>All Projects</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                }
              />
              <DataTable
                loading={uiMode === 'loading'}
                columns={projectColumns}
                rows={state.projects}
                rowKey={(row) => row.id}
                onRowClick={(row) => setSelectedProjectId(row.id)}
                emptyTitle="No commissions yet"
                emptyDescription="Create your first VizTR Studio or XR World commission to populate the pipeline."
              />
            </div>

            {/* RIGHT: APPROVALS + LEADS + MEETINGS (4 COLS) */}
            <div className="xl:col-span-4 space-y-5">
              {/* Pending Approvals */}
              <Surface padding="md" className="space-y-4">
                <SectionHeader
                  title="Client Approval Gates"
                  actions={
                    <Link
                      href="/app/admin/approvals"
                      className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                    >
                      View all
                    </Link>
                  }
                />
                {pendingApprovals.length === 0 ? (
                  <p className="text-xs text-[var(--vz-text-tertiary)]">
                    All client revision and publish gates are cleared.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--vz-border)]">
                    {pendingApprovals.slice(0, 3).map((item) => (
                      <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                              {item.targetTitle}
                            </div>
                            <div className="text-[11px] text-[var(--vz-text-tertiary)]">
                              Reviewer: {item.reviewerName}
                            </div>
                          </div>
                          <StatusLabel
                            tone={item.state === 'changes_requested' ? 'danger' : 'warning'}
                            label={formatLabel(item.state)}
                          />
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              submitApprovalDecision(
                                item.id,
                                'approved',
                                'Approved from Admin Operations Desk.',
                                activeProfile.name
                              );
                              showToast(`Approved "${item.targetTitle}".`, 'success');
                            }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>

              {/* Latest Inbound Leads */}
              <Surface padding="md" className="space-y-4">
                <SectionHeader
                  title="Inbound Public Briefs"
                  actions={
                    <Link
                      href="/app/admin/leads"
                      className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                    >
                      Triage all
                    </Link>
                  }
                />
                <div className="divide-y divide-[var(--vz-border)]">
                  {state.leads.slice(0, 3).map((lead) => (
                    <div key={lead.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                            {lead.company}
                          </div>
                          <div className="text-[11px] text-[var(--vz-text-secondary)] truncate">
                            {lead.fullName} · {lead.budgetRange}
                          </div>
                        </div>
                        <StatusLabel
                          tone={
                            lead.status === 'converted'
                              ? 'success'
                              : lead.status === 'new'
                              ? 'info'
                              : 'warning'
                          }
                          label={formatLabel(lead.status)}
                        />
                      </div>
                      {lead.status === 'new' && (
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              updateLeadStatus(lead.id, 'qualified');
                              showToast(`Marked ${lead.company} as Qualified.`, 'success');
                            }}
                          >
                            Mark Qualified
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Surface>

              {/* Upcoming Reviews */}
              <Surface padding="md" className="space-y-4">
                <SectionHeader
                  title="Upcoming Sessions"
                  actions={
                    <Link
                      href="/app/admin/meetings"
                      className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                    >
                      Schedule
                    </Link>
                  }
                />
                <div className="divide-y divide-[var(--vz-border)]">
                  {scheduledMeetings.slice(0, 3).map((mtg) => (
                    <div key={mtg.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                        {mtg.title}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                        {mtg.scheduledFor} · {mtg.channel}
                      </div>
                    </div>
                  ))}
                </div>
              </Surface>

              {/* Quick Jump */}
              <Surface padding="sm" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[var(--vz-accent)] shrink-0" />
                  <span className="text-xs font-medium text-[var(--vz-text-primary)] truncate">
                    Team Capacity &amp; Hours
                  </span>
                </div>
                <Link
                  href="/app/admin/team"
                  className="text-xs font-mono text-[var(--vz-accent)] hover:underline shrink-0"
                >
                  Open →
                </Link>
              </Surface>
            </div>
          </div>
          </div>
        )}
      </div>

      <CreateProjectDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(proj) => setSelectedProjectId(proj.id)}
      />

      <ProjectInspectorDrawer
        projectId={selectedProjectId}
        onClose={() => setSelectedProjectId(null)}
      />
    </RoleLayout>
  );
}
