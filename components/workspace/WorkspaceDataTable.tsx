'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Filter, Plus, Search } from 'lucide-react';

export interface WorkspaceKpi {
  label: string;
  value: string | number;
  delta?: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger';
}

export interface WorkspaceColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

export interface WorkspaceTableProps<T extends { id: string; status?: string }> {
  title: string;
  subtitle: string;
  kpis?: WorkspaceKpi[];
  rows: T[];
  columns: WorkspaceColumn<T>[];
  searchKeys: Array<keyof T>;
  statusFilters?: string[];
  primaryAction?: { label: string; href?: string; onClick?: () => void };
  secondaryAction?: { label: string; href: string };
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
  notice?: string;
}

const TONE_CLASS: Record<NonNullable<WorkspaceKpi['tone']>, string> = {
  neutral: 'text-neutral-500 dark:text-neutral-400',
  positive: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let cls = 'bg-neutral-500/12 text-neutral-700 dark:text-neutral-300 border-neutral-500/20';

  if (
    normalized.includes('complete') ||
    normalized.includes('paid') ||
    normalized.includes('approved') ||
    normalized.includes('published') ||
    normalized.includes('active') ||
    normalized.includes('confirmed')
  ) {
    cls = 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25';
  } else if (
    normalized.includes('review') ||
    normalized.includes('pending') ||
    normalized.includes('progress') ||
    normalized.includes('partial') ||
    normalized.includes('new')
  ) {
    cls = 'bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25';
  } else if (
    normalized.includes('overdue') ||
    normalized.includes('reject') ||
    normalized.includes('cancel') ||
    normalized.includes('error')
  ) {
    cls = 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-mono font-medium whitespace-nowrap ${cls}`}>
      {status}
    </span>
  );
}

export default function WorkspaceDataTable<T extends { id: string; status?: string }>({
  title,
  subtitle,
  kpis = [],
  rows,
  columns,
  searchKeys,
  statusFilters = [],
  primaryAction,
  secondaryAction,
  emptyTitle = 'No records yet',
  emptyDescription = 'Records created in this workspace will appear here automatically.',
  loading = false,
  notice,
}: WorkspaceTableProps<T>) {
  const [query, setQuery] = useState('');
  const [activeStatus, setActiveStatus] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (activeStatus !== 'All' && (row.status || '').toLowerCase() !== activeStatus.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return searchKeys.some((key) => String(row[key] ?? '').toLowerCase().includes(q));
    });
  }, [rows, query, activeStatus, searchKeys]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {secondaryAction && (
            <Link
              href={secondaryAction.href}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2025] text-xs font-semibold hover:border-[#0B7A8C] dark:hover:border-[#63D7E8] transition-colors whitespace-nowrap"
            >
              {secondaryAction.label}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
          {primaryAction &&
            (primaryAction.href ? (
              <Link
                href={primaryAction.href}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {primaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {primaryAction.label}
              </button>
            ))}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg border border-[#0B7A8C]/25 dark:border-[#63D7E8]/25 bg-[#0B7A8C]/8 dark:bg-[#63D7E8]/10 text-xs text-[#0B7A8C] dark:text-[#63D7E8]">
          {notice}
        </div>
      )}

      {/* Single-Elevation KPI Strip */}
      {kpis.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-4"
            >
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {kpi.label}
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="text-2xl font-display font-semibold tabular-nums font-mono">
                  {kpi.value}
                </div>
                {kpi.delta && (
                  <span className={`text-[11px] font-mono ${TONE_CLASS[kpi.tone || 'neutral']}`}>
                    {kpi.delta}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filter Toolbar + High-Density Data Table */}
      <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 overflow-hidden">
        <div className="p-3.5 border-b border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
            />
          </div>

          {statusFilters.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <Filter className="w-3.5 h-3.5 text-neutral-400 mr-1 hidden sm:block" />
              {['All', ...statusFilters].map((st) => {
                const active = activeStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setActiveStatus(st)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] font-semibold'
                        : 'bg-black/[0.04] dark:bg-white/[0.05] text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading ? (
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center gap-4 animate-pulse">
                <div className="h-3 w-36 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-24 rounded bg-black/10 dark:bg-white/10" />
                <div className="h-3 w-20 rounded bg-black/10 dark:bg-white/10 ml-auto" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <div className="text-sm font-semibold">{emptyTitle}</div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
              {emptyDescription}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-2.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06] text-xs">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3 ${col.align === 'right' ? 'text-right tabular-nums' : 'text-left'}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
