'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, DollarSign, Layers } from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import type { Project } from '@/lib/frontend/types';
import { Surface, StatusLabel } from '@/components/ui';

interface CommissionChartDatum {
  id: string;
  shortName: string;
  code: string;
  title: string;
  client: string;
  status: string;
  budgetUsd: number;
  spentHours: number;
  allocatedHours: number;
  progressPercent: number;
  utilizationPercent: number;
  effectiveHourlyValue: number;
}

interface CommissionBudgetHoursChartProps {
  projects?: Project[];
  onSelectProject?: (projectId: string) => void;
  onNavigateView?: (view: string, tab?: string) => void;
  onOpenHoursDrawer?: () => void;
  className?: string;
}

type FilterScope = 'active' | 'production' | 'all';

function formatStatusLabel(status: string): string {
  return status
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function shortenTitle(title: string): string {
  const clean = title.replace(/^The\s+/i, '').trim();
  if (clean.length <= 16) return clean;
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    const twoWords = `${words[0]} ${words[1]}`;
    return twoWords.length <= 18 ? twoWords : `${twoWords.slice(0, 15)}…`;
  }
  return `${clean.slice(0, 15)}…`;
}

interface TooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: CommissionChartDatum;
}

function CustomCommissionTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const datum = payload[0].payload;

  return (
    <div className="min-w-[236px] rounded-lg border border-[#353436] bg-[#131314]/95 p-3.5 shadow-2xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-2 border-b border-[#353436] pb-2 mb-2.5">
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#63D7E8]">
            {datum.code}
          </div>
          <div className="text-xs font-semibold text-white truncate max-w-[180px]">
            {datum.title}
          </div>
          <div className="text-[11px] text-[#A1A1AA] truncate max-w-[180px]">
            {datum.client}
          </div>
        </div>
        <StatusLabel
          tone={
            datum.status === 'published'
              ? 'success'
              : datum.status === 'client_review'
              ? 'warning'
              : 'info'
          }
          label={formatStatusLabel(datum.status)}
        />
      </div>

      <div className="space-y-1.5 text-xs font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#63D7E8]" />
            Budget
          </span>
          <span className="font-semibold text-white">
            ${datum.budgetUsd.toLocaleString('en-US')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#64748B]" />
            Spent Hours
          </span>
          <span className="font-semibold text-white">
            {datum.spentHours.toLocaleString('en-US')}h{' '}
            <span className="text-[#71717A] font-normal">
              / {datum.allocatedHours}h
            </span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#353436] text-[11px]">
          <span className="text-[#71717A]">Hours Burn</span>
          <span className="text-[#e5e2e3]">{datum.utilizationPercent}% allocated</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-[11px]">
          <span className="text-[#71717A]">Effective Rate</span>
          <span className="text-[#63D7E8]">
            {datum.effectiveHourlyValue > 0
              ? `$${datum.effectiveHourlyValue.toLocaleString('en-US')}/hr`
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function CommissionBudgetHoursChart({
  projects: projectsProp,
  onSelectProject,
  onNavigateView,
  onOpenHoursDrawer,
  className = '',
}: CommissionBudgetHoursChartProps) {
  const { state } = useFrontendData();
  const [mounted, setMounted] = useState(false);
  const [scope, setScope] = useState<FilterScope>('active');

  useEffect(() => {
    setMounted(true);
  }, []);

  const sourceProjects = projectsProp ?? state.projects;

  const filteredProjects = useMemo(() => {
    if (scope === 'all') {
      return sourceProjects;
    }
    if (scope === 'production') {
      const inProduction = sourceProjects.filter(
        (p) => p.status === 'in_production' || p.status === 'client_review'
      );
      if (inProduction.length > 0) return inProduction;
      return sourceProjects.filter((p) => p.status === 'discovery');
    }
    const active = sourceProjects.filter((p) => p.status !== 'archived');
    return active.length > 0 ? active : sourceProjects;
  }, [sourceProjects, scope]);

  const chartData = useMemo<CommissionChartDatum[]>(() => {
    return filteredProjects.map((project) => {
      const budgetUsd = Number.isFinite(project.budgetUsd) ? project.budgetUsd : 0;
      const spentHours = Number.isFinite(project.spentHours) ? project.spentHours : 0;
      const allocatedHours = Number.isFinite(project.allocatedHours)
        ? project.allocatedHours
        : 0;
      return {
        id: project.id,
        shortName: shortenTitle(project.title),
        code: project.code,
        title: project.title,
        client: project.clientOrganization,
        status: project.status,
        budgetUsd,
        spentHours,
        allocatedHours,
        progressPercent: project.progressPercent ?? 0,
        utilizationPercent:
          allocatedHours > 0 ? Math.round((spentHours / allocatedHours) * 100) : 0,
        effectiveHourlyValue:
          spentHours > 0 ? Math.round(budgetUsd / spentHours) : 0,
      };
    });
  }, [filteredProjects]);

  const totals = useMemo(() => {
    const totalBudget = chartData.reduce((acc, item) => acc + item.budgetUsd, 0);
    const totalSpentHours = chartData.reduce((acc, item) => acc + item.spentHours, 0);
    const totalAllocatedHours = chartData.reduce(
      (acc, item) => acc + item.allocatedHours,
      0
    );
    const avgRate =
      totalSpentHours > 0 ? Math.round(totalBudget / totalSpentHours) : 0;
    const utilization =
      totalAllocatedHours > 0
        ? Math.round((totalSpentHours / totalAllocatedHours) * 100)
        : 0;

    return {
      totalBudget,
      totalSpentHours: Number(totalSpentHours.toFixed(1)),
      totalAllocatedHours,
      avgRate,
      utilization,
      count: chartData.length,
    };
  }, [chartData]);

  const scopeLabel =
    scope === 'active'
      ? 'All Active'
      : scope === 'production'
      ? 'In Production'
      : 'All Including Archived';

  return (
    <Surface
      padding="md"
      className={`space-y-4 !rounded-lg !bg-[#201f20] !border-[#353436] ${className}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#63D7E8]">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Commission Economics · Budget vs. Hours</span>
          </div>
          <h3 className="text-base sm:text-lg font-display font-semibold text-white">
            Project Budget Distribution vs. Actual Spent Hours
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Dual-axis comparison of contracted USD budget and logged studio production hours ·{' '}
            <span className="font-mono text-[#dbfcff]">{scopeLabel}</span>.
          </p>
        </div>

        <div
          role="group"
          aria-label="Commission Economics scope filter"
          className="flex flex-wrap items-center gap-1 self-start lg:self-auto rounded-md border border-[#353436] bg-[#131314] p-1"
        >
          {(
            [
              { key: 'active', label: 'All Active' },
              { key: 'production', label: 'In Production' },
              { key: 'all', label: 'Include Archived' },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={scope === option.key}
              onClick={() => setScope(option.key)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                scope === option.key
                  ? 'bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#dbfcff] font-semibold'
                  : 'border border-transparent text-[#A1A1AA] hover:text-white hover:bg-[#201f20]'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUMMARY TELEMETRY STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigateView?.('analytics', 'revenue')}
          className="rounded-lg border border-[#353436] bg-[#131314] hover:border-[#63D7E8]/60 hover:bg-[#1a1a1c] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
        >
          <div>
            <div className="text-[11px] font-mono text-[#71717A] group-hover:text-[#63D7E8] transition-colors">
              Active Budget Pool
            </div>
            <div className="text-lg font-mono font-semibold tabular-nums text-white" suppressHydrationWarning>
              ${totals.totalBudget.toLocaleString('en-US')}
            </div>
          </div>
          <DollarSign className="w-4 h-4 text-[#63D7E8] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => (onOpenHoursDrawer ? onOpenHoursDrawer() : onNavigateView?.('commissions'))}
          className="rounded-lg border border-[#353436] bg-[#131314] hover:border-[#64748B] hover:bg-[#1a1a1c] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
        >
          <div>
            <div className="text-[11px] font-mono text-[#71717A] group-hover:text-[#94A3B8] transition-colors">
              Actual Spent Hours
            </div>
            <div className="text-lg font-mono font-semibold tabular-nums text-white">
              {totals.totalSpentHours.toLocaleString('en-US')}h{' '}
              <span className="text-xs font-normal text-[#71717A]">
                ({totals.utilization}% of {totals.totalAllocatedHours}h)
              </span>
            </div>
          </div>
          <Clock className="w-4 h-4 text-[#64748B] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateView?.('commissions')}
          className="rounded-lg border border-[#353436] bg-[#131314] hover:border-[#63D7E8]/60 hover:bg-[#1a1a1c] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
        >
          <div>
            <div className="text-[11px] font-mono text-[#71717A] group-hover:text-[#dbfcff] transition-colors">
              Blended Yield / Scope
            </div>
            <div className="text-lg font-mono font-semibold tabular-nums text-white">
              {totals.avgRate > 0 ? `$${totals.avgRate.toLocaleString('en-US')}/hr` : '—'}{' '}
              <span className="text-xs font-normal text-[#71717A]">
                · {totals.count} {totals.count === 1 ? 'commission' : 'commissions'}
              </span>
            </div>
          </div>
          <Layers className="w-4 h-4 text-[#63D7E8] shrink-0" />
        </button>
      </div>

      {/* RECHARTS BAR CHART */}
      <div className="w-full h-[320px] min-w-0 rounded-lg border border-[#353436] bg-[#131314] p-3">
        {!mounted ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#71717A]">
            Initializing commission telemetry chart…
          </div>
        ) : chartData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#71717A]">
            No commissions match the selected filter scope.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={294} minWidth={0}>
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
              barGap={6}
              barCategoryGap="22%"
              onClick={(stateInfo) => {
                if (!onSelectProject || !stateInfo) return;
                const payload = (
                  stateInfo as {
                    activePayload?: Array<{ payload?: CommissionChartDatum }>;
                  }
                ).activePayload;
                const clickedId = payload?.[0]?.payload?.id;
                if (clickedId) {
                  onSelectProject(clickedId);
                }
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(161, 161, 170, 0.14)"
                vertical={false}
              />
              <XAxis
                dataKey="shortName"
                tick={{ fill: '#A1A1AA', fontSize: 11, fontFamily: 'var(--font-jetbrains-mono)' }}
                axisLine={{ stroke: 'rgba(161, 161, 170, 0.2)' }}
                tickLine={false}
                interval={0}
              />
              <YAxis
                yAxisId="budget"
                orientation="left"
                tickFormatter={(value: number) =>
                  value >= 1000 ? `$${Math.round(value / 1000)}k` : `$${value}`
                }
                tick={{ fill: '#63D7E8', fontSize: 11, fontFamily: 'var(--font-jetbrains-mono)' }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <YAxis
                yAxisId="hours"
                orientation="right"
                tickFormatter={(value: number) => `${value}h`}
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'var(--font-jetbrains-mono)' }}
                axisLine={false}
                tickLine={false}
                width={46}
              />
              <Tooltip
                content={<CustomCommissionTooltip />}
                cursor={{ fill: 'rgba(99, 215, 232, 0.06)' }}
              />
              <Legend
                wrapperStyle={{
                  paddingTop: '8px',
                  fontSize: '11px',
                  fontFamily: 'var(--font-jetbrains-mono)',
                  color: '#A1A1AA',
                }}
              />
              <Bar
                yAxisId="budget"
                dataKey="budgetUsd"
                name="Project Budget (USD)"
                fill="#63D7E8"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                className={onSelectProject ? 'cursor-pointer' : undefined}
              />
              <Bar
                yAxisId="hours"
                dataKey="spentHours"
                name="Actual Spent Hours"
                fill="#64748B"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                className={onSelectProject ? 'cursor-pointer' : undefined}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Surface>
  );
}
