'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import {
  ScheduleMeetingDialog,
  formatLabel,
  projectStatusTone,
} from '@/components/dashboard/AdminProjectModals';
import { ExperienceShareDialog } from '@/components/dashboard/ExperienceShareDialog';
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionHeader,
  SkeletonBlock,
  StatusLabel,
  Surface,
  Textarea,
} from '@/components/ui';
import type { Experience, Project, RevisionApproval } from '@/lib/frontend/types';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  QrCode,
  Sparkles,
} from 'lucide-react';

const LOCAL_PROJECT_COVERS = [
  '/images/viztr/hero-pavilion.jpg',
  '/images/viztr/studio-exterior.jpg',
  '/images/viztr/studio-interior.jpg',
  '/images/viztr/studio-walkthrough.jpg',
];

const DELIVERY_STAGES = [
  'CAD Ingest',
  'Clay Framing',
  'Look-Dev',
  'Render & XR',
  'Client Review',
  'Sign-Off',
  'Published',
];

function getStageIndex(progress: number): number {
  if (progress >= 95) return 6;
  if (progress >= 82) return 5;
  if (progress >= 68) return 4;
  if (progress >= 52) return 3;
  if (progress >= 36) return 2;
  if (progress >= 18) return 1;
  return 0;
}

function ClientDashboardContent() {
  const searchParams = useSearchParams();
  const focusedProjectParam = searchParams?.get('project') || '';

  const {
    state,
    uiMode,
    setUiMode,
    activeProfile,
    submitApprovalDecision,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const [meetingOpen, setMeetingOpen] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState<RevisionApproval | null>(null);
  const [approvalComment, setApprovalComment] = useState('Signed off from Client Experience Portal.');
  const [approving, setApproving] = useState(false);
  const [shareContext, setShareContext] = useState<{
    project: Project;
    experience?: Experience | null;
  } | null>(null);

  const orderedProjects = useMemo(() => {
    if (!focusedProjectParam) return state.projects;
    const match = state.projects.find(
      (p) =>
        p.id === focusedProjectParam ||
        p.slug === focusedProjectParam ||
        p.code === focusedProjectParam
    );
    if (!match) return state.projects;
    return [match, ...state.projects.filter((p) => p.id !== match.id)];
  }, [state.projects, focusedProjectParam]);

  const pendingApprovals = useMemo(
    () =>
      state.approvals.filter(
        (a) => a.state === 'pending' || a.state === 'changes_requested'
      ),
    [state.approvals]
  );

  const liveExperiences = useMemo(
    () =>
      state.experiences.filter(
        (e) => e.status === 'published' || e.status === 'staging'
      ),
    [state.experiences]
  );

  const scheduledMeetings = useMemo(
    () => state.meetings.filter((m) => m.status === 'scheduled'),
    [state.meetings]
  );

  const copyAccessCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
    }
    showToast(`Copied Client Portal code ${code}.`, 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Tenant-Isolated Client & Experience Portal"
        title="Your Architectural Visualization Hub"
        description="Review photorealistic Studio renders, explore browser-native WebXR, WebAR, 360° Virtual Tours, and VizSplat scenes, and sign off on delivery milestones."
        meta={`${activeProfile.organization} · ${state.projects.length} Commissions`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setMeetingOpen(true)}>
              <Calendar className="w-3.5 h-3.5" />
              Book Review
            </Button>
            <Link href="/request-quote">
              <Button size="sm">
                New Commission
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      {/* KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/app/client/projects" className="block group">
          <Surface padding="sm" className="space-y-1.5 transition-colors group-hover:border-[var(--vz-accent)]">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Active Commissions</span>
              <FolderOpen className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {state.projects.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)]">
              Studio &amp; XR World engagements
            </div>
          </Surface>
        </Link>

        <Link href="/app/client/approvals" className="block group">
          <Surface padding="sm" className="space-y-1.5 transition-colors group-hover:border-[var(--vz-accent)]">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Pending Sign-Offs</span>
              <CheckCircle2 className="w-4 h-4 text-[var(--vz-warning)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {pendingApprovals.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)]">
              Synced live with Admin approvals
            </div>
          </Surface>
        </Link>

        <Link href="/app/client/projects?filter=ready" className="block group">
          <Surface padding="sm" className="space-y-1.5 transition-colors group-hover:border-[var(--vz-accent)]">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Ready XR Experiences</span>
              <Globe className="w-4 h-4 text-[var(--vz-success)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {liveExperiences.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)]">
              WebXR · WebAR · Tours · VizSplat
            </div>
          </Surface>
        </Link>

        <Link href="/app/client/meetings" className="block group">
          <Surface padding="sm" className="space-y-1.5 transition-colors group-hover:border-[var(--vz-accent)]">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Upcoming Reviews</span>
              <Calendar className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {scheduledMeetings.length}
            </div>
            <div className="text-xs text-[var(--vz-text-secondary)]">
              Co-walkthroughs &amp; sign-offs
            </div>
          </Surface>
        </Link>
      </div>

      {uiMode === 'error' ? (
        <ErrorState
          title="Unable to load Client Portal state"
          description="A simulated preview error is active. Click retry to restore your commissions and spatial deliverables."
          onRetry={() => setUiMode('ready')}
        />
      ) : uiMode === 'loading' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SkeletonBlock className="h-52" />
          <SkeletonBlock className="h-52" />
        </div>
      ) : orderedProjects.length === 0 ? (
        <EmptyState
          title="No assigned commissions yet"
          description="Once your VizTR commission is initialized, your render plates, XR walkthroughs, and approval gates will appear here."
          action={
            <Link href="/request-quote">
              <Button size="sm">Request Quote</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: ASSIGNED COMMISSIONS & PER-SERVICE LAUNCHERS (8 COLS) */}
          <div className="xl:col-span-8 space-y-5">
            <SectionHeader
              title="Assigned Commissions"
              description="Open any project workspace for 7-stage milestone tracking, 8K downloads, revision notes, and interactive XR viewers."
              actions={
                <Link
                  href="/app/client/projects"
                  className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1"
                >
                  <span>Table View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              }
            />

            <div className="space-y-4">
              {orderedProjects.map((project, idx) => {
                const projectExperiences = state.experiences.filter(
                  (e) => e.projectId === project.id
                );
                const primaryExperience =
                  projectExperiences.find((e) => e.status === 'published') ||
                  projectExperiences[0] ||
                  null;
                const stageIdx = getStageIndex(project.progressPercent);
                const coverSrc = LOCAL_PROJECT_COVERS[idx % LOCAL_PROJECT_COVERS.length];
                const isFocused = Boolean(
                  focusedProjectParam &&
                    (project.id === focusedProjectParam ||
                      project.slug === focusedProjectParam ||
                      project.code === focusedProjectParam)
                );

                return (
                  <motion.div
                    key={project.id}
                    whileHover={{ y: -4 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  >
                    <Surface
                      padding="none"
                      className={`overflow-hidden transition-shadow duration-200 hover:shadow-lg hover:border-[var(--vz-accent)]/50 ${
                        isFocused ? 'ring-1 ring-[var(--vz-accent)]' : ''
                      }`}
                    >
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      {/* Cover Thumbnail */}
                      <Link
                        href={`/app/client/projects/${encodeURIComponent(project.id)}`}
                        className="md:col-span-4 relative min-h-[180px] bg-[var(--vz-bg-elevated)] block group overflow-hidden"
                      >
                        <Image
                          src={coverSrc}
                          alt={project.title}
                          fill
                          referrerPolicy="no-referrer"
                          className="object-cover transition-transform duration-300 group-hover:scale-103"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white">
                          <span>{project.code}</span>
                          <span className="tabular-nums">{project.progressPercent}%</span>
                        </div>
                      </Link>

                      {/* Details & Per-Service Launchers */}
                      <div className="md:col-span-8 p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/app/client/projects/${encodeURIComponent(project.id)}`}
                              className="font-display text-lg font-semibold text-[var(--vz-text-primary)] hover:text-[var(--vz-accent)] transition-colors block truncate"
                            >
                              {project.title}
                            </Link>
                            <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                              {project.location} · {project.typology} · Target{' '}
                              <span className="font-mono">{project.targetLaunchDate}</span>
                            </div>
                          </div>
                          <StatusLabel
                            tone={projectStatusTone(project.status)}
                            label={formatLabel(project.status)}
                          />
                        </div>

                        {/* 7-Stage Pipeline Micro-Tracker */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                            <span>
                              Stage {stageIdx + 1} of 7 · {DELIVERY_STAGES[stageIdx]}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyAccessCode(project.clientAccessCode)}
                              className="inline-flex items-center gap-1 text-[var(--vz-accent)] hover:underline cursor-pointer"
                            >
                              <span>Code: {project.clientAccessCode}</span>
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="grid grid-cols-7 gap-1">
                            {DELIVERY_STAGES.map((stage, i) => (
                              <div
                                key={stage}
                                title={stage}
                                className={`h-1.5 rounded-full ${
                                  i <= stageIdx
                                    ? 'bg-[var(--vz-accent)]'
                                    : 'bg-[var(--vz-border)]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Direct Per-Service Launch Tabs */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/renders`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            Renders
                          </Link>
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/3d-view`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <Box className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            3D View
                          </Link>
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/webxr`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <Globe className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            WebXR
                          </Link>
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/webar`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <Layers className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            WebAR
                          </Link>
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/virtual-tour`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <Compass className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            Virtual Tour
                          </Link>
                          <Link
                            href={`/app/client/projects/${encodeURIComponent(project.id)}/vizsplat`}
                            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[var(--vz-radius-sm)] text-xs font-medium border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                            VizSplat
                          </Link>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setShareContext({ project, experience: primaryExperience })
                            }
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Share &amp; QR
                          </Button>
                        </div>
                      </div>
                    </div>
                    </Surface>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: APPROVALS + MEETINGS + UPDATES (4 COLS) */}
          <div className="xl:col-span-4 space-y-5">
            {/* Inline Client Approvals */}
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Action Required · Sign-Offs"
                actions={
                  orderedProjects[0] ? (
                    <Link
                      href={`/app/client/projects/${encodeURIComponent(orderedProjects[0].id)}/approvals`}
                      className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                    >
                      All gates
                    </Link>
                  ) : null
                }
              />

              {pendingApprovals.length === 0 ? (
                <p className="text-xs text-[var(--vz-text-tertiary)]">
                  All render plates and XR staging builds are currently signed off.
                </p>
              ) : (
                <div className="divide-y divide-[var(--vz-border)]">
                  {pendingApprovals.slice(0, 3).map((item) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                            {item.targetTitle}
                          </div>
                          <div className="text-[11px] text-[var(--vz-text-secondary)] mt-0.5 line-clamp-2">
                            {item.comment}
                          </div>
                        </div>
                        <StatusLabel
                          tone={item.state === 'changes_requested' ? 'danger' : 'warning'}
                          label={formatLabel(item.state)}
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/app/client/approvals/${encodeURIComponent(item.id)}`}
                        >
                          <Button size="sm" variant="ghost">
                            Review Notes
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setApprovalComment('Signed off from Client Experience Portal.');
                            setConfirmApproval(item);
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Surface>

            {/* Upcoming Reviews */}
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Upcoming Reviews"
                actions={
                  <Link
                    href="/app/client/meetings"
                    className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                  >
                    Manage
                  </Link>
                }
              />
              {scheduledMeetings.length === 0 ? (
                <p className="text-xs text-[var(--vz-text-tertiary)]">
                  No upcoming review calls scheduled.
                </p>
              ) : (
                <div className="divide-y divide-[var(--vz-border)]">
                  {scheduledMeetings.slice(0, 3).map((mtg) => (
                    <div key={mtg.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                        {mtg.title}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                        {mtg.scheduledFor} · {mtg.durationMinutes}m · {mtg.channel}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Surface>

            {/* Producer Activity */}
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Studio Activity"
                actions={
                  <Link
                    href="/app/client/messages"
                    className="text-xs font-mono text-[var(--vz-accent)] hover:underline"
                  >
                    Inbox
                  </Link>
                }
              />
              <div className="divide-y divide-[var(--vz-border)]">
                {state.auditEvents.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--vz-text-primary)] truncate">
                        {ev.actor}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)] shrink-0">
                        {new Date(ev.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--vz-text-secondary)]">
                      {ev.action} — {ev.target}
                    </p>
                  </div>
                ))}
              </div>
              <Link
                href="/app/client/messages"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-accent)] hover:underline pt-1"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Message production team
              </Link>
            </Surface>
          </div>
        </div>
      )}

      <ScheduleMeetingDialog open={meetingOpen} onClose={() => setMeetingOpen(false)} />

      <Dialog
        open={Boolean(confirmApproval)}
        onClose={() => !approving && setConfirmApproval(null)}
        title="Confirm Milestone Sign-Off"
        description={
          confirmApproval
            ? `Approve "${confirmApproval.targetTitle}" and lock this milestone in the VizTR production log.`
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={approving}
              onClick={() => setConfirmApproval(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={approving}
              onClick={async () => {
                if (!confirmApproval) return;
                setApproving(true);
                try {
                  await fetch('/api/projects/milestones/approve', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      approvalId: confirmApproval.id,
                      projectId: confirmApproval.projectId,
                      targetTitle: confirmApproval.targetTitle,
                      decision: 'approved',
                      note: approvalComment.trim() || 'Signed off from Client Experience Portal.',
                      approvedBy: activeProfile.name,
                    }),
                  });
                } catch {
                  // Local state update still proceeds
                } finally {
                  submitApprovalDecision(
                    confirmApproval.id,
                    'approved',
                    approvalComment.trim() || 'Signed off from Client Experience Portal.',
                    activeProfile.name
                  );
                  showToast(`Approved "${confirmApproval.targetTitle}".`, 'success');
                  setApproving(false);
                  setConfirmApproval(null);
                }
              }}
            >
              <Check className="w-3.5 h-3.5" />
              {approving ? 'Approving…' : 'Confirm Sign-Off'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="text-xs text-[var(--vz-text-secondary)]">
            Add an optional sign-off note for the studio &amp; spatial engineering team:
          </div>
          <Textarea
            value={approvalComment}
            onChange={(e) => setApprovalComment(e.target.value)}
            rows={3}
            placeholder="Sign-off confirmation note..."
          />
        </div>
      </Dialog>

      {shareContext && (
        <ExperienceShareDialog
          open={Boolean(shareContext)}
          onClose={() => setShareContext(null)}
          project={shareContext.project}
          experience={shareContext.experience}
        />
      )}
    </div>
  );
}

export default function ClientDashboard() {
  return (
    <RoleLayout role="client">
      <Suspense fallback={<SkeletonBlock className="h-64" />}>
        <ClientDashboardContent />
      </Suspense>
    </RoleLayout>
  );
}
