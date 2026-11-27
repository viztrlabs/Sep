'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, Award, Cpu, Layers, ShieldCheck } from 'lucide-react';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';

const STUDIO_PRACTICES = [
  {
    title: 'Architectural CGI Direction',
    kicker: 'VizTR Studio',
    subtitle: 'Physically calibrated daylight, bespoke interiors, and cinema architectural films built from BIM and CAD geometry.',
    image: '/images/viztr/studio-interior.jpg',
    href: '/studio',
    meta: ['8K Stills', '4K 60fps Films'],
  },
  {
    title: 'Browser-Native Spatial Computing',
    kicker: 'VizTR XR World',
    subtitle: 'PlayCanvas WebXR, mobile WebAR QuickLook, standalone VR, Marzipano 360° tours, and SuperSplat Gaussian Splatting.',
    image: '/images/viztr/xr-webxr.jpg',
    href: '/xr-world',
    meta: ['Zero-Install URL', 'Vector QR'],
  },
  {
    title: 'Unified Platform & Client Workspaces',
    kicker: 'VizTR Platform',
    subtitle: 'Centralized project milestones, role-based asset security, versioned publishing, and branded experience links.',
    image: '/images/viztr/xr-vizsplat.jpg',
    href: '/technology',
    meta: ['RBAC Security', 'Signed Media'],
  },
];

const LEADERSHIP = [
  {
    name: 'Julian Vance, AIA',
    role: 'Principal Architectural Director',
    bio: 'Architectural visualization lead with 15 years directing flagship residential, cultural, and urban masterplan imagery.',
    focus: 'Exterior & Masterplan Direction',
  },
  {
    name: 'Elena Rostova',
    role: 'Head of CGI & Lighting',
    bio: 'Specialized in physically measured architectural illumination, spectral daylight studies, and editorial color grading.',
    focus: 'Corona Render & ACES Color',
  },
  {
    name: 'Kenji Takahashi',
    role: 'Chief Spatial & XR Engineer',
    bio: 'Architects VizTR’s PlayCanvas WebXR, Marzipano 360° tour, and SuperSplat Gaussian Splatting browser delivery pipelines.',
    focus: 'WebXR · WebAR · VizSplat',
  },
  {
    name: 'Clara Delacroix',
    role: 'Director of Interior FF&E',
    bio: 'Curates tactile PBR material libraries, bespoke millwork detailing, and residential hospitality staging.',
    focus: 'Interior CGI & Materiality',
  },
];

const GLOBAL_HUBS = [
  { city: 'New York', region: 'Americas Commercial Hub', tz: 'EST · UTC-5' },
  { city: 'London', region: 'European Creative HQ', tz: 'GMT · UTC+0' },
  { city: 'Dubai', region: 'Middle East Developments', tz: 'GST · UTC+4' },
  { city: 'Tokyo', region: 'Spatial & XR Engineering Lab', tz: 'JST · UTC+9' },
];

export default function AboutPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[76vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16 sm:pb-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/hero-pavilion.jpg"
            alt="VizTR Studio Architecture"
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
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">About VizTR</span>
              <span className="text-white/35">·</span>
              <span>Architectural Visualization &amp; Spatial Engineering</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Where Architectural Blueprint Meets Interactive Reality
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              VizTR combines a traditional architectural CGI studio with a modern browser-native spatial platform—helping developers and architects present unbuilt spaces with editorial precision and instant global reach.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors"
              >
                <span>Partner With VizTR</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-[#101316]/85 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors"
              >
                <span>Explore Selected Works</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* THREE FULL-BLEED PRACTICE CARDS */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Integrated Architecture
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            One partner from concept render to live spatial experience
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STUDIO_PRACTICES.map((item, idx) => (
            <SpatialMediaCard
              key={item.title}
              index={idx}
              href={item.href}
              image={item.image}
              title={item.title}
              subtitle={item.subtitle}
              kicker={item.kicker}
              meta={item.meta}
              actionLabel="Learn More"
              aspectClass="aspect-[4/3]"
            />
          ))}
        </div>
      </section>

      {/* CORE PRINCIPLES */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Award,
              title: 'Measured Artistry',
              desc: 'Calibrated physical materials, IES lighting files, and authentic architectural lens geometry on every frame.',
            },
            {
              icon: Cpu,
              title: 'Zero-Install XR',
              desc: 'Browser-first WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat experiences accessible anywhere via URL or QR.',
            },
            {
              icon: Layers,
              title: 'Unified Pipeline',
              desc: 'Studio renders and interactive XR assets share the same geometry, lighting truth, and client review portal.',
            },
            {
              icon: ShieldCheck,
              title: 'NDA & Tenant Isolation',
              desc: 'Unbuilt architectural BIM models and draft milestones are protected under strict role-based signed delivery.',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="p-6 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{pillar.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* LEADERSHIP */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)] space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Studio Leadership
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Architectural &amp; Spatial Directors
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {LEADERSHIP.map((person) => (
            <div
              key={person.name}
              className="p-6 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-lg bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] font-display font-bold text-sm flex items-center justify-center">
                  {person.name
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')}
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  {person.name}
                </h3>
                <p className="text-xs font-semibold text-[var(--vz-accent)]">{person.role}</p>
                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{person.bio}</p>
              </div>
              <div className="pt-3 border-t border-[var(--vz-border)] text-xs font-mono text-[var(--vz-text-tertiary)]">
                {person.focus}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* GLOBAL HUBS */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto pt-6">
        <div className="p-8 sm:p-12 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
              Global Operations
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Four Hubs. Continuous Architectural Delivery.
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Synchronized studios across North America, Europe, the Middle East, and Asia keep fast-moving architectural schedules on track across time zones.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {GLOBAL_HUBS.map((hub) => (
              <div
                key={hub.city}
                className="p-5 rounded-xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] space-y-1"
              >
                <div className="font-display text-base font-bold text-[var(--vz-accent)]">{hub.city}</div>
                <div className="text-sm text-[var(--vz-text-primary)]">{hub.region}</div>
                <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">{hub.tz}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
