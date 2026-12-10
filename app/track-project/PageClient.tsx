'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import ProjectTracker from '@/components/tracking/ProjectTracker';
import { ShieldCheck, Info, RefreshCw } from 'lucide-react';

export default function TrackProjectPage() {
  const [initialId, setInitialId] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const id = params.get('id') || params.get('code') || undefined;
      if (id) setInitialId(id);
    } catch {
      // Ignore invalid query strings
    } finally {
      setReady(true);
    }
  }, []);

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[54vh] flex items-end overflow-hidden bg-[#101316] text-[#F3F0E9] pt-28 pb-14">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/viztr/hero-pavilion.jpg"
            alt="VizTR Client Production Portal"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center opacity-50"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101316] via-[#101316]/65 to-[#101316]/40"
            aria-hidden="true"
          />
        </div>

        <div className="vz-container relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-4"
          >
            <div className="flex items-center gap-x-2.5 text-xs font-mono text-[#D5DDE3]">
              <span className="text-[#63D7E8] font-semibold">Client Production Portal</span>
              <span className="text-white/35">·</span>
              <span>7-Stage Milestone Tracking</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.06] text-[#F3F0E9]">
              Track Your Architectural &amp; XR Commission
            </h1>

            <p className="text-base sm:text-lg text-[#D5DDE3] leading-relaxed max-w-2xl">
              Review whitecard clay previews, inspect milestone sign-offs, and download approved 8K
              stills, walkthrough films, and WebXR deliverables in real time.
            </p>
          </motion.div>
        </div>
      </section>

      {/* TRACKER COMPONENT CONTAINER */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-[1280px] mx-auto">
        {ready && <ProjectTracker key={initialId || 'default'} initialProjectId={initialId} />}

        {/* SECURITY & HELP CALLOUT */}
        <div className="mt-14 max-w-4xl mx-auto p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-secondary)] grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="font-bold text-[var(--vz-text-primary)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Encrypted Access</span>
            </div>
            <p className="leading-relaxed">
              Your architectural CAD and confidential pre-launch imagery are protected under mutual
              NDA and project-scoped access keys.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[var(--vz-text-primary)] flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Real-Time Updates</span>
            </div>
            <p className="leading-relaxed">
              Milestones synchronize directly as our visual directors and spatial engineers complete
              each production phase.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[var(--vz-text-primary)] flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Direct Studio Support</span>
            </div>
            <p className="leading-relaxed">
              Lost your access key? Contact your dedicated project director at{' '}
              <strong className="text-[var(--vz-text-primary)]">viztr.studio@gmail.com</strong>.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
