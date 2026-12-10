'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import SuperAdminTelemetryCard from '@/components/admin/SuperAdminTelemetryCard';
import {
  Button,
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SectionHeader,
  SegmentedControl,
  StatusLabel,
  Surface,
  Tabs,
  type DataTableColumn,
} from '@/components/ui';
import type { AuditEvent, VRSessionItem } from '@/lib/frontend/types';
import {
  Activity,
  BarChart3,
  Building2,
  FolderKanban,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  StopCircle,
} from 'lucide-react';

type SuperAdminTab = 'overview' | 'organizations' | 'sessions' | 'audit';

interface OrgSummary {
  id: string;
  organization: string;
  contact: string;
  email: string;
  projectCount: number;
  activeCodes: string;
  totalBudgetUsd: number;
  paidUsd: number;
}

const RBAC_MATRIX = [
  {
    role: 'super_admin',
    tier: 'Platform Governance',
    dashboards: '/app/super-admin · All Workspaces',
    permissions: 'Full platform governance, feature flags, audit trail, billing, RBAC policy',
  },
  {
    role: 'admin',
    tier: 'Studio Operations & PM',
    dashboards: '/app/admin/*',
    permissions: 'Projects, canonical service assignments, leads, quotes, invoices, approvals, CMS',
  },
  {
    role: 'editor',
    tier: 'Spatial & Visual Authoring',
    dashboards: '/app/builder · /editor/*',
    permissions: 'Upload master/derivative assets, edit Experience Config, publish XR snapshots',
  },
  {
    role: 'team',
    tier: 'Production Specialist',
    dashboards: '/app/builder',
    permissions: 'Assigned project production tasks, asset uploads, time logging (non-publishing)',
  },
  {
    role: 'client',
    tier: 'Client Portal',
    dashboards: '/app/client/*',
    permissions: 'Scoped project viewing, milestone sign-offs, revision notes, published XR launch',
  },
  {
    role: 'viewer',
    tier: 'Stakeholder Read-Only',
    dashboards: '/app/client',
    permissions: 'Read-only access to explicitly assigned projects and published deliverables',
  },
  {
    role: 'public',
    tier: 'Public Website & Shared XR',
    dashboards: '/ · /experience/*',
    permissions: 'Public marketing catalog, quote/booking intake, public published XR links only',
  },
];

export default function SuperAdminOverviewPage() {
  const {
    state,
    uiMode,
    setUiMode,
    toggleFeatureFlag,
    endVRSession,
    resetWorkspace,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('overview');
  const [sessionFilter, setSessionFilter] = useState<'all' | 'active' | 'ended'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditSeverity, setAuditSeverity] = useState<'all' | 'info' | 'warning' | 'critical'>('all');

  const totalPipelineUsd = useMemo(
    () => state.projects.reduce((sum, p) => sum + p.budgetUsd, 0),
    [state.projects]
  );

  const totalRevenue = useMemo(
    () =>
      state.invoices
        .filter((inv) => inv.status === 'paid')
        .reduce((sum, inv) => sum + inv.amountUsd, 0),
    [state.invoices]
  );

  const activeVrCount = useMemo(
    () => state.vrSessions.filter((s) => s.status === 'active').length,
    [state.vrSessions]
  );

  const publishedExpCount = useMemo(
    () => state.experiences.filter((e) => e.status === 'published').length,
    [state.experiences]
  );

  const divisionCounts = useMemo(() => {
    let studio = 0;
    let xr = 0;
    for (const project of state.projects) {
      for (const svc of project.services) {
        if (svc.pillar === 'studio') studio += 1;
        else xr += 1;
      }
    }
    return { studio, xr };
  }, [state.projects]);

  const organizations = useMemo<OrgSummary[]>(() => {
    const map = new Map<string, OrgSummary>();
    for (const p of state.projects) {
      const existing = map.get(p.clientOrganization);
      const paidForProject = state.invoices
        .filter((inv) => inv.projectId === p.id && inv.status === 'paid')
        .reduce((sum, inv) => sum + inv.amountUsd, 0);

      if (existing) {
        existing.projectCount += 1;
        existing.totalBudgetUsd += p.budgetUsd;
        existing.paidUsd += paidForProject;
        existing.activeCodes = `${existing.activeCodes}, ${p.clientAccessCode}`;
      } else {
        map.set(p.clientOrganization, {
          id: p.clientOrganization,
          organization: p.clientOrganization,
          contact: p.clientContactName,
          email: p.clientContactEmail,
          projectCount: 1,
          activeCodes: p.clientAccessCode,
          totalBudgetUsd: p.budgetUsd,
          paidUsd: paidForProject,
        });
      }
    }
    return Array.from(map.values());
  }, [state.projects, state.invoices]);

  const filteredSessions = useMemo(() => {
    if (sessionFilter === 'all') return state.vrSessions;
    return state.vrSessions.filter((s) => s.status === sessionFilter);
  }, [state.vrSessions, sessionFilter]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return state.auditEvents.filter((ev) => {
      const sevOk = auditSeverity === 'all' || ev.severity === auditSeverity;
      const searchOk =
        !q ||
        ev.actor.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.target.toLowerCase().includes(q) ||
        ev.actorRole.toLowerCase().includes(q);
      return sevOk && searchOk;
    });
  }, [state.auditEvents, auditSearch, auditSeverity]);

  const auditColumns: Array<DataTableColumn<AuditEvent>> = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      mono: true,
      render: (row) => new Date(row.timestamp).toLocaleString(),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div>
          <div className="font-medium text-[var(--vz-text-primary)]">{row.actor}</div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            {row.actorRole}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => row.action,
    },
    {
      key: 'target',
      header: 'Target',
      render: (row) => (
        <span className="text-xs text-[var(--vz-text-secondary)]">{row.target}</span>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => (
        <StatusLabel
          tone={
            row.severity === 'critical'
              ? 'danger'
              : row.severity === 'warning'
              ? 'warning'
              : 'info'
          }
          label={row.severity}
        />
      ),
    },
  ];

  const orgColumns: Array<DataTableColumn<OrgSummary>> = [
    {
      key: 'org',
      header: 'Client Organization',
      render: (row) => (
        <div>
          <div className="font-semibold text-[var(--vz-text-primary)]">{row.organization}</div>
          <div className="text-xs text-[var(--vz-text-secondary)]">
            {row.contact} · {row.email}
          </div>
        </div>
      ),
    },
    {
      key: 'codes',
      header: 'Access Codes',
      mono: true,
      render: (row) => (
        <span className="text-[var(--vz-accent)] font-semibold">{row.activeCodes}</span>
      ),
    },
    {
      key: 'projects',
      header: 'Commissions',
      align: 'right',
      mono: true,
      render: (row) => String(row.projectCount),
    },
    {
      key: 'budget',
      header: 'Contract Value',
      align: 'right',
      mono: true,
      render: (row) => `$${row.totalBudgetUsd.toLocaleString('en-US')}`,
    },
    {
      key: 'paid',
      header: 'Settled',
      align: 'right',
      mono: true,
      render: (row) => `$${row.paidUsd.toLocaleString('en-US')}`,
    },
  ];

  const sessionColumns: Array<DataTableColumn<VRSessionItem>> = [
    {
      key: 'experience',
      header: 'Experience & Project',
      render: (row) => (
        <div>
          <div className="font-medium text-[var(--vz-text-primary)]">{row.experienceTitle}</div>
          <div className="text-xs text-[var(--vz-text-secondary)]">
            {row.projectTitle} · {row.userName}
          </div>
        </div>
      ),
    },
    {
      key: 'runtime',
      header: 'Runtime',
      mono: true,
      render: (row) => row.runtime,
    },
    {
      key: 'device',
      header: 'Device',
      render: (row) => <span className="text-xs text-[var(--vz-text-secondary)]">{row.deviceType}</span>,
    },
    {
      key: 'perf',
      header: 'FPS / Latency',
      align: 'right',
      mono: true,
      render: (row) => `${row.fpsEstimate} fps · ${row.latencyMs}ms`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusLabel
          tone={row.status === 'active' ? 'success' : 'neutral'}
          label={row.status === 'active' ? 'Active' : 'Ended'}
        />
      ),
    },
    {
      key: 'action',
      header: 'Control',
      align: 'right',
      render: (row) =>
        row.status === 'active' ? (
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              endVRSession(row.id);
              showToast(`Terminated session ${row.id} (${row.experienceTitle}).`, 'info');
            }}
          >
            <StopCircle className="w-3.5 h-3.5" />
            End Session
          </Button>
        ) : (
          <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">Closed</span>
        ),
    },
  ];

  const handleToggleFlag = (key: string, label: string, current: boolean) => {
    toggleFeatureFlag(key);
    showToast(`${label} ${current ? 'disabled' : 'enabled'}.`, 'success');
  };

  return (
    <RoleLayout role="super_admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Platform Governance · Super Admin"
          title="Super Admin Command Center"
          description="Global governance across VizTR Studio and XR World commissions, tenant organizations, 7-role RBAC policy, live XR sessions, feature flags, and immutable audit events."
          actions={
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  resetWorkspace();
                  showToast('Workspace reset to default architectural seed data.', 'info');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Seed
              </Button>
              <Link href="/app/super-admin/analytics">
                <Button variant="secondary" size="sm">
                  <BarChart3 className="w-3.5 h-3.5" />
                  Analytics
                </Button>
              </Link>
              <Link href="/app/admin">
                <Button size="sm">
                  <FolderKanban className="w-3.5 h-3.5" />
                  Admin / PM Desk
                </Button>
              </Link>
            </>
          }
        />

        {/* KPI STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Active Commissions</span>
              <FolderKanban className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {state.projects.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)] font-mono tabular-nums">
              ${totalPipelineUsd.toLocaleString('en-US')} total value
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>XR World Experiences</span>
              <Shield className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {publishedExpCount} / {state.experiences.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)] font-mono">
              Published · Studio {divisionCounts.studio} · XR {divisionCounts.xr}
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Live XR Sessions</span>
              <Activity className="w-4 h-4 text-[var(--vz-success)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {activeVrCount}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)] font-mono">
              {state.vrSessions.length} total logged today
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Settled Revenue</span>
              <SlidersHorizontal className="w-4 h-4 text-[var(--vz-text-secondary)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              ${totalRevenue.toLocaleString('en-US')}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)] font-mono">
              {organizations.length} client organizations
            </div>
          </Surface>
        </div>

        {/* GOVERNANCE WORKSPACE TABS */}
        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as SuperAdminTab)}
          items={[
            { id: 'overview', label: 'Feature Flags & Health', count: state.featureFlags.length },
            { id: 'organizations', label: 'Organizations & RBAC', count: organizations.length },
            { id: 'sessions', label: 'Live XR Sessions', count: activeVrCount },
            { id: 'audit', label: 'Security & Audit Log', count: state.auditEvents.length },
          ]}
        />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={uiMode === 'error' ? 'error' : activeTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeInOut' }}
          >
        {uiMode === 'error' ? (
          <ErrorState
            title="Governance telemetry temporarily unavailable"
            description="A simulated preview error is active. Click retry to restore live frontend governance controls."
            onRetry={() => setUiMode('ready')}
          />
        ) : activeTab === 'overview' ? (
          <div className="space-y-6">
            <SuperAdminTelemetryCard />
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Platform Feature Flags"
                description="Toggle XR runtime capabilities, storage governance, and client portal switches. All changes log immediately to the audit trail."
              />
              <div className="divide-y divide-[var(--vz-border)]">
                {state.featureFlags.map((flag) => (
                  <div
                    key={flag.key}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-[var(--vz-text-primary)]">
                        {flag.label}
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)]">{flag.description}</p>
                      <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                        {flag.key} · {flag.category} · Updated{' '}
                        {new Date(flag.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={flag.enabled ? 'primary' : 'secondary'}
                      onClick={() => handleToggleFlag(flag.key, flag.label, flag.enabled)}
                    >
                      {flag.enabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                ))}
              </div>
            </Surface>

            <div className="space-y-3">
              <SectionHeader
                title="Recent Governance Activity"
                description="Latest 6 platform actions across Super Admin, Admin/PM, Builder, and Client Portal."
                actions={
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('audit')}>
                    View Full Audit Log
                  </Button>
                }
              />
              <DataTable
                loading={uiMode === 'loading'}
                columns={auditColumns}
                rows={state.auditEvents.slice(0, 6)}
                rowKey={(row) => row.id}
              />
            </div>
          </div>
        ) : activeTab === 'organizations' ? (
          <div className="space-y-6">
            <div className="space-y-3">
              <SectionHeader
                title="Client Organizations"
                description="Tenant-isolated client accounts derived live from active VizTR commissions and invoice settlements."
                actions={
                  <Link href="/app/admin/clients">
                    <Button variant="secondary" size="sm">
                      <Building2 className="w-3.5 h-3.5" />
                      Open Client Directory
                    </Button>
                  </Link>
                }
              />
              <DataTable
                loading={uiMode === 'loading'}
                columns={orgColumns}
                rows={organizations}
                rowKey={(row) => row.id}
              />
            </div>

            <div className="space-y-3">
              <SectionHeader
                title="Canonical 7-Role RBAC Authority Matrix"
                description="Strictly mirrors VizTR's security architecture across platform, project, and public boundaries."
              />
              <DataTable
                loading={uiMode === 'loading'}
                rowKey={(row) => row.role}
                rows={RBAC_MATRIX}
                columns={[
                  {
                    key: 'role',
                    header: 'Role Key',
                    mono: true,
                    render: (row) => (
                      <span className="font-semibold text-[var(--vz-accent)]">{row.role}</span>
                    ),
                  },
                  {
                    key: 'tier',
                    header: 'Authority Tier',
                    render: (row) => row.tier,
                  },
                  {
                    key: 'dashboards',
                    header: 'Workspace Scope',
                    mono: true,
                    render: (row) => row.dashboards,
                  },
                  {
                    key: 'permissions',
                    header: 'Capabilities',
                    render: (row) => (
                      <span className="text-xs text-[var(--vz-text-secondary)]">
                        {row.permissions}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        ) : activeTab === 'sessions' ? (
          <div className="space-y-4">
            <SectionHeader
              title="Live XR & VR Session Monitor"
              description="Inspect browser-native WebXR, VizSplat, Virtual Tour, and standalone VR client sessions."
              actions={
                <SegmentedControl
                  value={sessionFilter}
                  onChange={(value) => setSessionFilter(value as 'all' | 'active' | 'ended')}
                  options={[
                    { value: 'all', label: `All (${state.vrSessions.length})` },
                    { value: 'active', label: `Active (${activeVrCount})` },
                    {
                      value: 'ended',
                      label: `Ended (${state.vrSessions.length - activeVrCount})`,
                    },
                  ]}
                />
              }
            />
            <DataTable
              loading={uiMode === 'loading'}
              columns={sessionColumns}
              rows={filteredSessions}
              rowKey={(row) => row.id}
              emptyTitle="No matching XR sessions"
              emptyDescription="No client WebXR, VizSplat, or Virtual Reality sessions match this status filter."
            />
          </div>
        ) : (
          <div className="space-y-4">
            <FilterBar
              searchValue={auditSearch}
              onSearchChange={setAuditSearch}
              searchPlaceholder="Filter by actor, action, target, or role..."
            >
              <SegmentedControl
                value={auditSeverity}
                onChange={(value) =>
                  setAuditSeverity(value as 'all' | 'info' | 'warning' | 'critical')
                }
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'info', label: 'Info' },
                  { value: 'warning', label: 'Warning' },
                  { value: 'critical', label: 'Critical' },
                ]}
              />
            </FilterBar>
            <DataTable
              loading={uiMode === 'loading'}
              columns={auditColumns}
              rows={filteredAudits}
              rowKey={(row) => row.id}
              emptyTitle="No audit events match"
              emptyDescription="Clear search filters to inspect the full governance activity stream."
            />
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </div>
    </RoleLayout>
  );
}
