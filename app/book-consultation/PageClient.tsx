'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import BookingForm from '@/components/forms/BookingForm';
import { ShieldCheck, ArrowRight, Mail, Clock, Video } from 'lucide-react';

const AGENDA_ITEMS = [
  {
    index: '01',
    title: 'CAD & BIM Asset Assessment',
    description:
      'Review your Revit, Rhino, SketchUp, or 3ds Max geometry to confirm cleanup scope and shared-asset reuse.',
  },
  {
    index: '02',
    title: 'Camera Direction & Lighting Scenarios',
    description:
      'Define hero exterior angles, blue-hour architectural atmospheres, and tactile interior material staging.',
  },
  {
    index: '03',
    title: 'XR World Distribution Strategy',
    description:
      'Match your sales gallery or digital campaign to PlayCanvas WebXR, WebAR QR cards, Virtual Reality, 16K Virtual Tour, or VizSplat.',
  },
  {
    index: '04',
    title: 'Fixed Milestone Schedule & Portal Setup',
    description:
      'Confirm whitecard review dates, final mastering milestones, and dedicated Client Portal access keys.',
  },
];

export default function BookConsultationPage() {
  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[60vh] flex items-end overflow-hidden bg-[#101316] text-[#F3F0E9] pt-28 pb-16">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/hero-pavilion.jpg"
            alt="VizTR architectural consultation session"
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
              <span className="text-[#63D7E8] font-semibold">Director Consultation</span>
              <span className="text-white/35" aria-hidden="true">·</span>
              <span>30-Minute Architectural &amp; Spatial Review</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Book an Architectural Strategy Call
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Meet directly with our Principal Visual Director and Spatial Engineer to scope Studio
              stills, walkthrough animations, or browser-native XR World deployments.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href="#booking-form"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] text-[#101316] font-display font-bold text-sm transition-colors whitespace-nowrap"
              >
                <span>Select Date &amp; Time</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                href="/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 bg-[#101316]/60 hover:bg-white/10 backdrop-blur-md text-[#F3F0E9] font-medium text-sm transition-colors whitespace-nowrap"
              >
                <Mail className="w-4 h-4 text-[#63D7E8]" />
                <span>Submit Written Brief Instead</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FORM & AGENDA SPLIT */}
      <section id="booking-form" className="vz-container py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* BOOKING FORM (7 COLS) */}
          <div className="lg:col-span-7 p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                Schedule Session
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
                Select Your Consultation Details
              </h2>
              <p className="text-sm text-[var(--vz-text-secondary)]">
                Choose your preferred time zone, primary VizTR service focus, and session format.
              </p>
            </div>

            <BookingForm />
          </div>

          {/* WHAT TO EXPECT (5 COLS) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
                  Session Agenda
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  What We Cover in 30 Minutes
                </h3>
              </div>

              <div className="divide-y divide-[var(--vz-border)]">
                {AGENDA_ITEMS.map((item) => (
                  <div key={item.index} className="py-4 first:pt-0 last:pb-0 flex items-start gap-3.5">
                    <span className="font-mono text-xs font-semibold text-[var(--vz-accent)] pt-0.5 shrink-0">
                      {item.index}.
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                        {item.title}
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)] mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-4 text-xs text-[var(--vz-text-secondary)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vz-text-primary)]">
                <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)]" />
                <span>NDA-Protected Strategy Review</span>
              </div>
              <p className="leading-relaxed">
                All unreleased architectural schemes, zoning packages, and commercial launch timelines
                remain strictly confidential under mutual NDA.
              </p>
              <div className="pt-3 border-t border-[var(--vz-border)] flex flex-wrap items-center gap-4 text-[var(--vz-text-tertiary)] font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                  30 min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                  Video or WebXR Co-Review
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
