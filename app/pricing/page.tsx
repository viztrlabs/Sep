'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { Check, ArrowRight, Calculator, ShieldCheck, Calendar } from 'lucide-react';
import { STUDIO_SERVICES, XR_WORLD_SERVICES, ALL_SERVICES } from '@/data/viztr-catalog';
import { useCMSStore } from '@/lib/cms-store';
import PricingComparisonMatrix from '@/components/landing/PricingComparisonMatrix';

type PricingDivision = 'all' | 'studio' | 'xr-world' | 'combined';
type ScaleKey = 'boutique' | 'tower' | 'masterplan';

interface PricingTier {
  slug: string;
  name: string;
  division: Exclude<PricingDivision, 'all'>;
  divisionLabel: string;
  priceLabel: string;
  unit: string;
  turnaround: string;
  summary: string;
  recommended?: boolean;
  includedServices: string[];
  deliverables: string[];
}

const PRICING_TIERS: PricingTier[] = [
  {
    slug: 'studio-essentials',
    name: 'Studio Essentials',
    division: 'studio',
    divisionLabel: 'VizTR Studio',
    priceLabel: '$3,500',
    unit: 'starting commission',
    turnaround: '7–10 business days',
    summary: 'Focused 8K exterior and interior still renders for design approvals, competitions, and boutique launches.',
    includedServices: ['still-renders'],
    deliverables: [
      'Up to 3 master 8K exterior or interior stills',
      'Daylight and twilight lighting studies',
      '2 structured whitecard & material revision rounds',
      'Dedicated Client Portal milestone tracking',
    ],
  },
  {
    slug: 'marketing-master-suite',
    name: 'Marketing Master Suite',
    division: 'studio',
    divisionLabel: 'VizTR Studio',
    priceLabel: '$9,500',
    unit: 'starting commission',
    turnaround: '2–3 weeks',
    summary: 'Full pre-sales media kit pairing hero 8K architectural stills with a 60-second 4K walkthrough film.',
    recommended: true,
    includedServices: ['still-renders', 'walkthrough-animation'],
    deliverables: [
      '8 master 8K stills across exterior & interior zones',
      '60-second 4K 60fps Architectural Walkthrough & Animation',
      'Bespoke FF&E styling and material close-up frames',
      'Print, press, billboard, and vertical social exports',
    ],
  },
  {
    slug: 'xr-browser-launch',
    name: 'XR Browser Launch',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    priceLabel: '$6,800',
    unit: 'starting commission',
    turnaround: '10–14 business days',
    summary: 'Zero-install PlayCanvas WebXR or 16K Marzipano Virtual Tour published to a branded URL and QR code.',
    includedServices: ['webxr', 'virtual-tour'],
    deliverables: [
      'Interactive browser-native WebXR or 16K Virtual Tour',
      'Instant mobile & desktop sharing via branded URL + QR',
      'Hotspots, camera presets, and floorplan mini-map',
      'Versioned snapshot publishing from VizTR Platform',
    ],
  },
  {
    slug: 'vizsplat-webar-pack',
    name: 'Spatial Capture & WebAR',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    priceLabel: '$5,400',
    unit: 'starting commission',
    turnaround: '7–10 business days',
    summary: 'Photorealistic VizSplat Gaussian Splatting capture or table-scale WebAR placement for sales galleries.',
    includedServices: ['webar', 'vizsplat'],
    deliverables: [
      'SuperSplat / VizSplat browser scene or iOS/Android WebAR',
      'USDZ & glTF 2.0 calibrated scale optimization',
      'Mobile QR placement card for print brochures',
      'Analytics-ready experience link with access control',
    ],
  },
  {
    slug: 'full-launch-suite',
    name: 'Studio + XR World Suite',
    division: 'combined',
    divisionLabel: 'Studio + XR World',
    priceLabel: '$18,500',
    unit: 'turnkey campaign',
    turnaround: '3–4 weeks',
    summary: 'Flagship multi-division launch combining CGI stills, cinema walkthrough, WebXR, and Virtual Tour from one shared 3D master.',
    recommended: true,
    includedServices: ['still-renders', 'walkthrough-animation', 'webxr', 'virtual-tour'],
    deliverables: [
      '10 master 8K stills + 90-second 4K architectural film',
      'Interactive PlayCanvas WebXR + 16K 360° Virtual Tour',
      'Shared single-source BIM/CAD geometry optimization',
      'Dedicated Visual Director + XR Lead with SLA',
    ],
  },
  {
    slug: 'masterplan-enterprise',
    name: 'Masterplan Enterprise',
    division: 'combined',
    divisionLabel: 'Enterprise SOW',
    priceLabel: 'Custom',
    unit: 'phased statement of work',
    turnaround: '4–8 weeks',
    summary: 'Multi-tower districts, hospitality resorts, and headset-ready Virtual Reality experiences with custom integrations.',
    includedServices: ['still-renders', 'walkthrough-animation', 'webxr', 'webar', 'virtual-reality', 'virtual-tour', 'vizsplat'],
    deliverables: [
      'All 7 Studio & XR World formats orchestrated in parallel',
      'Standalone headset Virtual Reality + sales center kiosk build',
      'Multi-stakeholder client workspaces & custom RBAC',
      'Dedicated post-launch snapshot updates & asset archive',
    ],
  },
];

const SERVICE_BASE_ESTIMATE: Record<string, { min: number; max: number; days: number }> = {
  'still-renders': { min: 2800, max: 5200, days: 6 },
  'walkthrough-animation': { min: 5500, max: 11000, days: 12 },
  webxr: { min: 4800, max: 9200, days: 10 },
  webar: { min: 2600, max: 4800, days: 6 },
  'virtual-reality': { min: 6500, max: 13500, days: 14 },
  'virtual-tour': { min: 3200, max: 6000, days: 7 },
  vizsplat: { min: 3400, max: 6800, days: 7 },
};

const SCALE_MULTIPLIERS: Record<ScaleKey, { label: string; detail: string; factor: number }> = {
  boutique: { label: 'Villa / Interior', detail: 'Single residence or focused gallery', factor: 1 },
  tower: { label: 'Tower / Hospitality', detail: 'Multi-unit residential or hotel', factor: 1.55 },
  masterplan: { label: 'Masterplan District', detail: 'Multi-building urban precinct', factor: 2.3 },
};

function formatUsd(n: number): string {
  return `$${Math.round(n / 100) * 100}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function PricingPage() {
  const [activeDivision, setActiveDivision] = useState<PricingDivision>('all');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([
    'still-renders',
    'webxr',
  ]);
  const [scale, setScale] = useState<ScaleKey>('tower');
  const cmsPackages = useCMSStore((s) => s.packages);

  const visibleTiers = useMemo(() => {
    if (activeDivision === 'all') return PRICING_TIERS;
    return PRICING_TIERS.filter((t) => t.division === activeDivision);
  }, [activeDivision]);

  const estimate = useMemo(() => {
    const mult = SCALE_MULTIPLIERS[scale].factor;
    const rawMin = selectedServiceIds.reduce(
      (sum, id) => sum + (SERVICE_BASE_ESTIMATE[id]?.min || 3000),
      0
    );
    const rawMax = selectedServiceIds.reduce(
      (sum, id) => sum + (SERVICE_BASE_ESTIMATE[id]?.max || 6000),
      0
    );
    const bundleDiscount = selectedServiceIds.length >= 3 ? 0.88 : selectedServiceIds.length === 2 ? 0.94 : 1;
    const minUsd = rawMin * mult * bundleDiscount;
    const maxUsd = rawMax * mult * bundleDiscount;
    const maxDays = selectedServiceIds.reduce(
      (acc, id) => Math.max(acc, SERVICE_BASE_ESTIMATE[id]?.days || 7),
      0
    );
    const totalWeeks = Math.max(1, Math.ceil((maxDays * (scale === 'masterplan' ? 1.45 : scale === 'tower' ? 1.2 : 1)) / 5));

    let budgetBand = '$7,500 – $15,000';
    if (maxUsd < 7500) budgetBand = '$3,000 – $7,500';
    else if (minUsd >= 30000) budgetBand = '$35,000+ Enterprise / Masterplan';
    else if (minUsd >= 14000) budgetBand = '$15,000 – $35,000';

    return {
      minUsd,
      maxUsd,
      totalWeeks,
      bundleSaved: bundleDiscount < 1 ? Math.round((1 - bundleDiscount) * 100) : 0,
      budgetBand,
    };
  }, [selectedServiceIds, scale]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const estimatorHref = `/request-quote?services=${encodeURIComponent(
    selectedServiceIds.join(',')
  )}&budget=${encodeURIComponent(estimate.budgetBand)}`;

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[64vh] flex items-end overflow-hidden bg-[#101316] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/studio-exterior.jpg"
            alt="VizTR Studio and XR World commission pricing"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center opacity-55"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101316] via-[#101316]/60 to-[#101316]/35"
            aria-hidden="true"
          />
        </div>

        <div className="vz-container relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Transparent Production Pricing</span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span>VizTR Studio &amp; XR World</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Fixed-Scope Architectural Commissions &amp; Spatial Suites
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Commission individual Studio visuals, deploy standalone XR World experiences, or combine
              both divisions on a single shared 3D model with predictable milestone schedules.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href="#scope-estimator"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap"
              >
                <Calculator className="w-4 h-4" />
                <span>Estimate Your Scope</span>
              </a>
              <Link
                href="/book-consultation"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-white/10 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 text-[#63D7E8]" />
                <span>Book Strategy Call</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* COMMISSION PACKAGES */}
      <section id="pricing-plans" className="vz-container py-20 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
              01. Production Packages
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Structured packages across both divisions
            </h2>
            <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
              Every commission includes NDA protection, structured whitecard sign-offs, and live
              milestone visibility in the VizTR Client Portal.
            </p>
          </div>

          {/* Interactive Division Filter */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] self-start lg:self-auto">
            {(
              [
                { id: 'all', label: 'All Tiers' },
                { id: 'studio', label: 'VizTR Studio' },
                { id: 'xr-world', label: 'XR World' },
                { id: 'combined', label: 'Combined' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveDivision(tab.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeDivision === tab.id
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                    : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTiers.map((tier) => (
            <div
              key={tier.slug}
              className={`flex flex-col justify-between p-7 rounded-2xl bg-[var(--vz-bg-surface)] border transition-colors ${
                tier.recommended
                  ? 'border-[var(--vz-accent)]'
                  : 'border-[var(--vz-border)] hover:border-[var(--vz-accent)]/50'
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 text-xs font-mono">
                  <span className="text-[var(--vz-accent)] font-semibold">{tier.divisionLabel}</span>
                  <span className="text-[var(--vz-text-tertiary)]">
                    {tier.recommended ? 'Most Commissioned' : tier.turnaround}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)]">
                    {tier.name}
                  </h3>
                  <p className="text-sm text-[var(--vz-text-secondary)] mt-2 leading-relaxed">
                    {tier.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--vz-border)] flex items-baseline gap-2.5">
                  <span className="font-display text-3xl font-bold text-[var(--vz-text-primary)] tabular-nums">
                    {tier.priceLabel}
                  </span>
                  <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                    {tier.unit}
                  </span>
                </div>

                <ul className="space-y-2.5 text-sm text-[var(--vz-text-secondary)]">
                  {tier.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-7 mt-6 border-t border-[var(--vz-border)]">
                <Link
                  href={`/request-quote?package=${encodeURIComponent(
                    tier.slug
                  )}&services=${encodeURIComponent(tier.includedServices.join(','))}`}
                  className={`w-full py-3 px-4 rounded-lg text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                    tier.recommended
                      ? 'bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)]'
                      : 'border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                  }`}
                >
                  <span>{tier.priceLabel === 'Custom' ? 'Request Custom SOW' : 'Configure This Package'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* INTERACTIVE SCOPE & TURNAROUND ESTIMATOR */}
      <section
        id="scope-estimator"
        className="py-20 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
      >
        <div className="vz-container grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                02. Interactive Scope Estimator
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
                Build a custom Studio &amp; XR World brief
              </h2>
              <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
                Combine any of our 7 canonical services to preview indicative investment, bundle
                efficiencies from shared 3D geometry, and estimated production lead time.
              </p>
            </div>

            {/* Project Scale */}
            <div className="space-y-3">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                Development Scale
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(Object.keys(SCALE_MULTIPLIERS) as ScaleKey[]).map((key) => {
                  const item = SCALE_MULTIPLIERS[key];
                  const active = scale === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setScale(key)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] hover:border-[var(--vz-accent)]/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                        {item.label}
                      </div>
                      <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                        {item.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Studio Services (2) */}
            <div className="space-y-3">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                VizTR Studio · 2 Services
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STUDIO_SERVICES.map((svc) => {
                  const active = selectedServiceIds.includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] hover:border-[var(--vz-accent)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--vz-text-primary)]">
                          {svc.title}
                        </span>
                        <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                          {svc.turnaround}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)] mt-1 line-clamp-1">
                        {svc.deliveryFormat}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* XR World Services (5) */}
            <div className="space-y-3">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                VizTR XR World · 5 Services
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {XR_WORLD_SERVICES.map((svc) => {
                  const active = selectedServiceIds.includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] hover:border-[var(--vz-accent)]/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                        {svc.title}
                      </div>
                      <div className="text-xs font-mono text-[var(--vz-text-tertiary)] mt-1">
                        {svc.turnaround}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* LIVE ESTIMATE SUMMARY */}
          <aside className="lg:col-span-4 p-7 rounded-2xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] space-y-6 lg:sticky lg:top-24">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                Indicative Scope Summary
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                {SCALE_MULTIPLIERS[scale].label}
              </h3>
            </div>

            <div className="space-y-2 py-4 border-y border-[var(--vz-border)]">
              <div className="text-xs text-[var(--vz-text-tertiary)]">Estimated Investment Range</div>
              <div className="font-display text-3xl font-bold text-[var(--vz-text-primary)] tabular-nums">
                {formatUsd(estimate.minUsd)} – {formatUsd(estimate.maxUsd)}
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-text-secondary)]">
                <span>Est. {estimate.totalWeeks}–{estimate.totalWeeks + 1} weeks</span>
                {estimate.bundleSaved > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--vz-accent)]">
                      Includes {estimate.bundleSaved}% shared-asset efficiency
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                Selected Services ({selectedServiceIds.length})
              </div>
              <ul className="space-y-1.5 text-sm text-[var(--vz-text-primary)]">
                {selectedServiceIds.map((id) => {
                  const svc = ALL_SERVICES.find((s) => s.id === id);
                  return (
                    <li key={id} className="flex items-center justify-between gap-2 text-xs">
                      <span>{svc?.title || id}</span>
                      <span className="font-mono text-[var(--vz-text-tertiary)]">
                        {svc?.division === 'studio' ? 'Studio' : 'XR World'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-3 pt-2">
              <Link
                href={estimatorHref}
                className="w-full py-3.5 px-5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Proceed with Selected Scope</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/book-consultation"
                className="w-full py-3 px-5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Discuss with a Director</span>
              </Link>
            </div>

            <div className="flex items-start gap-2 text-xs text-[var(--vz-text-tertiary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
              <span>Final pricing is itemized within 24 hours of reviewing CAD/BIM drawings.</span>
            </div>
          </aside>
        </div>
      </section>

      {/* FIXED-MILESTONE PACKAGES */}
      <section id="fixed-milestone-packages" className="py-20 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]">
        <div className="vz-container space-y-12">
          <PricingComparisonMatrix packages={cmsPackages.filter((p) => p.status === 'published')} />
        </div>
      </section>
    </main>
  );
}
