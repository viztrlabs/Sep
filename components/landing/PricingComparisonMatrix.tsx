'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Minus, Calculator, Building2, Clock, Layers } from 'lucide-react';
import type { CMSPackage } from '@/lib/cms-store';
import { sanitizeSafeUrl } from '@/lib/cms-store';

interface PricingComparisonMatrixProps {
  packages: CMSPackage[];
}

interface ComparisonRow {
  feature: string;
  category: string;
  essential: string | boolean;
  developer: string | boolean;
  flagship: string | boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: '8K Exterior & Interior Stills',
    category: 'Deliverable Formats',
    essential: '4 × 8K UHD Stills',
    developer: '8 × 8K UHD Stills',
    flagship: '12 × 8K UHD + Lighting Variants',
  },
  {
    feature: '4K 60fps Cinema Walkthrough',
    category: 'Deliverable Formats',
    essential: false,
    developer: '60s Master Film',
    flagship: '90s Director Cut + Social Cuts',
  },
  {
    feature: 'Navigable 360° Tour with Floorplan Radar',
    category: 'Deliverable Formats',
    essential: false,
    developer: 'Included (Browser & QR)',
    flagship: 'Multi-Floor + Floorplan Radar',
  },
  {
    feature: 'Interactive Web 3D & Tabletop AR (Instant QR)',
    category: 'Deliverable Formats',
    essential: false,
    developer: 'Optional Add-On',
    flagship: 'Included (Web 3D + Tabletop AR)',
  },
  {
    feature: 'Radiance Site Capture',
    category: 'Deliverable Formats',
    essential: false,
    developer: false,
    flagship: 'Site Context Capture Included',
  },
  {
    feature: 'Turnaround Timeline',
    category: 'Schedule',
    essential: '7–10 Days',
    developer: '2–3 Weeks',
    flagship: '4–6 Weeks',
  },
  {
    feature: 'Revision Milestones & Art Director',
    category: 'Governance',
    essential: '2 Clay & Material Rounds',
    developer: '3 Rounds + Dedicated Art Director',
    flagship: 'Phase Sign-Offs + Lead Art Director',
  },
  {
    feature: 'Client Portal & Custom Domain (/experience/[slug])',
    category: 'Deployment',
    essential: 'Client Milestone Portal',
    developer: 'Portal + Branded /experience URL',
    flagship: 'Portal + Custom Domain & QR Kit',
  },
];

type ProjectTypeId = 'villa' | 'tower' | 'resort';
type DeliverableId = 'still-renders' | 'walkthrough-animation' | 'virtual-tour' | 'webxr';
type TimelineId = 'standard' | 'accelerated';

const PROJECT_TYPES: Array<{ id: ProjectTypeId; label: string; detail: string; multiplier: number }> = [
  { id: 'villa', label: 'Residential Villa', detail: 'Single estate or penthouse', multiplier: 1.0 },
  { id: 'tower', label: 'Multi-Unit Tower', detail: 'High-rise residential / mixed-use', multiplier: 1.45 },
  { id: 'resort', label: 'Hospitality Resort', detail: 'Masterplan & destination grounds', multiplier: 1.75 },
];

const DELIVERABLE_OPTIONS: Array<{
  id: DeliverableId;
  label: string;
  spec: string;
  baseMin: number;
  baseMax: number;
}> = [
  { id: 'still-renders', label: '8K Stills', spec: 'Exterior & interior hero plates', baseMin: 4200, baseMax: 6000 },
  {
    id: 'walkthrough-animation',
    label: 'Walkthrough Film',
    spec: '4K 60fps cinema sequence',
    baseMin: 5800,
    baseMax: 8400,
  },
  { id: 'virtual-tour', label: '360° Tour', spec: 'Navigable 360° Tour with Floorplan Radar', baseMin: 3400, baseMax: 5200 },
  { id: 'webxr', label: 'Interactive Web 3D', spec: 'Browser 3D & Instant QR Tabletop AR', baseMin: 6800, baseMax: 10500 },
];

function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value / 100) * 100);
}

function mapBudgetBand(midpoint: number): string {
  if (midpoint < 7500) return '$3,000 – $7,500';
  if (midpoint < 15000) return '$7,500 – $15,000';
  if (midpoint < 35000) return '$15,000 – $35,000';
  return '$35,000+ Enterprise / Masterplan';
}

export default function PricingComparisonMatrix({ packages }: PricingComparisonMatrixProps) {
  const [projectType, setProjectType] = useState<ProjectTypeId>('tower');
  const [selectedDeliverables, setSelectedDeliverables] = useState<DeliverableId[]>([
    'still-renders',
    'walkthrough-animation',
    'webxr',
  ]);
  const [timeline, setTimeline] = useState<TimelineId>('standard');

  const toggleDeliverable = (id: DeliverableId) => {
    setSelectedDeliverables((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const estimate = useMemo(() => {
    const typeCfg = PROJECT_TYPES.find((t) => t.id === projectType) || PROJECT_TYPES[0];
    const timelineMult = timeline === 'accelerated' ? 1.25 : 1.0;

    let sumMin = 0;
    let sumMax = 0;
    selectedDeliverables.forEach((id) => {
      const opt = DELIVERABLE_OPTIONS.find((d) => d.id === id);
      if (opt) {
        sumMin += opt.baseMin;
        sumMax += opt.baseMax;
      }
    });

    // Multi-deliverable studio bundle efficiency when 3+ formats combined
    const bundleDiscount = selectedDeliverables.length >= 3 ? 0.92 : 1.0;
    const minTotal = sumMin * typeCfg.multiplier * timelineMult * bundleDiscount;
    const maxTotal = sumMax * typeCfg.multiplier * timelineMult * bundleDiscount;
    const midpoint = (minTotal + maxTotal) / 2;

    const recommendedTier =
      midpoint < 8500
        ? 'Essential Still Suite'
        : midpoint < 21000
        ? 'Developer Launch Bundle'
        : 'Full Spatial XR Flagship';

    const params = new URLSearchParams({
      services: selectedDeliverables.join(','),
      budget: mapBudgetBand(midpoint),
      timeline: timeline === 'accelerated' ? 'Urgent (Under 2 Weeks)' : 'Standard (2–4 Weeks)',
      projectType: typeCfg.label,
      estimate: `${formatUsd(minTotal)} – ${formatUsd(maxTotal)}`,
    });

    return {
      minLabel: formatUsd(minTotal),
      maxLabel: formatUsd(maxTotal),
      recommendedTier,
      typeLabel: typeCfg.label,
      scheduleLabel: timeline === 'accelerated' ? '10 Business Days (Priority)' : '3–4 Weeks (Standard)',
      quoteHref: `/request-quote?${params.toString()}`,
    };
  }, [projectType, selectedDeliverables, timeline]);

  const renderMatrixCell = (val: string | boolean, highlight = false) => {
    if (val === false) {
      return (
        <span className="inline-flex items-center justify-center text-[var(--vz-text-tertiary)]" aria-label="Not included">
          <Minus className="w-4 h-4" />
        </span>
      );
    }
    if (val === true) {
      return <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] mx-auto" />;
    }
    return (
      <span
        className={`text-xs sm:text-sm ${
          highlight ? 'font-semibold text-[var(--vz-text-primary)]' : 'text-[var(--vz-text-secondary)]'
        }`}
      >
        {val}
      </span>
    );
  };

  return (
    <div className="space-y-12">
      {/* 3 Tier Package Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {packages.map((pkg) => {
          const isAnchorTier =
            pkg.featured || pkg.slug.includes('developer-launch') || pkg.name.toLowerCase().includes('developer launch');
          const safeHref = sanitizeSafeUrl(
            pkg.ctaUrl,
            `/request-quote?package=${encodeURIComponent(pkg.slug)}`
          );

          return (
            <div
              key={pkg.id}
              className={`relative rounded-2xl border flex flex-col justify-between transition-colors overflow-hidden ${
                isAnchorTier
                  ? 'bg-[var(--vz-bg-surface)] border-[var(--vz-accent)] shadow-[0_18px_42px_-20px_rgba(99,215,232,0.35)]'
                  : 'bg-[var(--vz-bg-surface)] border-[var(--vz-border)]'
              }`}
            >
              {isAnchorTier && (
                <div className="px-7 py-2.5 bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] flex items-center justify-between text-xs font-display font-bold">
                  <span>Most Popular for Pre-Sales</span>
                  <span className="font-mono text-[11px] opacity-90">Recommended Anchor</span>
                </div>
              )}

              <div className="p-7 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-[var(--vz-accent)] font-semibold">
                      {pkg.division === 'combined' ? 'Studio + XR World' : pkg.division === 'xr-world' ? 'XR World' : 'VizTR Studio'}
                    </span>
                    <span className="text-[var(--vz-text-tertiary)] tabular-nums">{pkg.turnaround}</span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                      {pkg.name}
                    </h3>
                    <p className="text-xs text-[var(--vz-text-secondary)] mt-1">{pkg.audience}</p>
                    <div className="font-mono text-3xl font-bold text-[var(--vz-text-primary)] mt-3 tabular-nums">
                      {pkg.price}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                      {pkg.billingCadence}
                    </div>
                  </div>

                  <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{pkg.summary}</p>

                  <ul className="space-y-2.5 pt-3 border-t border-[var(--vz-border)]">
                    {pkg.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[var(--vz-text-secondary)]">
                        <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={safeHref}
                  prefetch={false}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-display font-semibold transition-colors whitespace-nowrap ${
                    isAnchorTier
                      ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:opacity-90'
                      : 'border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                  }`}
                >
                  <span>{pkg.ctaLabel || 'Commission Package'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Structured Side-by-Side Feature Comparison Matrix */}
      <div className="rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] overflow-hidden">
        <div className="px-6 py-5 border-b border-[var(--vz-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
              Side-by-Side Deliverable &amp; Governance Comparison
            </h3>
            <p className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
              Compare resolution specs, spatial deployment formats, turnaround milestones, and dedicated client portals.
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
            Fixed-milestone commercial contracts · USD
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]/60">
                <th className="sticky left-0 z-20 bg-[var(--vz-bg-canvas)] py-4 px-6 text-xs font-semibold text-[var(--vz-text-secondary)] w-[31%] border-r border-[var(--vz-border)]">
                  Specification &amp; Deliverable
                </th>
                <th className="py-4 px-5 text-xs font-semibold text-[var(--vz-text-primary)] w-[23%]">
                  <div>Essential Still Suite</div>
                  <div className="font-mono text-sm font-bold text-[var(--vz-text-secondary)] tabular-nums mt-0.5">
                    $4,800
                  </div>
                </th>
                <th className="py-4 px-5 text-xs font-semibold text-[var(--vz-text-primary)] w-[23%] bg-[var(--vz-accent-subtle)] border-x border-[var(--vz-accent)]/35">
                  <div className="flex items-center justify-between gap-2">
                    <span>Developer Launch Bundle</span>
                    <span className="font-mono text-[10px] text-[var(--vz-accent)] font-semibold">Most Popular</span>
                  </div>
                  <div className="font-mono text-sm font-bold text-[var(--vz-accent)] tabular-nums mt-0.5">
                    $14,500
                  </div>
                </th>
                <th className="py-4 px-5 text-xs font-semibold text-[var(--vz-text-primary)] w-[23%]">
                  <div>Full Spatial XR Flagship</div>
                  <div className="font-mono text-sm font-bold text-[var(--vz-text-secondary)] tabular-nums mt-0.5">
                    $26,000
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--vz-border)]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-[var(--vz-bg-canvas)]/40 transition-colors">
                  <td className="sticky left-0 z-10 bg-[var(--vz-bg-surface)] py-3.5 px-6 border-r border-[var(--vz-border)]">
                    <div className="text-sm font-medium text-[var(--vz-text-primary)]">{row.feature}</div>
                    <div className="text-[11px] text-[var(--vz-text-tertiary)]">{row.category}</div>
                  </td>
                  <td className="py-3.5 px-5 tabular-nums">{renderMatrixCell(row.essential)}</td>
                  <td className="py-3.5 px-5 tabular-nums bg-[var(--vz-accent-subtle)]/55 border-x border-[var(--vz-accent)]/25">
                    {renderMatrixCell(row.developer, true)}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums">{renderMatrixCell(row.flagship)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive 3-Step Project Scope & Price Estimator */}
      <div
        id="custom-scope"
        className="scroll-mt-24 rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 sm:p-8 lg:p-10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: 3-Step Configurator */}
          <div className="lg:col-span-8 space-y-7">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)] font-semibold">
                <Calculator className="w-3.5 h-3.5" />
                <span>Build Custom Scope · Instant Estimate</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)]">
                Interactive Project Scope &amp; Investment Estimator
              </h3>
              <p className="text-sm text-[var(--vz-text-secondary)]">
                Configure your typology, deliverables, and schedule to calculate a realistic production range and
                auto-fill your quote brief.
              </p>
            </div>

            {/* Step 1: Project Type */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vz-text-primary)]">
                <Building2 className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Project Type</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PROJECT_TYPES.map((type) => {
                  const active = projectType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setProjectType(type.id)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-border-strong)]'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">{type.label}</div>
                      <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">{type.detail}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Deliverables Needed */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--vz-text-primary)]">
                <span className="flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                  <span>Deliverables Needed</span>
                </span>
                <span className="font-mono text-[11px] font-normal text-[var(--vz-text-tertiary)]">
                  Select one or more formats
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DELIVERABLE_OPTIONS.map((opt) => {
                  const active = selectedDeliverables.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleDeliverable(opt.id)}
                      aria-pressed={active}
                      className={`p-4 rounded-xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] hover:border-[var(--vz-border-strong)]'
                      }`}
                    >
                      <div>
                        <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">{opt.label}</div>
                        <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">{opt.spec}</div>
                      </div>
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 transition-colors ${
                          active ? 'text-[var(--vz-accent)]' : 'text-[var(--vz-border-strong)]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Target Timeline */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vz-text-primary)]">
                <Clock className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Target Timeline</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'standard' as const,
                    label: 'Standard (3–4 Weeks)',
                    note: 'Full clay, lighting & stakeholder review cadence',
                  },
                  {
                    id: 'accelerated' as const,
                    label: 'Accelerated (10 Days)',
                    note: 'Dedicated sprint team (+25% priority allocation)',
                  },
                ].map((item) => {
                  const active = timeline === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTimeline(item.id)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] hover:border-[var(--vz-border-strong)]'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">{item.label}</div>
                      <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">{item.note}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Dynamic Investment Summary Card */}
          <div className="lg:col-span-4 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">Estimated Investment Range</div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)] tabular-nums">
                {estimate.minLabel} – {estimate.maxLabel}
              </div>
              <div className="text-xs text-[var(--vz-accent)] font-medium">
                Closest match: {estimate.recommendedTier}
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[var(--vz-border)] text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--vz-text-tertiary)]">Typology</span>
                <span className="font-medium text-[var(--vz-text-primary)]">{estimate.typeLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--vz-text-tertiary)]">Selected Scope</span>
                <span className="font-medium text-[var(--vz-text-primary)] text-right">
                  {selectedDeliverables
                    .map((id) => DELIVERABLE_OPTIONS.find((d) => d.id === id)?.label)
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--vz-text-tertiary)]">Schedule</span>
                <span className="font-medium text-[var(--vz-text-primary)]">{estimate.scheduleLabel}</span>
              </div>
              {selectedDeliverables.length >= 3 && (
                <div className="flex items-center justify-between gap-2 text-[var(--vz-accent)]">
                  <span>Multi-format bundle</span>
                  <span className="font-mono font-semibold tabular-nums">8% efficiency applied</span>
                </div>
              )}
            </div>

            <Link
              href={estimate.quoteHref}
              prefetch={false}
              onClick={(e) => {
                const target = document.getElementById('quote-brief');
                if (target) {
                  e.preventDefault();
                  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  window.dispatchEvent(
                    new CustomEvent('viztr:autofill-quote', {
                      detail: { href: estimate.quoteHref },
                    })
                  );
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-display font-bold text-sm hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <span>Auto-Fill Quote Request</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <p className="text-[11px] text-[var(--vz-text-tertiary)] leading-relaxed">
              Pre-fills your selected services, timeline, and investment band in the VizTR proposal form for a
              24-hour itemized quote.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
