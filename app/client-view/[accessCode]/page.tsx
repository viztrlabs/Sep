'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Box,
  Clock,
  Download,
  Eye,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import ProjectTracker from '@/components/tracking/ProjectTracker';
import ProjectStatsWidget, {
  ProjectStatsData,
} from '@/components/tracking/ProjectStatsWidget';

interface VerifiedProjectSummary {
  id: string;
  slug: string;
  code: string;
  title: string;
  clientOrganization: string;
  status: string;
}

const DEFAULT_PROJECT_STATS: Record<string, ProjectStatsData> = {
  'VIZTR-882': {
    hoursSpent: 142.5,
    totalEstimatedHours: 180.0,
    assetsApproved: 12,
    totalAssets: 15,
    pendingRevisions: 2,
    revisionsSummary: '2 active tickets (podium glass tint & lighting)',
    nextMilestone: 'Stage 6: 8K Production Rendering',
    milestoneEta: 'ETA: 24h',
    currentStageNumber: 6,
    totalStages: 7,
  },
  'VIZTR-904': {
    hoursSpent: 86.0,
    totalEstimatedHours: 160.0,
    assetsApproved: 4,
    totalAssets: 8,
    pendingRevisions: 3,
    revisionsSummary: '3 active tickets (walnut millwork texturing)',
    nextMilestone: 'Stage 4: Lighting & Material Staging',
    milestoneEta: 'ETA: Friday',
    currentStageNumber: 4,
    totalStages: 7,
  },
  'VIZTR-771': {
    hoursSpent: 210.0,
    totalEstimatedHours: 210.0,
    assetsApproved: 22,
    totalAssets: 22,
    pendingRevisions: 0,
    revisionsSummary: 'Zero blockers — all milestone batches signed off',
    nextMilestone: 'Archival Master Package Dispatched',
    milestoneEta: 'Completed',
    currentStageNumber: 7,
    totalStages: 7,
  },
};

export default function SharedClientViewPage({
  params,
}: {
  params: Promise<{ accessCode: string }>;
}) {
  const resolvedParams = use(params);
  const { showToast, openModelViewer, openPanorama } = useAppStore();

  const accessCode = (resolvedParams.accessCode || 'OBS-2026').trim();
  const cleanCode = accessCode.toUpperCase();

  const [validationState, setValidationState] = useState<'pending' | 'valid' | 'invalid'>('pending');
  const [verifiedProject, setVerifiedProject] = useState<VerifiedProjectSummary | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function validate() {
      // Back-compat demo tracking codes
      if (cleanCode.startsWith('VIZTR-')) {
        if (!cancelled) {
          setVerifiedProject({
            id: cleanCode,
            slug: 'obsidian-pavilion',
            code: cleanCode,
            title: 'The Apex Tower — Stakeholder Review',
            clientOrganization: 'Foster & Partners',
            status: 'client_review',
          });
          setValidationState('valid');
        }
        return;
      }

      try {
        const res = await fetch('/api/backend/client-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });
        if (cancelled) return;
        if (!res.ok) {
          setValidationState('invalid');
          return;
        }
        const data = (await res.json()) as {
          success?: boolean;
          project?: VerifiedProjectSummary;
        };
        if (data.success && data.project) {
          setVerifiedProject(data.project);
          setValidationState('valid');
        } else {
          setValidationState('invalid');
        }
      } catch {
        if (!cancelled) setValidationState('invalid');
      }
    }

    validate();
    return () => {
      cancelled = true;
    };
  }, [cleanCode]);

  if (validationState === 'pending') {
    return (
      <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 text-[var(--vz-accent)] animate-spin" />
          <p className="text-xs font-mono text-[var(--vz-text-secondary)]">
            Verifying client access token...
          </p>
        </div>
      </main>
    );
  }

  if (validationState === 'invalid' || !verifiedProject) {
    return (
      <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex items-center justify-center px-4 py-24">
        <div className="max-w-md w-full text-center space-y-5 p-8 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)]">
          <Lock className="w-8 h-8 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold font-display text-[var(--vz-text-primary)]">
            Access Code Not Recognized
          </h1>
          <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
            The access token <span className="font-mono text-[var(--vz-text-primary)]">{cleanCode}</span> could not be verified. Enter a valid project access code in Client Access or contact your VizTR producer.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/client-access"
              className="px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:opacity-90 text-[var(--vz-accent-contrast)] font-display font-bold text-xs transition-opacity whitespace-nowrap"
            >
              Client Access Portal
            </Link>
            <Link
              href="/contact"
              className="px-4 py-2.5 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] text-xs font-medium transition-colors whitespace-nowrap"
            >
              Contact Studio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const matchedStats: ProjectStatsData =
    DEFAULT_PROJECT_STATS[cleanCode] || DEFAULT_PROJECT_STATS['VIZTR-882'];

  return (
    <main className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* TOP NOTICE */}
        <div className="p-4 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Verified Stakeholder Milestone View · {verifiedProject.code}
            </span>
          </div>

          <Link
            href="/app/client"
            className="text-xs font-medium text-[var(--vz-text-primary)] hover:text-[var(--vz-accent)] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <span>Open Full Client Portal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* MAIN PROJECT CARD */}
        <div className="p-6 sm:p-8 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--vz-border)] pb-6">
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-[var(--vz-accent)]">
                Commission Code {verifiedProject.code} · {verifiedProject.status.replace(/_/g, ' ')}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold font-display text-[var(--vz-text-primary)] text-balance">
                {verifiedProject.title}
              </h1>
              <p className="text-xs text-[var(--vz-text-secondary)]">
                Client: {verifiedProject.clientOrganization} · Token:{' '}
                <span className="font-mono text-[var(--vz-text-primary)]">{cleanCode}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openModelViewer('', verifiedProject.title)}
                className="px-3.5 py-2 rounded-lg bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] border border-[var(--vz-border)] text-xs font-medium text-[var(--vz-text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Box className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>3D WebXR View</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  openPanorama('/images/viztr/xr-virtual-tour.jpg', verifiedProject.title)
                }
                className="px-3.5 py-2 rounded-lg bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] border border-[var(--vz-border)] text-xs font-medium text-[var(--vz-text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>360° Node</span>
              </button>
            </div>
          </div>

          {/* PROJECT STATISTICS */}
          <ProjectStatsWidget
            stats={matchedStats}
            projectName={verifiedProject.title}
            projectId={verifiedProject.code}
            readOnly={true}
          />

          {/* 7-STAGE PIPELINE */}
          <div className="space-y-4 pt-6 border-t border-[var(--vz-border)]">
            <h2 className="text-sm font-display font-bold text-[var(--vz-text-primary)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>7-Stage Production Pipeline</span>
            </h2>
            <ProjectTracker initialProjectId={verifiedProject.code} />
          </div>

          {/* DELIVERABLE PREVIEWS */}
          <div className="pt-6 border-t border-[var(--vz-border)] space-y-4">
            <h3 className="text-sm font-display font-bold text-[var(--vz-text-primary)] flex items-center gap-2">
              <Download className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Available Milestone Previews</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
                    Stage 4 Approval Proofs
                  </p>
                  <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                    4 Stills · 3840x2160 JPEG
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => showToast('Opening milestone proof gallery...', 'info')}
                  className="px-3 py-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-accent)] cursor-pointer whitespace-nowrap"
                >
                  Inspect
                </button>
              </div>

              <div className="p-4 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
                    Interactive Spatial Scene
                  </p>
                  <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                    WebGL2 · Zero-Install Preview
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModelViewer('', verifiedProject.title)}
                  className="px-3 py-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-accent)] cursor-pointer whitespace-nowrap"
                >
                  Launch
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
