'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { Mail, Clock, ShieldCheck, ArrowRight, MapPin } from 'lucide-react';
import ContactForm from '@/components/forms/ContactForm';
import { useCMSStore, isValidGoogleFormsUrl } from '@/lib/cms-store';

const OFFICES = [
  { city: 'New York', region: 'Americas', address: '450 Lexington Ave, 32nd Floor, New York, NY 10017' },
  { city: 'London', region: 'Europe HQ', address: '22 Bishopsgate, Level 18, London EC2N 4BQ' },
  { city: 'Dubai', region: 'Middle East', address: 'DIFC Gate Precinct Building 4, Dubai, UAE' },
  { city: 'Tokyo', region: 'XR Lab', address: 'Roppongi Hills Mori Tower 24F, Minato-ku, Tokyo' },
];

export default function ContactPage() {
  const formSettings = useCMSStore((s) => s.formSettings);
  const [intakeMode, setIntakeMode] = useState<'native' | 'google'>('native');
  const hasGoogleForm =
    formSettings.googleFormsEnabled && isValidGoogleFormsUrl(formSettings.googleFormsUrl);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[62vh] flex items-end overflow-hidden bg-[#0A0D10] text-[#F3F0E9] pt-28 pb-14">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/hero-pavilion.jpg"
            alt="Contact VizTR Studio"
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
            className="max-w-3xl space-y-4"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Contact VizTR</span>
              <span className="text-white/35">·</span>
              <span>24-Hour Proposal Turnaround</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Start Your Architectural or XR Project
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Connect directly with our visual directors and spatial engineers for an itemized scope, schedule, and production recommendation.
            </p>
          </motion.div>
        </div>
      </section>

      {/* FORM & DIRECT INFO */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-[1400px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-7 p-7 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                  Project Enquiry
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
                  Tell Us About Your Development
                </h2>
                <p className="text-sm text-[var(--vz-text-secondary)]">
                  Need multi-service pricing and timeline scoping?{' '}
                  <Link href="/request-quote" className="text-[var(--vz-accent)] hover:underline font-medium">
                    Use the interactive Request a Quote builder
                  </Link>
                  .
                </p>
              </div>

              {hasGoogleForm && (
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] shrink-0">
                  <button
                    type="button"
                    onClick={() => setIntakeMode('native')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      intakeMode === 'native'
                        ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                        : 'text-[var(--vz-text-secondary)]'
                    }`}
                  >
                    Direct Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setIntakeMode('google')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      intakeMode === 'google'
                        ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                        : 'text-[var(--vz-text-secondary)]'
                    }`}
                  >
                    Google Form
                  </button>
                </div>
              )}
            </div>

            {hasGoogleForm && intakeMode === 'google' ? (
              <div className="rounded-xl overflow-hidden border border-[var(--vz-border)] bg-white">
                <iframe
                  src={formSettings.googleFormsUrl}
                  title="VizTR Google Forms Intake"
                  sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
                  className="w-full h-[680px] border-0"
                />
              </div>
            ) : (
              <ContactForm initialService="Still Renders" />
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-5">
              <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                Direct Communications
              </h3>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-1" />
                  <div>
                    <div className="text-xs font-mono uppercase text-[var(--vz-text-tertiary)]">
                      Client Inquiries
                    </div>
                    <a
                      href="mailto:viztr.studio@gmail.com"
                      className="font-medium text-[var(--vz-text-primary)] hover:text-[var(--vz-accent)] transition-colors"
                    >
                      viztr.studio@gmail.com
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-1" />
                  <div>
                    <div className="text-xs font-mono uppercase text-[var(--vz-text-tertiary)]">
                      Production Hours
                    </div>
                    <div className="text-[var(--vz-text-primary)]">
                      Global multi-timezone studio coverage (Mon–Fri)
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-1" />
                  <div>
                    <div className="text-xs font-mono uppercase text-[var(--vz-text-tertiary)]">
                      Confidentiality
                    </div>
                    <div className="text-[var(--vz-text-secondary)]">
                      All drawings, BIM geometry, and preliminary specs are handled under mutual NDA.
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--vz-border)]">
                <Link
                  href="/book-consultation"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vz-accent)] hover:underline"
                >
                  <span>Book a Strategy Call</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="p-7 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--vz-accent)]" />
                <h3 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                  Studio Hubs
                </h3>
              </div>

              <div className="divide-y divide-[var(--vz-border)]">
                {OFFICES.map((office) => (
                  <div key={office.city} className="py-3 first:pt-0 last:pb-0">
                    <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                      {office.city}{' '}
                      <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                        · {office.region}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--vz-text-secondary)] mt-0.5">{office.address}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
