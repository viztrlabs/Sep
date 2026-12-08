'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, Box, Eye } from 'lucide-react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';
import ContactForm from '@/components/forms/ContactForm';

export default function XRWorldHubClient() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* SECTION 1: EDITORIAL FULL-VIEWPORT HERO BANNER (Matching /studio) */}
      <section className="relative w-full min-h-[100dvh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/xr-webxr.jpg"
            alt="VizTR XR World Interactive Spatial Showcase"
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
              <span className="text-[#63D7E8] font-semibold">VizTR XR World</span>
              <span className="text-white/35">·</span>
              <span>5 Interactive Formats · Zero App Downloads</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Interactive 3D, AR &amp; Virtual Tours in Any Modern Browser
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Let buyers orbit buildings in live 3D, preview scale models on their meeting table,
              walk through rooms in virtual reality, or explore sunlit 360° spaces via one quick link.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href="/xr-world/dashboard"
                prefetch={false}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap"
              >
                <Box className="w-4 h-4" />
                <span>Launch Live 5-Engine Hub</span>
              </Link>
              <a
                href="#xr-services"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap"
              >
                <Eye className="w-4 h-4 text-[#63D7E8]" />
                <span>Explore 5 XR Services</span>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 2: 5 XR WORLD CATEGORY SERVICE CARDS */}
      <section
        id="xr-services"
        className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
              XR World Categories · 05 Services
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Five interactive ways to experience unbuilt spaces
            </h2>
            <p className="text-sm sm:text-base text-[var(--vz-text-secondary)]">
              Choose the format that fits your sales gallery, stakeholder review, or mobile brochure—or combine all five behind one shared URL.
            </p>
          </div>

          <Link
            href="/xr-world/dashboard"
            prefetch={false}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-xs font-bold transition-colors whitespace-nowrap self-start lg:self-auto"
          >
            <span>Open Interactive Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {XR_WORLD_SERVICES.map((svc, idx) => (
            <SpatialMediaCard
              key={svc.id}
              index={idx}
              href={svc.href}
              image={svc.image}
              title={svc.title}
              subtitle={svc.subtitle}
              description={svc.description}
              kicker={`XR World ${svc.number}`}
              meta={[svc.deliveryFormat, svc.turnaround]}
              actionLabel={`Explore ${svc.shortTitle}`}
              aspectClass="aspect-[4/3]"
              className={idx === 0 ? 'lg:col-span-2 lg:aspect-[16/9]' : ''}
            />
          ))}
        </div>
      </section>

      {/* BRIEF FORM */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-t border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <div className="max-w-3xl mx-auto p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Commission Interactive 3D
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Start an XR World Project
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Tell us which interactive formats fit your development and receive a timeline and scope estimate within 24 hours.
            </p>
          </div>
          <ContactForm initialService="WebXR" />
        </div>
      </section>
    </main>
  );
}
