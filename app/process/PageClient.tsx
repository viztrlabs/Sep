'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, FileCode2 } from 'lucide-react';
import { PROCESS_STAGES } from '@/data/viztr-catalog';
import SpatialMediaCard from '@/components/ui/SpatialMediaCard';

const ACCEPTED_INPUTS = [
  { format: 'BIM & CAD Models', detail: 'Revit (.rvt), ArchiCAD, AutoCAD (.dwg), Rhino (.3dm), SketchUp (.skp)' },
  { format: '3D Exchange Geometry', detail: 'FBX, OBJ, GLB / glTF, USDZ, IFC architectural packages' },
  { format: '2D Architectural Sets', detail: 'PDF floor plans, elevations, sections, and site survey drawings' },
  { format: 'Art Direction & Specs', detail: 'FF&E schedules, physical material samples, mood boards, and drone photos' },
];

export default function ProcessPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[68vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/studio-walkthrough.jpg"
            alt="VizTR Production Process"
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
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-5"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">How We Work</span>
              <span className="text-white/35">·</span>
              <span>4 Structured Milestones · Portal Transparency</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Predictable Production From Blueprint to Branded Launch
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Every Studio render and XR World build moves through clear visual sign-off gates inside your dedicated VizTR Client Workspace—eliminating surprises and protecting your launch schedule.
            </p>
          </motion.div>
        </div>
      </section>

      {/* 4 MILESTONE STAGES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto space-y-12">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Milestone Schedule
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Four clear review checkpoints
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PROCESS_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-col justify-between space-y-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--vz-accent)] font-bold">Stage {stage.step}</span>
                  <span className="text-[var(--vz-text-tertiary)]">{stage.duration}</span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--vz-text-primary)]">
                  {stage.title}
                </h3>
                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{stage.summary}</p>
              </div>

              <div className="pt-4 border-t border-[var(--vz-border)] space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                  Stage Outputs
                </div>
                <ul className="space-y-2">
                  {stage.outputs.map((out) => (
                    <li key={out} className="flex items-center gap-2 text-sm text-[var(--vz-text-primary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)] shrink-0" />
                      <span>{out}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ACCEPTED INPUT FILES */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)] space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
            Seamless Intake
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
            Accepted architectural &amp; spatial inputs
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ACCEPTED_INPUTS.map((item) => (
            <div
              key={item.format}
              className="p-6 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-2.5"
            >
              <FileCode2 className="w-5 h-5 text-[var(--vz-accent)]" />
              <h3 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                {item.format}
              </h3>
              <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* EXPLORE DIVISIONS */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto border-t border-[var(--vz-border)] space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SpatialMediaCard
            index={0}
            href="/studio"
            image="/images/viztr/studio-exterior.jpg"
            title="VizTR Studio"
            subtitle="Still Renders (Exterior & Interior Renders) and Architectural Walkthrough & Animation."
            kicker="Visual Media"
            meta={['2 Services', '8K Stills & 4K Films']}
            actionLabel="Explore Studio"
            aspectClass="aspect-[16/10]"
          />
          <SpatialMediaCard
            index={1}
            href="/xr-world"
            image="/images/viztr/xr-virtual-tour.jpg"
            title="VizTR XR World"
            subtitle="WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat published to branded URLs and QR codes."
            kicker="Interactive Spatial"
            meta={['5 Services', 'Zero-Install Browser']}
            actionLabel="Explore XR World"
            aspectClass="aspect-[16/10]"
          />
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-between gap-4 p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)]">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
              Ready to lock your project milestone schedule?
            </h3>
            <p className="text-sm text-[var(--vz-text-secondary)]">
              Receive an itemized proposal and production calendar within 24 hours.
            </p>
          </div>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0"
          >
            <span>Request a Quote</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
