'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Eye } from 'lucide-react';
import { STUDIO_SERVICES } from '@/data/viztr-catalog';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import ContactForm from '@/components/forms/ContactForm';

const STUDIO_PACKAGES = [
  {
    name: 'Essentials Render',
    price: '$3,500',
    unit: 'per project',
    summary: 'Ideal for boutique residences, competitions, and design sign-offs.',
    featured: false,
    items: [
      'Up to 3 master 8K exterior or interior stills',
      'Daylight and twilight lighting studies',
      '2 structured visual revision rounds',
      'Client Portal milestone tracking',
    ],
  },
  {
    name: 'Marketing Master Suite',
    price: '$9,500',
    unit: 'per project',
    summary: 'Complete pre-sales launch media kit combining stills and cinema motion.',
    featured: true,
    items: [
      '8 master 8K stills (Exterior & Interior)',
      '60-second 4K Architectural Animation or Walkthrough',
      'Material & finish close-up vignettes',
      'Print, press, and social delivery formats',
    ],
  },
  {
    name: 'Masterplan Enterprise',
    price: 'Custom',
    unit: 'tailored SOW',
    summary: 'Multi-building districts, drone photo-matching, and combined Studio + XR campaigns.',
    featured: false,
    items: [
      'Dedicated Architectural Visual Director',
      'Verified aerial drone photomontages',
      'Seamless handoff into VizTR XR World formats',
      'Priority multi-phase production schedule',
    ],
  },
];

export default function StudioHubPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* HERO */}
      <section className="relative w-full min-h-[78vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/studio-exterior.jpg"
            alt="VizTR Studio Architectural CGI"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/55 to-[#0A0D10]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">VizTR Studio</span>
              <span className="text-white/35">·</span>
              <span>2 Core Services · Still Renders &amp; Walkthrough &amp; Animation</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Exterior &amp; Interior Still Renders and Architectural Motion
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              From tactile interior materiality and monumental exterior still renders to eye-level architectural walkthroughs and 4K cinema animations—crafted for developers, architects, and hospitality brands.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors"
              >
                <span>Request Studio Quote</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors"
              >
                <Eye className="w-4 h-4 text-[#63D7E8]" />
                <span>Explore Portfolio</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2 FULL-BLEED ANIMATED STUDIO SERVICE CARDS */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="max-w-2xl mb-12 space-y-2">
          <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
            Studio Services · 02 Offerings
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Two specialized architectural visualization pipelines
          </h2>
          <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
            Every commission follows a disciplined milestone workflow with calibrated physical lighting and transparent revision reviews.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {STUDIO_SERVICES.map((svc, idx) => (
            <SpatialMediaCard
              key={svc.id}
              index={idx}
              href={svc.href}
              image={svc.image}
              title={svc.title}
              subtitle={svc.subtitle}
              description={svc.description}
              kicker={`Studio ${svc.number}`}
              meta={[svc.deliveryFormat, svc.turnaround]}
              actionLabel={`Explore ${svc.shortTitle}`}
              aspectClass="aspect-[16/11]"
            />
          ))}
        </div>
      </section>

      {/* STUDIO PACKAGES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-y border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-[1400px] mx-auto">
          <div className="max-w-2xl mb-12 space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Transparent Tiering
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Studio Production Packages
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Scalable packages built for boutique architectural practices through flagship masterplan launches.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {STUDIO_PACKAGES.map((pkg) => (
              <div
                key={pkg.name}
                className={`p-7 sm:p-8 rounded-2xl border flex flex-col justify-between space-y-6 transition-colors ${
                  pkg.featured
                    ? 'bg-[var(--vz-bg-elevated)] border-[var(--vz-accent)]'
                    : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                      {pkg.name}
                    </h3>
                    {pkg.featured && (
                      <span className="text-xs font-mono font-semibold text-[var(--vz-accent)]">
                        Most Selected
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold text-[var(--vz-text-primary)]">
                      {pkg.price}
                    </span>
                    <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                      / {pkg.unit}
                    </span>
                  </div>

                  <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{pkg.summary}</p>

                  <ul className="space-y-2.5 pt-4 border-t border-[var(--vz-border)]">
                    {pkg.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[var(--vz-text-secondary)]">
                        <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/request-quote"
                  className={`w-full py-3 px-4 rounded-lg text-center text-sm font-display font-bold transition-colors ${
                    pkg.featured
                      ? 'bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)]'
                      : 'border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                  }`}
                >
                  Select Package Scope
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BRIEF FORM */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
        <div className="p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Project Brief
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Commission a VizTR Studio Project
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Share your CAD/BIM drawings, mood boards, or timeline for an itemized estimate within 24 hours.
            </p>
          </div>
          <ContactForm initialService="Still Renders" />
        </div>
      </section>
    </main>
  );
}
