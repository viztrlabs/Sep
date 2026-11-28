'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  getRecommendedServices,
  SOLUTION_SECTORS,
  type SolutionSector,
} from '@/data/solutions-catalog';

interface SolutionDetailTemplateProps {
  solution: SolutionSector;
}

export default function SolutionDetailTemplate({ solution }: SolutionDetailTemplateProps) {
  const recommendedServices = getRecommendedServices(solution.recommendedServiceIds);
  const otherSectors = SOLUTION_SECTORS.filter((s) => s.id !== solution.id);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* HERO */}
      <section className="relative w-full min-h-[72vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src={solution.image}
            alt={solution.name}
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/65 to-[#0A0D10]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-[#D5DDE3]">
              <Link
                href="/solutions"
                className="inline-flex items-center gap-1.5 text-[#63D7E8] hover:underline whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Industry Solutions</span>
              </Link>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span>Sector {solution.number}</span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span>{solution.audience}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-balance text-[#F3F0E9]">
              {solution.name}
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              {solution.summary}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href={`/request-quote?sector=${solution.id}`}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Request Sector Proposal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/book-consultation"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Schedule Producer Call</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* PROOF METRICS STRIP */}
      <section className="border-b border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-[var(--vz-border)]">
            {solution.metrics.map((metric) => (
              <div key={metric.label} className="pt-6 md:pt-0 md:pl-8 first:pt-0 first:pl-0 space-y-1.5">
                <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-accent)] tabular-nums">
                  {metric.value}
                </p>
                <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
                  {metric.label}
                </p>
                <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  {metric.context}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CHALLENGES & SOLUTIONS + DELIVERABLES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-mono text-[var(--vz-accent)]">
                01. Sector Challenges &amp; Architecture
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                How VizTR solves {solution.shortTitle.toLowerCase()} delivery bottlenecks
              </h2>
            </div>

            <div className="divide-y divide-[var(--vz-border)] border-t border-b border-[var(--vz-border)]">
              {solution.challenges.map((item, idx) => (
                <div key={idx} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-1 font-mono text-xs text-[var(--vz-accent)] tabular-nums pt-0.5">
                    0{idx + 1}
                  </div>
                  <div className="sm:col-span-11 space-y-2">
                    <h3 className="font-display text-base font-semibold text-[var(--vz-text-primary)]">
                      {item.challenge}
                    </h3>
                    <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                      {item.resolution}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <p className="text-xs font-mono text-[var(--vz-accent)]">
                  Standard Package Scope
                </p>
                <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                  Typical Sector Deliverables
                </h3>
                <p className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
                  Typical schedule · {solution.turnaround}
                </p>
              </div>

              <ul className="space-y-3.5 border-t border-[var(--vz-border)] pt-5">
                {solution.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-[var(--vz-text-secondary)]">
                    <Check className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 border-t border-[var(--vz-border)] flex flex-col gap-2.5">
                <Link
                  href={`/request-quote?sector=${solution.id}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-sm transition-opacity whitespace-nowrap"
                >
                  <span>Build Custom Commission Brief</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/portfolio"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <span>View Portfolio Case Studies</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RECOMMENDED CANONICAL SERVICES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-t border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-[1400px] mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-mono text-[var(--vz-accent)]">
                02. Recommended VizTR Disciplines
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Core Studio &amp; XR World services for {solution.shortTitle}
              </h2>
            </div>
            <Link
              href="/pricing"
              className="text-sm font-medium text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Review transparent pricing tiers</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendedServices.map((svc) => (
              <Link
                key={svc.id}
                href={svc.href}
                className="group rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] overflow-hidden hover:border-[var(--vz-accent)] transition-colors flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#101316]">
                  <Image
                    src={svc.image}
                    alt={svc.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 25vw"
                    referrerPolicy="no-referrer"
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                      {svc.divisionLabel} · {svc.turnaround}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors">
                      {svc.title}
                    </h3>
                    <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed line-clamp-3">
                      {svc.subtitle}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vz-accent)]">
                    <span>Explore Service</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EXPLORE OTHER SECTORS */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--vz-border)]">
        <div className="max-w-[1400px] mx-auto space-y-6">
          <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
            Explore Other Industry Solutions
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {otherSectors.map((sector) => (
              <Link
                key={sector.id}
                href={sector.href}
                className="group p-5 rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
                    Sector {sector.number}
                  </p>
                  <h3 className="font-display text-base font-bold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors">
                    {sector.shortTitle}
                  </h3>
                  <p className="text-xs text-[var(--vz-text-secondary)] line-clamp-2">
                    {sector.tagline}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vz-accent)]">
                  <span>View sector</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
