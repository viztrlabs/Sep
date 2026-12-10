'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Copy,
  Download,
  Headset,
  Power,
  Users,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import type { VRSessionItem } from '@/lib/frontend/types';
import {
  Button,
  DataTable,
  FilterBar,
  PageHeader,
  SegmentedControl,
  StatusLabel,
  Surface,
  type DataTableColumn,
} from '@/components/ui';

function getElapsedSeconds(session: VRSessionItem, nowMs: number | null): number {
  const startMs = Date.parse(session.startedAt);
  if (!Number.isFinite(startMs)) return 0;
  if (session.status === 'active') {
    if (nowMs === null) return 0;
    return Math.max(0, Math.floor((nowMs - startMs) / 1000));
  }
  const endMs = session.endedAt ? Date.parse(session.endedAt) : (nowMs ?? startMs);
  if (!Number.isFinite(endMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function formatTimestamp(iso: string, mounted: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  if (!mounted) {
    return `${d.toISOString().slice(11, 19)} UTC`;
  }
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function VRSessionMonitor() {
  const { showToast } = useAppStore();
  const { state, endVRSession } = useFrontendData();

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'ended'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const sessions = state.vrSessions;
  const hasActive = useMemo(() => sessions.some((s) => s.status === 'active'), [sessions]);

  useEffect(() => {
    setNowMs(Date.now());
    if (!hasActive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasActive]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => s.status === 'active'),
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      const statusOk = statusFilter === 'all' || s.status === statusFilter;
      const searchOk =
        !q ||
        s.userName.toLowerCase().includes(q) ||
        s.projectTitle.toLowerCase().includes(q) ||
        s.experienceTitle.toLowerCase().includes(q) ||
        s.deviceType.toLowerCase().includes(q) ||
        s.runtime.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [sessions, statusFilter, searchQuery]);

  const metrics = useMemo(() => {
    const uniqueUsers = new Set(activeSessions.map((s) => s.userName)).size;
    const avgSec =
      activeSessions.length > 0
        ? Math.round(
            activeSessions.reduce((sum, s) => sum + getElapsedSeconds(s, nowMs), 0) /
              activeSessions.length
          )
        : 0;
    const avgFps =
      activeSessions.length > 0
        ? Math.round(
            activeSessions.reduce((sum, s) => sum + s.fpsEstimate, 0) / activeSessions.length
          )
        : 0;
    return {
      activeCount: activeSessions.length,
      totalCount: sessions.length,
      uniqueUsers,
      avgDuration: formatDuration(avgSec),
      avgFps,
    };
  }, [activeSessions, sessions.length, nowMs]);

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      showToast('Session ID copied to clipboard.', 'info');
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      showToast('Clipboard access unavailable.', 'error');
    }
  };

  const handleEnd = (session: VRSessionItem) => {
    endVRSession(session.id);
    showToast(`Ended XR session for ${session.userName}.`, 'success');
  };

  const handleExportCsv = () => {
    if (activeSessions.length === 0) {
      showToast('No active XR sessions to export.', 'info');
      return;
    }
    const headers = [
      'Session ID',
      'Participant',
      'Project',
      'Experience',
      'Runtime',
      'Device',
      'Status',
      'Duration',
      'Started At (UTC)',
    ];
    const rows = activeSessions.map((s) =>
      [
        s.id,
        s.userName,
        s.projectTitle,
        s.experienceTitle,
        s.runtime,
        s.deviceType,
        s.status,
        formatDuration(getElapsedSeconds(s, nowMs)),
        s.startedAt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `viztr-active-xr-sessions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${activeSessions.length} active XR session(s).`, 'success');
  };

  const columns: Array<DataTableColumn<VRSessionItem>> = [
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
      key: 'participant',
      header: 'Participant',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-medium text-[var(--vz-text-primary)]">{row.userName}</div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>{row.id}</span>
            <button
              type="button"
              onClick={() => handleCopyId(row.id)}
              aria-label="Copy session ID"
              className="hover:text-[var(--vz-text-primary)] cursor-pointer"
            >
              {copiedId === row.id ? (
                <Check className="w-3 h-3 text-[var(--vz-success)]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>
      ),
    },
    {
      key: 'experience',
      header: 'Project & Experience',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-[var(--vz-text-primary)] font-medium">{row.experienceTitle}</div>
          <div className="text-xs text-[var(--vz-text-secondary)]">
            {row.projectTitle} · {row.runtime}
          </div>
        </div>
      ),
    },
    {
      key: 'device',
      header: 'Device & Frame Rate',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs text-[var(--vz-text-primary)]">{row.deviceType}</div>
          <div className="text-xs font-mono tabular-nums text-[var(--vz-text-tertiary)]">
            {row.fpsEstimate} fps · {row.latencyMs} ms
          </div>
        </div>
      ),
    },
    {
      key: 'duration',
      header: 'Elapsed',
      mono: true,
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--vz-accent)]">
            {formatDuration(getElapsedSeconds(row, nowMs))}
          </div>
          <div className="text-[11px] text-[var(--vz-text-tertiary)]">
            Started {formatTimestamp(row.startedAt, nowMs !== null)}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Governance',
      align: 'right',
      render: (row) =>
        row.status === 'active' ? (
          <Button variant="danger" size="sm" onClick={() => handleEnd(row)}>
            <Power className="w-3.5 h-3.5" />
            End Session
          </Button>
        ) : (
          <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">Closed</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin Governance · XR World"
        title="XR & VR Session Monitor"
        description="Monitor active WebXR, VizSplat, Virtual Tour, and standalone VR client review sessions."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={activeSessions.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            Export Active CSV ({activeSessions.length})
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Active XR Sessions</span>
            <Activity className="w-4 h-4 text-[var(--vz-success)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
            {metrics.activeCount}
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Connected Participants</span>
            <Users className="w-4 h-4 text-[var(--vz-accent)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
            {metrics.uniqueUsers}
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Avg Active Duration</span>
            <Clock className="w-4 h-4 text-[var(--vz-accent)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
            {metrics.avgDuration}
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Avg Client Frame Rate</span>
            <Headset className="w-4 h-4 text-[var(--vz-text-secondary)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
            {metrics.avgFps ? `${metrics.avgFps} fps` : '—'}
          </div>
        </Surface>
      </div>

      <FilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Filter by participant, project, runtime, or device..."
      >
        <SegmentedControl
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: `All (${sessions.length})` },
            { value: 'active', label: `Active (${activeSessions.length})` },
            { value: 'ended', label: `Ended (${sessions.length - activeSessions.length})` },
          ]}
        />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={filteredSessions}
        rowKey={(row) => row.id}
        emptyTitle="No XR sessions match your filter"
        emptyDescription="Clear the search filter or launch an XR World experience preview to see active sessions."
      />
    </div>
  );
}
