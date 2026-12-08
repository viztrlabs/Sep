'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Building2,
  FolderKanban,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  StopCircle,
  ExternalLink,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useSuperAdminStore } from '@/lib/super-admin-store';
import { useAppStore } from '@/lib/store';
import {
  Button,
  DataTable,
  ErrorState,
  FilterBar,
  SectionHeader,
  SegmentedControl,
  StatusLabel,
  Surface,
  Tabs,
  type DataTableColumn,
} from '@/components/ui';
import type { AuditEvent, VRSessionItem } from '@/lib/frontend/types';

export type GovernanceSuiteTab = 'organizations' | 'sessions' | 'audit' | 'flags';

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

export interface CanonicalRbacRow {
  role: string;
  tier: string;
  dashboards: string;
  permissions: string;
}

export const CANONICAL_RBAC_MATRIX: CanonicalRbacRow[] = [
  {
    role: 'super_admin',
    tier: 'Platform Governance',
    dashboards: '/admin/dashboard · All Workspaces',
    permissions: 'Full platform governance, feature flags, audit trail, billing, RBAC policy',
  },
  {
    role: 'admin',
    tier: 'Studio Operations & PM',
    dashboards: '/admin/dashboard · /app/admin/*',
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

export function CanonicalRbacMatrixTable({ loading = false }: { loading?: boolean }) {
  return (
    <div className="space-y-3">
      <SectionHeader
        title="Canonical 7-Role RBAC Authority Matrix"
        description="Enforced across server middleware, workspace routes, and client portal boundaries."
      />
      <DataTable
        loading={loading}
        rowKey={(row) => row.role}
        rows={CANONICAL_RBAC_MATRIX}
        columns={[
          {
            key: 'role',
            header: 'Role Key',
            mono: true,
            render: (row) => (
              <span className="font-semibold text-[#dbfcff]">{row.role}</span>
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
              <span className="text-xs text-[#A1A1AA]">{row.permissions}</span>
            ),
          },
        ]}
      />
    </div>
  );
}

export default function SuperAdminGovernanceSuite({
  initialTab = 'organizations',
  singleView = false,
  externalSearch = '',
}: {
  initialTab?: GovernanceSuiteTab;
  singleView?: boolean;
  externalSearch?: string;
}) {
  const {
    state,
    uiMode,
    setUiMode,
    toggleFeatureFlag,
    endVRSession,
    resetWorkspace,
  } = useFrontendData();
  const superAdmin = useSuperAdminStore();
  const { showToast } = useAppStore();

  const [activeTab, setActiveTab] = useState<GovernanceSuiteTab>(initialTab);
  const [sessionFilter, setSessionFilter] = useState<'all' | 'active' | 'ended'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditSeverity, setAuditSeverity] = useState<'all' | 'info' | 'warning' | 'critical'>('all');
  const [orgSearch, setOrgSearch] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    void superAdmin.fetchFeatureToggles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveOrgSearch = orgSearch || externalSearch;
  const effectiveAuditSearch = auditSearch || externalSearch;

  const totalPipelineUsd = useMemo(
    () => (state.projects || []).reduce((sum, p) => sum + (Number(p?.budgetUsd) || 0), 0),
    [state.projects]
  );

  const totalRevenue = useMemo(
    () =>
      (state.invoices || [])
        .filter((inv) => inv?.status === 'paid')
        .reduce((sum, inv) => sum + (Number(inv?.amountUsd) || 0), 0),
    [state.invoices]
  );

  const activeVrCount = useMemo(
    () => (state.vrSessions || []).filter((s) => s?.status === 'active').length,
    [state.vrSessions]
  );

  const publishedExpCount = useMemo(
    () => (state.experiences || []).filter((e) => e?.status === 'published').length,
    [state.experiences]
  );

  const organizations = useMemo<OrgSummary[]>(() => {
    const map = new Map<string, OrgSummary>();
    for (const p of state.projects || []) {
      const orgName = String(p?.clientOrganization ?? 'Unnamed Organization');
      const existing = map.get(orgName);
      const paidForProject = (state.invoices || [])
        .filter((inv) => inv?.projectId === p?.id && inv?.status === 'paid')
        .reduce((sum, inv) => sum + (Number(inv?.amountUsd) || 0), 0);

      if (existing) {
        existing.projectCount += 1;
        existing.totalBudgetUsd += Number(p?.budgetUsd) || 0;
        existing.paidUsd += paidForProject;
        existing.activeCodes = `${existing.activeCodes}, ${String(p?.clientAccessCode ?? '')}`;
      } else {
        map.set(orgName, {
          id: orgName,
          organization: orgName,
          contact: String(p?.clientContactName ?? '—'),
          email: String(p?.clientContactEmail ?? '—'),
          projectCount: 1,
          activeCodes: String(p?.clientAccessCode ?? '—'),
          totalBudgetUsd: Number(p?.budgetUsd) || 0,
          paidUsd: paidForProject,
        });
      }
    }
    const q = String(effectiveOrgSearch ?? '').trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      (org) =>
        String(org.organization ?? '').toLowerCase().includes(q) ||
        String(org.contact ?? '').toLowerCase().includes(q) ||
        String(org.email ?? '').toLowerCase().includes(q) ||
        String(org.activeCodes ?? '').toLowerCase().includes(q)
    );
  }, [state.projects, state.invoices, effectiveOrgSearch]);

  const filteredSessions = useMemo(() => {
    const q = String(externalSearch ?? '').trim().toLowerCase();
    return (state.vrSessions || []).filter((s) => {
      const statusOk = sessionFilter === 'all' || s?.status === sessionFilter;
      const searchOk =
        !q ||
        String(s?.experienceTitle ?? '').toLowerCase().includes(q) ||
        String(s?.projectTitle ?? '').toLowerCase().includes(q) ||
        String(s?.userName ?? '').toLowerCase().includes(q) ||
        String(s?.runtime ?? '').toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [state.vrSessions, sessionFilter, externalSearch]);

  const filteredAudits = useMemo(() => {
    const q = String(effectiveAuditSearch ?? '').trim().toLowerCase();
    return (state.auditEvents || []).filter((ev) => {
      const sevOk = auditSeverity === 'all' || ev?.severity === auditSeverity;
      const searchOk =
        !q ||
        String(ev?.actor ?? '').toLowerCase().includes(q) ||
        String(ev?.action ?? '').toLowerCase().includes(q) ||
        String(ev?.target ?? '').toLowerCase().includes(q) ||
        String(ev?.actorRole ?? '').toLowerCase().includes(q);
      return sevOk && searchOk;
    });
  }, [state.auditEvents, effectiveAuditSearch, auditSeverity]);

  const handleSyncedFlagToggle = (key: string, label: string, currentEnabled: boolean) => {
    void superAdmin.toggleFeature(key, !currentEnabled);
    toggleFeatureFlag(key);
    showToast(`${label} ${currentEnabled ? 'disabled' : 'enabled'}.`, 'success');
  };

  const orgColumns: Array<DataTableColumn<OrgSummary>> = [
    {
      key: 'org',
      header: 'Client Organization',
      render: (row) => (
        <div>
          <div className="font-semibold text-white">{row.organization}</div>
          <div className="text-xs text-[#A1A1AA]">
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
        <span className="text-[#dbfcff] font-semibold">{row.activeCodes}</span>
      ),
    },
    {
      key: 'projects',
      header: 'Commissions',
      align: 'right',
      mono: true,
      render: (row) => <span className="tabular-nums">{row.projectCount}</span>,
    },
    {
      key: 'budget',
      header: 'Contract Value',
      align: 'right',
      mono: true,
      render: (row) => (
        <span className="tabular-nums">${row.totalBudgetUsd.toLocaleString('en-US')}</span>
      ),
    },
    {
      key: 'paid',
      header: 'Settled',
      align: 'right',
      mono: true,
      render: (row) => <span className="tabular-nums">${row.paidUsd.toLocaleString('en-US')}</span>,
    },
  ];

  const sessionColumns: Array<DataTableColumn<VRSessionItem>> = [
    {
      key: 'experience',
      header: 'Experience & Project',
      render: (row) => (
        <div>
          <div className="font-medium text-white">{row.experienceTitle}</div>
          <div className="text-xs text-[#A1A1AA]">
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
      render: (row) => <span className="text-xs text-[#A1A1AA]">{row.deviceType}</span>,
    },
    {
      key: 'perf',
      header: 'FPS / Latency',
      align: 'right',
      mono: true,
      render: (row) => (
        <span className="tabular-nums">
          {row.fpsEstimate} fps · {row.latencyMs}ms
        </span>
      ),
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
          <span className="text-xs font-mono text-[#71717A]">Closed</span>
        ),
    },
  ];

  const auditColumns: Array<DataTableColumn<AuditEvent>> = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      mono: true,
      render: (row) => (
        <span className="tabular-nums">{new Date(row.timestamp).toLocaleString()}</span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div>
          <div className="font-medium text-white">{row.actor}</div>
          <div className="text-[11px] font-mono text-[#71717A]">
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
        <span className="text-xs text-[#A1A1AA]">{row.target}</span>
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

  return (
    <div className="space-y-6">
      {!singleView && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#dbfcff]">
                Platform Governance · Unified Super Admin Suite
              </div>
              <h2 className="text-2xl font-display font-bold text-white">
                Organizations, RBAC, XR Sessions &amp; Audit Governance
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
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
              <Link href="/app/admin/workspace">
                <Button variant="secondary" size="sm">
                  <ExternalLink className="w-3.5 h-3.5" />
                  Google Workspace Hub
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#71717A]">
                <span>Active Commissions</span>
                <FolderKanban className="w-4 h-4 text-[#dbfcff]" />
              </div>
              <div className="text-2xl font-display font-semibold font-mono tabular-nums text-white">
                {state.projects.length}
              </div>
              <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                ${totalPipelineUsd.toLocaleString('en-US')} total value
              </div>
            </Surface>

            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#71717A]">
                <span>XR World Experiences</span>
                <Shield className="w-4 h-4 text-[#dbfcff]" />
              </div>
              <div className="text-2xl font-display font-semibold font-mono tabular-nums text-white">
                {publishedExpCount} / {state.experiences.length}
              </div>
              <div className="text-xs font-mono text-[#A1A1AA]">
                Published spatial links
              </div>
            </Surface>

            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#71717A]">
                <span>Live XR Sessions</span>
                <Activity className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-display font-semibold font-mono tabular-nums text-white">
                {activeVrCount}
              </div>
              <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                {state.vrSessions.length} logged today
              </div>
            </Surface>

            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-[#71717A]">
                <span>Settled Revenue</span>
                <SlidersHorizontal className="w-4 h-4 text-[#A1A1AA]" />
              </div>
              <div className="text-2xl font-display font-semibold font-mono tabular-nums text-white">
                ${totalRevenue.toLocaleString('en-US')}
              </div>
              <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                {organizations.length} client organizations
              </div>
            </Surface>
          </div>

          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as GovernanceSuiteTab)}
            items={[
              { id: 'organizations', label: 'Organizations & RBAC', count: organizations.length },
              { id: 'sessions', label: 'Live XR Sessions', count: activeVrCount },
              { id: 'flags', label: 'Feature Flags Sync', count: superAdmin.featureToggles.length },
              { id: 'audit', label: 'Security & Audit Log', count: state.auditEvents.length },
            ]}
          />
        </>
      )}

      {uiMode === 'error' ? (
        <ErrorState
          title="Governance state temporarily unavailable"
          description="Click retry to restore live governance controls."
          onRetry={() => setUiMode('ready')}
        />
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
                    Client Directory
                  </Button>
                </Link>
              }
            />
            <FilterBar
              searchValue={orgSearch}
              onSearchChange={setOrgSearch}
              searchPlaceholder="Search organizations, contacts, or access codes..."
            />
            <DataTable
              loading={uiMode === 'loading'}
              columns={orgColumns}
              rows={organizations}
              rowKey={(row) => row.id}
              emptyTitle="No matching client organizations"
              emptyDescription="Adjust or clear your search filter to inspect all tenant accounts."
            />
          </div>

          {!singleView && <CanonicalRbacMatrixTable loading={uiMode === 'loading'} />}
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
            emptyDescription="No WebXR, VizSplat, or Virtual Reality sessions match this status filter."
          />
        </div>
      ) : activeTab === 'flags' ? (
        <Surface padding="md" className="space-y-4">
          <SectionHeader
            title="Synchronized Platform Feature Flags"
            description="Single canonical switchboard synchronized across the Super Admin store, API, and audit trail."
          />
          <div className="divide-y divide-[#353436]">
            {(superAdmin.featureToggles || []).map((flag) => (
              <div
                key={flag.key}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-white">
                    {flag.name || flag.label || flag.key}
                  </div>
                  <p className="text-xs text-[#A1A1AA]">{flag.description}</p>
                  <div className="text-[11px] font-mono text-[#71717A]">
                    {flag.key} · {flag.category} · Updated{' '}
                    {flag.lastModifiedAt || flag.updatedAt
                      ? new Date(flag.lastModifiedAt || flag.updatedAt || '').toLocaleDateString()
                      : '—'}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={flag.enabled ? 'primary' : 'secondary'}
                  onClick={() =>
                    handleSyncedFlagToggle(flag.key, flag.name || flag.label || flag.key, flag.enabled)
                  }
                >
                  {flag.enabled ? 'Enabled' : 'Disabled'}
                </Button>
              </div>
            ))}
          </div>
        </Surface>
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
    </div>
  );
}
