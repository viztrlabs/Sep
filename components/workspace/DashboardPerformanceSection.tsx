'use client';

import React, { useState } from 'react';
import {
  Activity,
  Clock,
  Compass,
  MousePointerClick,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  useDashboardPerformanceSnapshot,
  type DashboardRoleScope,
} from '@/hooks/use-dashboard-analytics';

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${ms} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return `${mins}m ${rem}s`;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

const ROLE_FILTERS: Array<{ key: DashboardRoleScope | 'all'; label: string }> = [
  { key: 'all', label: 'All Roles' },
  { key: 'super_admin', label: 'Super Admin' },
  { key: 'admin', label: 'Admin' },
  { key: 'user', label: 'Team' },
  { key: 'client', label: 'Client' },
];

export default function DashboardPerformanceSection() {
  const [roleFilter, setRoleFilter] = useState<DashboardRoleScope | 'all'>('all');
  const { snapshot, serverSynced, syncing, syncWithServer, resetLocal } =
    useDashboardPerformanceSnapshot(roleFilter);

  const maxActivity = Math.max(
    1,
    ...snapshot.routes.map((r) => r.visits + r.interactions)
  );

  return (
    <section
      aria-label="Dashboard Performance Analytics"
      className="space-y-6 rounded-2xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#0B7A8C] dark:text-[#63D7E8]">
            Live Telemetry · Navigation &amp; Interaction Hook
          </p>
          <h2 className="text-xl sm:text-2xl font-display font-semibold mt-0.5 text-[#14171A] dark:text-white">
            Performance
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Real-time route visits, interaction volume, dwell duration, and render transition latency captured across all dashboards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Filter performance by role"
            className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.key}
                type="button"
                role="tab"
                aria-selected={roleFilter === rf.key}
                data-track={`filter:perf-role-${rf.key}`}
                onClick={() => setRoleFilter(rf.key)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  roleFilter === rf.key
                    ? 'bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] font-semibold'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-[#14171A] dark:hover:text-white'
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-track="action:sync-perf-server"
            onClick={() => syncWithServer()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{serverSynced ? 'Synced' : 'Sync Server'}</span>
          </button>

          <button
            type="button"
            data-track="action:reset-local-perf"
            onClick={resetLocal}
            title="Clear locally stored session metrics"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono border border-black/10 dark:border-white/15 text-neutral-600 dark:text-neutral-400 hover:text-rose-500 hover:border-rose-500/40 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Route Navigations',
            value: snapshot.totalNavigations.toLocaleString(),
            sub: `${snapshot.uniqueRoutes} unique views`,
            icon: Compass,
          },
          {
            label: 'User Interactions',
            value: snapshot.totalInteractions.toLocaleString(),
            sub: 'Clicks, tabs & actions',
            icon: MousePointerClick,
          },
          {
            label: 'Avg Dwell Time',
            value: formatDuration(snapshot.avgDwellMs),
            sub: 'Active focus per view',
            icon: Clock,
          },
          {
            label: 'Avg Render Latency',
            value: snapshot.avgTransitionMs > 0 ? `${snapshot.avgTransitionMs} ms` : '—',
            sub: 'Route transition paint',
            icon: Zap,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/10 dark:border-white/10 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-neutral-500">{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#0B7A8C] dark:text-[#63D7E8]" />
              </div>
              <p className="text-2xl font-mono tabular-nums font-semibold mt-2 text-[#14171A] dark:text-white">
                {kpi.value}
              </p>
              <p className="text-[11px] font-mono text-neutral-500 mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Breakdown Grid: Route Performance Table + Top Interactions & Live Feed */}
      {snapshot.routes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 dark:border-white/15 p-8 text-center space-y-2">
          <Activity className="w-5 h-5 text-neutral-400 mx-auto" />
          <p className="text-sm font-medium text-[#14171A] dark:text-white">
            No dashboard activity recorded for this filter yet
          </p>
          <p className="text-xs text-neutral-500">
            Navigate between sidebar sections or interact with workspace controls to populate live performance telemetry.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Route & Section Performance Table */}
          <div className="lg:col-span-7 rounded-xl border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
              <h3 className="text-xs font-mono font-semibold text-[#14171A] dark:text-white">
                Route &amp; Section Performance
              </h3>
              <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                {snapshot.routes.length} tracked views
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 text-[11px] font-mono text-neutral-500">
                    <th className="py-2.5 px-4 font-medium">Route / Section</th>
                    <th className="py-2.5 px-3 font-medium text-right">Visits</th>
                    <th className="py-2.5 px-3 font-medium text-right">Clicks</th>
                    <th className="py-2.5 px-3 font-medium text-right">Avg Dwell</th>
                    <th className="py-2.5 px-4 font-medium text-right">Paint</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5 text-xs">
                  {snapshot.routes.slice(0, 10).map((row) => {
                    const sharePct = Math.round(((row.visits + row.interactions) / maxActivity) * 100);
                    return (
                      <tr key={row.route} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-2.5 px-4">
                          <div className="font-mono text-[#14171A] dark:text-white truncate max-w-[240px]">
                            {row.route}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-mono text-neutral-500">
                              {row.role.replace('_', ' ')}
                            </span>
                            <div className="w-20 h-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-[#0B7A8C] dark:bg-[#63D7E8] rounded-full"
                                style={{ width: `${sharePct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {row.visits}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {row.interactions}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                          {formatDuration(row.avgDwellMs)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                          {row.avgTransitionMs > 0 ? `${row.avgTransitionMs} ms` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Column: Top Interactions + Recent Stream */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-black/10 dark:border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-semibold text-[#14171A] dark:text-white">
                  Top Interactions
                </h3>
                <span className="text-[11px] font-mono text-neutral-500">By frequency</span>
              </div>
              {snapshot.topInteractions.length === 0 ? (
                <p className="text-xs text-neutral-500 py-2">
                  Click buttons, filters, or links across the dashboard to record interactions.
                </p>
              ) : (
                <div className="space-y-2">
                  {snapshot.topInteractions.slice(0, 6).map((item) => (
                    <div
                      key={`${item.label}-${item.route}`}
                      className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-black/5 dark:border-white/5 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate text-[#14171A] dark:text-white">
                          {item.label}
                        </div>
                        <div className="text-[11px] font-mono text-neutral-500 truncate">
                          {item.actionType} · {item.route}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-[#0B7A8C] dark:text-[#63D7E8] shrink-0">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-black/10 dark:border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-semibold text-[#14171A] dark:text-white">
                  Recent Navigation &amp; Events
                </h3>
                <span className="text-[11px] font-mono text-neutral-500">Live</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {snapshot.recentEvents.slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 text-[11px] font-mono py-1 border-b border-black/5 dark:border-white/5 last:border-b-0"
                  >
                    <span className="truncate text-neutral-700 dark:text-neutral-300">
                      {ev.kind === 'navigation' ? 'View' : 'Click'} · {ev.label}
                    </span>
                    <span className="text-neutral-500 shrink-0 tabular-nums">
                      {formatRelativeTime(ev.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
