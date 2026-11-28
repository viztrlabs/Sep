'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { SOLUTION_SECTORS } from '@/data/solutions-catalog';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';

export default function SolutionsHubPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* HERO */}
      <section className="relative w-full min-h-[72vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/hero-pavilion.jpg"
            alt="VizTR Industry Visualization Solutions"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/60 to-[#0A0D10]/35"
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
            <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Industry Solutions · 5 Sectors</span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span>VizTR Studio &amp; XR World</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-balance text-[#F3F0E9]">
              Tailored Architectural Visualization for Every Sector
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              From competition stills and daylight sign-off for architects to off-plan 360° virtual tours, tabletop WebAR, and VizSplat masterplans for developers and creative agencies.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Request Custom Proposal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/book-consultation"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Book Discovery Call</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ASYMMETRIC 2 + 3 SECTOR BENTO */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono text-[var(--vz-accent)]">
              Sector Playbooks
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Built around how your team designs, pitches, and sells
            </h2>
            <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
              Every sector combines calibrated Studio imagery with browser-native XR World delivery from one unified 3D pipeline.
            </p>
          </div>
          <Link
            href="/process"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-sm font-medium text-[var(--vz-text-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <span>See Our 4-Stage Pipeline</span>
            <ArrowRight className="w-4 h-4 text-[var(--vz-accent)]" />
          </Link>
        </div>

        {/* Top 2 Hero Sector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {SOLUTION_SECTORS.slice(0, 2).map((sector, idx) => (
            <SpatialMediaCard
              key={sector.id}
              index={idx}
              href={sector.href}
              image={sector.image}
              title={sector.name}
              subtitle={sector.tagline}
              description={sector.summary}
              kicker={`Sector ${sector.number}`}
              meta={[sector.turnaround, `${sector.recommendedServiceIds.length} Core Services`]}
              actionLabel={`Explore ${sector.shortTitle}`}
              aspectClass="aspect-[16/10]"
            />
          ))}
        </div>

        {/* Bottom 3 Sector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SOLUTION_SECTORS.slice(2).map((sector, idx) => (
            <SpatialMediaCard
              key={sector.id}
              index={idx + 2}
              href={sector.href}
              image={sector.image}
              title={sector.name}
              subtitle={sector.tagline}
              description={sector.summary}
              kicker={`Sector ${sector.number}`}
              meta={[sector.turnaround]}
              actionLabel={`Explore ${sector.shortTitle}`}
              aspectClass="aspect-[4/3]"
            />
          ))}
        </div>
      </section>

      {/* CONVERSION BAND */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 border-t border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[var(--vz-accent)]">
              Multi-Discipline Commissions
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Need a tailored combination of Studio &amp; XR World services?
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Share your CAD/BIM models or architectural brief and our producers will prepare a fixed schedule and milestone breakdown within 24 hours.
            </p>
          </div>

          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-sm transition-opacity whitespace-nowrap shrink-0"
          >
            <span>Start Project Brief</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
