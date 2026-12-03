'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowUpRight, CheckCircle2, Clock, Search, Play, Layers } from 'lucide-react';

interface DemoMilestone {
  step: string;
  title: string;
  status: 'completed' | 'active' | 'upcoming';
  timestamp: string;
  deliverable: string;
  note: string;
}

const DEMO_TIMELINE: DemoMilestone[] = [
  {
    step: '01',
    title: 'CAD Onboarding & Massing Lock',
    status: 'completed',
    timestamp: 'Completed · Day 2',
    deliverable: 'Azure_Horizon_Revit_LOD400.ifc',
    note: 'Architectural shell, glazing mullions, and site topography verified with lead architect.',
  },
  {
    step: '02',
    title: '3D Clay & Camera Sign-Off',
    status: 'completed',
    timestamp: 'Completed · Day 6',
    deliverable: '8 × 4K Whitecard Clay Plates',
    note: 'All 8 hero exterior and penthouse camera angles approved with zero geometry revisions.',
  },
  {
    step: '03',
    title: 'Lighting Pass & Material Calibration',
    status: 'active',
    timestamp: 'Milestone 3/4 · Lighting Pass Complete',
    deliverable: 'Twilight + Golden Hour 8K Proof Set',
    note: 'Spectral Corona twilight pass and fluted travertine shaders ready for client sign-off.',
  },
  {
    step: '04',
    title: 'Final 8K Mastering & WebXR Publish',
    status: 'upcoming',
    timestamp: 'Scheduled · Day 14',
    deliverable: '8K Archive + /experience/monolith-facade-webar',
    note: 'Final uncompressed stills, 4K walkthrough encode, and zero-install QR WebAR launch.',
  },
];

export default function MilestoneTrackerPreview() {
  const router = useRouter();
  const [trackCode, setTrackCode] = useState('');
  const [demoActive, setDemoActive] = useState(false);
  const [selectedStep, setSelectedStep] = useState<string>('03');
  const [liveLookupError, setLiveLookupError] = useState<string | null>(null);
  const [liveProjectTitle, setLiveProjectTitle] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackCode.trim();
    if (!cleaned) {
      router.push('/track-project');
      return;
    }
    if (cleaned.toUpperCase() === 'VIZTR-DEMO' && !demoActive) {
      setLiveLookupError(null);
      setLiveProjectTitle(null);
      setDemoActive(true);
      return;
    }

    setLiveLookupError(null);
    try {
      const res = await fetch(`/api/projects/track?id=${encodeURIComponent(cleaned)}`);
      const json = await res.json();
      if (res.ok && json.success && json.project) {
        setLiveProjectTitle(`${json.project.name} (${json.project.progressPercentage}%)`);
        setDemoActive(true);
        return;
      }
      setLiveLookupError(json.error || `Project "${cleaned}" not found.`);
    } catch {
      router.push(`/track-project?id=${encodeURIComponent(cleaned)}`);
    }
  };

  const handleTryDemo = () => {
    setTrackCode('VIZTR-DEMO');
    setDemoActive(true);
    setSelectedStep('03');
  };

  const activeMilestone = DEMO_TIMELINE.find((m) => m.step === selectedStep) || DEMO_TIMELINE[2];

  return (
    <section
      key="track-project"
      className="py-16 sm:py-20 bg-[var(--vz-bg-surface)] border-y border-[var(--vz-border)]"
    >
      <div className="vz-container space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-xs font-mono text-[var(--vz-accent)] font-semibold">
              Live Commission Tracking · Zero Friction Review
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Track Your Active Visualization Milestones
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
              Enter your VizTR Project ID to inspect stage progress, clay previews, revision sign-offs, and final 8K or
              WebXR deliverables—or preview a live timeline in one click.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-3.5">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="Enter Project ID (e.g. VIZTR-DEMO)"
                  aria-label="Project Tracking ID"
                  className="w-full pl-10 pr-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm font-mono text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-display font-bold text-sm hover:opacity-90 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>Track Project</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {liveLookupError && (
              <p className="text-xs font-mono text-amber-400">{liveLookupError}</p>
            )}
            {liveProjectTitle && (
              <p className="text-xs font-mono text-[var(--vz-accent)]">
                Live Match: {liveProjectTitle} ·{' '}
                <Link href={`/track-project?id=${encodeURIComponent(trackCode.trim())}`} className="underline">
                  Open Full Timeline →
                </Link>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={handleTryDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] font-mono font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Try Demo: VIZTR-DEMO</span>
              </button>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[var(--vz-text-tertiary)]">
                <Link
                  href="/track-project?id=OBS-2026"
                  prefetch={false}
                  className="hover:text-[var(--vz-accent)] transition-colors"
                >
                  OBS-2026
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  href="/track-project?id=SOL-2026"
                  prefetch={false}
                  className="hover:text-[var(--vz-accent)] transition-colors"
                >
                  SOL-2026
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  href="/client-access"
                  prefetch={false}
                  className="text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]"
                >
                  Client Portal →
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Live Simulated Project Timeline (revealed on Try Demo click) */}
        {demoActive && (
          <div className="rounded-2xl border border-[var(--vz-accent)]/45 bg-[var(--vz-bg-canvas)] p-6 sm:p-7 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[var(--vz-border)]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[var(--vz-text-secondary)]">
                  <span className="text-[var(--vz-accent)] font-semibold">VIZTR-DEMO</span>
                  <span aria-hidden="true">·</span>
                  <span>Azure Horizon Residences</span>
                  <span aria-hidden="true">·</span>
                  <span>Vance Luxury Developments</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--vz-text-primary)]">
                  Azure Horizon: Milestone 3/4 — Lighting Pass Complete
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <div className="font-mono text-lg font-bold text-[var(--vz-accent)] tabular-nums">75% Complete</div>
                  <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">Target Launch: 4 Days</div>
                </div>
                <Link
                  href="/track-project?id=VIZTR-DEMO"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Open Full 7-Stage Portal</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* 4-Milestone Interactive Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {DEMO_TIMELINE.map((stage) => {
                const isSelected = selectedStep === stage.step;
                const isDone = stage.status === 'completed';
                const isCurrent = stage.status === 'active';
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => setSelectedStep(stage.step)}
                    className={`p-4 rounded-xl border text-left space-y-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--vz-bg-surface)] border-[var(--vz-accent)]'
                        : 'bg-[var(--vz-bg-surface)]/50 border-[var(--vz-border)] hover:border-[var(--vz-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className={isDone || isCurrent ? 'text-[var(--vz-accent)] font-semibold' : 'text-[var(--vz-text-tertiary)]'}>
                        Milestone {stage.step}/04
                      </span>
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--vz-status-success)]" />
                      ) : isCurrent ? (
                        <Layers className="w-4 h-4 text-[var(--vz-accent)]" />
                      ) : (
                        <Clock className="w-4 h-4 text-[var(--vz-text-tertiary)]" />
                      )}
                    </div>
                    <div className="font-display text-sm font-bold text-[var(--vz-text-primary)]">{stage.title}</div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-secondary)]">{stage.timestamp}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Milestone Detail Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4 border-t border-[var(--vz-border)] text-xs sm:text-sm">
              <div className="space-y-1">
                <div className="font-mono text-xs text-[var(--vz-accent)] font-semibold">
                  Stage {activeMilestone.step} Deliverable: {activeMilestone.deliverable}
                </div>
                <p className="text-[var(--vz-text-secondary)]">{activeMilestone.note}</p>
              </div>
              <Link
                href="/experience/monolith-facade-webar"
                prefetch={false}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Inspect Linked WebAR Staging</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
