'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, Globe } from 'lucide-react';
import { TECHNOLOGY_STACK } from '@/data/viztr-catalog';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';

export default function TechnologyPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[70vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/xr-vizsplat.jpg"
            alt="VizTR Spatial & CGI Technology Stack"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0A0D10] via-[#0A0D10]/58 to-[#0A0D10]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative z-10 max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Technology &amp; Architecture</span>
              <span className="text-white/35">·</span>
              <span>CGI · PlayCanvas · Marzipano · SuperSplat · Supabase</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Engineered for Photorealism and Instant Browser Reach
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Our stack unites physically calibrated architectural rendering with lightweight browser-native XR runtimes and a unified multi-role publishing platform.
            </p>
          </motion.div>
        </div>
      </section>

      {/* 6 FULL-BLEED ANIMATED TECHNOLOGY STACK CARDS */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto space-y-12">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Core Engines &amp; Infrastructure
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Six pillars powering VizTR Studio &amp; XR World
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {TECHNOLOGY_STACK.map((item, idx) => (
            <SpatialMediaCard
              key={item.id}
              index={idx}
              href={
                item.id === 'studio-pipeline'
                  ? '/studio'
                  : item.id === 'playcanvas-xr'
                  ? '/xr-world/webxr'
                  : item.id === 'marzipano-tours'
                  ? '/xr-world/virtual-tour'
                  : item.id === 'supersplat-engine'
                  ? '/virtual-tour/azure-sky-villa'
                  : '/process'
              }
              image={item.image}
              title={item.title}
              subtitle={item.description}
              kicker={item.category}
              meta={item.specs}
              actionLabel="Explore Pipeline"
              aspectClass="aspect-[4/3]"
            />
          ))}
        </div>
      </section>

      {/* THREE-LAYER PLATFORM ARCHITECTURE */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
        <div className="max-w-2xl mb-10 space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Platform Architecture
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
            From authoring studio to branded public delivery
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Layers,
              step: 'Layer 01',
              title: 'Public Digital Experience',
              points: [
                'VizTR Studio (Still Renders, Architectural Walkthrough & Animation)',
                'VizTR XR World (WebXR, WebAR, Virtual Reality, Virtual Tour, VizSplat)',
                'SEO-indexed case studies & instant scoping intake',
              ],
            },
            {
              icon: ShieldCheck,
              step: 'Layer 02',
              title: 'Central VizTR Platform',
              points: [
                'Role-separated workspaces: Super Admin, Admin, Team, Client',
                'Supabase PostgreSQL + private signed media buckets',
                'Versioned experience publishing & revision audit logs',
              ],
            },
            {
              icon: Globe,
              step: 'Layer 03',
              title: 'Public Experience Delivery',
              points: [
                'Canonical /experience/[slug] branded project hubs',
                'Zero-install browser playback with honest device fallbacks',
                'Print-ready vector QR codes & engagement analytics',
              ],
            },
          ].map((layer) => {
            const Icon = layer.icon;
            return (
              <div
                key={layer.step}
                className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">{layer.step}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
                  {layer.title}
                </h3>
                <ul className="space-y-2.5">
                  {layer.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm text-[var(--vz-text-secondary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-4">
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors"
          >
            <span>Discuss Technical Requirements</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/process"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-sm font-semibold text-[var(--vz-text-primary)] transition-colors"
          >
            <span>See Our Production Process</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
