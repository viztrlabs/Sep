'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { mockTrackedProjects, ALL_STAGES, TrackedProject } from '@/data/projects-tracking';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import type { Project } from '@/lib/frontend/types';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  Clock,
  FileText,
  Download,
  Eye,
  AlertCircle,
  Layers,
  ArrowUpRight,
} from 'lucide-react';

interface ProjectTrackerProps {
  initialProjectId?: string;
}

function mapWorkspaceProjectToTracked(project: Project, deliverablesCount: number): TrackedProject {
  const stageIdx = Math.max(1, Math.min(7, Math.round((project.progressPercent / 100) * 7) || 1));
  const statusMap: Record<Project['status'], TrackedProject['status']> = {
    scoping: 'In Production',
    active: 'In Production',
    review: 'Client Review',
    published: 'Completed',
    archived: 'Completed',
  };

  return {
    id: project.code,
    accessCode: project.clientAccessCode,
    name: project.title,
    clientName: project.clientOrganization,
    serviceCategory: project.services.map((s) => s.title).join(' · ') || project.typology,
    currentStage: stageIdx,
    progressPercentage: project.progressPercent,
    status: statusMap[project.status] || 'In Production',
    targetCompletion: project.targetLaunchDate,
    stages: ALL_STAGES.map((stg, idx) => {
      const milestone = project.milestones[idx];
      let status: 'completed' | 'in-progress' | 'pending' = 'pending';
      if (stg.stage < stageIdx) status = 'completed';
      else if (stg.stage === stageIdx) status = stageIdx === 7 ? 'completed' : 'in-progress';

      return {
        stage: stg.stage,
        name: milestone?.title || stg.name,
        status,
        date: milestone?.dueDate || (status === 'completed' ? 'Completed' : undefined),
        description: milestone
          ? `Lead: ${milestone.owner} · ${stg.desc}`
          : stg.desc,
        deliverables:
          stg.stage === stageIdx && deliverablesCount > 0
            ? [
                {
                  name: `${project.title} — Current Review Package`,
                  size: `${deliverablesCount} ${deliverablesCount === 1 ? 'file' : 'files'}`,
                  previewUrl: project.heroImage,
                },
              ]
            : undefined,
      };
    }),
  };
}

export default function ProjectTracker({ initialProjectId }: ProjectTrackerProps = {}) {
  const { showToast, openLightbox, dispatchAlert } = useAppStore();
  const { state } = useFrontendData();

  const workspaceTrackedList = useMemo(() => {
    return state.projects.map((p) => {
      const count = state.deliverables.filter((d) => d.projectId === p.id).length;
      return {
        workspaceProject: p,
        tracked: mapWorkspaceProjectToTracked(p, count),
      };
    });
  }, [state.projects, state.deliverables]);

  const findByQuery = (queryId: string, queryCode?: string) => {
    const cleanId = queryId.trim().toUpperCase();
    const cleanCode = (queryCode || '').trim().toUpperCase();

    const wsMatch = workspaceTrackedList.find(({ workspaceProject, tracked }) => {
      const idMatch =
        tracked.id.toUpperCase() === cleanId ||
        workspaceProject.clientAccessCode.toUpperCase() === cleanId ||
        workspaceProject.slug.toUpperCase() === cleanId;
      if (!idMatch) return false;
      if (!cleanCode) return true;
      return (
        tracked.accessCode.toUpperCase() === cleanCode ||
        tracked.id.toUpperCase() === cleanCode
      );
    });
    if (wsMatch) {
      return {
        tracked: JSON.parse(JSON.stringify(wsMatch.tracked)) as TrackedProject,
        workspaceProjectId: wsMatch.workspaceProject.id,
      };
    }

    const legacyMatch = mockTrackedProjects.find((p) => {
      const idMatch = p.id.toUpperCase() === cleanId || p.accessCode.toUpperCase() === cleanId;
      if (!idMatch) return false;
      if (!cleanCode) return true;
      return p.accessCode.toUpperCase() === cleanCode;
    });
    if (legacyMatch) {
      return {
        tracked: JSON.parse(JSON.stringify(legacyMatch)) as TrackedProject,
        workspaceProjectId: null,
      };
    }

    return null;
  };

  const initialMatch = useMemo(() => {
    if (!initialProjectId) return null;
    return findByQuery(initialProjectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProjectId]);

  const [projectIdInput, setProjectIdInput] = useState(
    initialMatch?.tracked.id || initialProjectId || ''
  );
  const [accessCodeInput, setAccessCodeInput] = useState(initialMatch?.tracked.accessCode || '');
  const [activeProject, setActiveProject] = useState<TrackedProject | null>(
    initialMatch?.tracked || null
  );
  const [matchedWorkspaceId, setMatchedWorkspaceId] = useState<string | null>(
    initialMatch?.workspaceProjectId || null
  );
  const [error, setError] = useState('');

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const result = findByQuery(projectIdInput, accessCodeInput);
    if (result) {
      setActiveProject(result.tracked);
      setMatchedWorkspaceId(result.workspaceProjectId);
      setProjectIdInput(result.tracked.id);
      setAccessCodeInput(result.tracked.accessCode);
      showToast(`Commission loaded: ${result.tracked.name}`, 'success');
    } else {
      setActiveProject(null);
      setMatchedWorkspaceId(null);
      setError(
        'Project ID or Access Code not recognized. Verify your credentials or select a sample commission below.'
      );
      showToast('Project credentials not found.', 'error');
    }
  };

  const loadSample = (id: string, code: string) => {
    setProjectIdInput(id);
    setAccessCodeInput(code);
    const result = findByQuery(id, code);
    if (result) {
      setActiveProject(result.tracked);
      setMatchedWorkspaceId(result.workspaceProjectId);
      setError('');
      showToast(`Loaded sample commission: ${result.tracked.name}`, 'info');
    }
  };

  const setProjectStage = (targetStage: number) => {
    if (!activeProject) return;
    const clampedStage = Math.max(1, Math.min(7, targetStage));
    const newProgress = Math.round((clampedStage / 7) * 100);

    let newStatus: TrackedProject['status'] = 'In Production';
    if (clampedStage === 4) newStatus = 'Client Review';
    else if (clampedStage === 5) newStatus = 'Revisions';
    else if (clampedStage === 7) newStatus = 'Completed';

    const updatedStages = ALL_STAGES.map((stg) => {
      const existing = activeProject.stages.find((s) => s.stage === stg.stage);
      let status: 'completed' | 'in-progress' | 'pending' = 'pending';
      if (stg.stage < clampedStage) status = 'completed';
      else if (stg.stage === clampedStage) status = clampedStage === 7 ? 'completed' : 'in-progress';

      return {
        stage: stg.stage,
        name: existing?.name || stg.name,
        status,
        date:
          existing?.date ||
          (status === 'completed' || status === 'in-progress' ? 'Updated today' : undefined),
        description: existing?.description || stg.desc,
        deliverables: existing?.deliverables,
      };
    });

    setActiveProject({
      ...activeProject,
      currentStage: clampedStage,
      progressPercentage: newProgress,
      status: newStatus,
      stages: updatedStages,
    });

    const stageInfo = ALL_STAGES[clampedStage - 1];
    dispatchAlert({
      title: clampedStage === 7 ? 'Master Deliverables Ready' : 'Milestone Updated',
      message: `${activeProject.name} (${activeProject.id}) is now at Stage ${clampedStage}: ${stageInfo.name} (${newProgress}%).`,
      type: clampedStage === 7 ? 'milestone_ready' : 'status_change',
      projectId: activeProject.id,
      projectName: activeProject.name,
      actionUrl: '/app/client',
    });
  };

  const inputClass =
    'w-full px-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm font-mono text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <div id="project-tracker-component" className="w-full max-w-5xl mx-auto space-y-6">
      {/* LOOKUP CARD */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[var(--vz-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--vz-text-primary)]">
                Commission Milestone Lookup
              </h2>
              <p className="text-xs text-[var(--vz-text-secondary)]">
                Enter your Project ID or Client Access Code to inspect live production stages.
              </p>
            </div>
          </div>
          <Link
            href="/client-access"
            className="text-xs font-semibold text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Open Full Client Portal</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <form onSubmit={handleTrack} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tracker-project-id"
                className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
              >
                Project ID or Access Code *
              </label>
              <input
                type="text"
                required
                id="tracker-project-id"
                placeholder="e.g. OBS-2026 or VIZTR-DEMO"
                value={projectIdInput}
                onChange={(e) => setProjectIdInput(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="tracker-access-code"
                className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
              >
                Access Key (Optional for Preview Codes)
              </label>
              <input
                type="text"
                id="tracker-access-code"
                placeholder="e.g. OBS-2026 or DEMO-2026"
                value={accessCodeInput}
                onChange={(e) => setAccessCodeInput(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            id="tracker-submit-btn"
            className="w-full py-3.5 px-5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>Inspect Commission Progress</span>
          </button>
        </form>

        {/* SAMPLE PRESETS */}
        <div className="pt-4 border-t border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
            Sample Commissions:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {state.projects.slice(0, 3).map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => loadSample(proj.clientAccessCode, proj.clientAccessCode)}
                className="px-3 py-1.5 rounded-md bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-mono text-[var(--vz-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {proj.clientAccessCode} · {proj.progressPercent}%
              </button>
            ))}
            <button
              type="button"
              onClick={() => loadSample('VIZTR-DEMO', 'DEMO-2026')}
              className="px-3 py-1.5 rounded-md bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-mono text-[var(--vz-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              VIZTR-DEMO · Stage 4
            </button>
          </div>
        </div>
      </div>

      {/* TRACKED DETAILS & TIMELINE */}
      <AnimatePresence mode="wait">
        {activeProject && (
          <motion.div
            key={activeProject.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {/* SUMMARY HEADER */}
            <div className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[var(--vz-border)]">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
                    <span className="text-[var(--vz-accent)] font-semibold">{activeProject.id}</span>
                    <span className="text-[var(--vz-text-tertiary)]" aria-hidden="true">·</span>
                    <span className="text-[var(--vz-text-primary)] font-semibold">
                      {activeProject.status}
                    </span>
                    <span className="text-[var(--vz-text-tertiary)]" aria-hidden="true">·</span>
                    <span className="text-[var(--vz-text-secondary)]">
                      {activeProject.serviceCategory}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
                    {activeProject.name}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--vz-text-secondary)]">
                    <span>
                      Client:{' '}
                      <strong className="text-[var(--vz-text-primary)]">
                        {activeProject.clientName}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Target Delivery:{' '}
                      <strong className="text-[var(--vz-text-primary)] font-mono">
                        {activeProject.targetCompletion}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-xs text-[var(--vz-text-tertiary)]">Progress</div>
                    <div className="font-mono text-2xl font-bold text-[var(--vz-accent)] tabular-nums">
                      {activeProject.progressPercentage}%
                    </div>
                  </div>
                  <div className="px-3.5 py-2 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-center font-mono">
                    <div className="text-[10px] text-[var(--vz-text-tertiary)]">STAGE</div>
                    <div className="text-sm font-bold text-[var(--vz-text-primary)] tabular-nums">
                      {activeProject.currentStage}/7
                    </div>
                  </div>
                </div>
              </div>

              {/* PROGRESS BAR */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                    <span>7-Stage Production Pipeline</span>
                  </span>
                  <span className="text-[var(--vz-accent)] font-semibold">
                    Stage {activeProject.currentStage}:{' '}
                    {ALL_STAGES[activeProject.currentStage - 1]?.name}
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] overflow-hidden">
                  <motion.div
                    className="h-full bg-[var(--vz-accent)] rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${activeProject.progressPercentage}%` }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>

              {/* INTERACTIVE STAGE PREVIEW & WORKSPACE LINK */}
              <div className="pt-4 border-t border-[var(--vz-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-mono text-[var(--vz-text-tertiary)] mr-1">
                    Preview stage:
                  </span>
                  {ALL_STAGES.map((s) => (
                    <button
                      key={s.stage}
                      type="button"
                      onClick={() => setProjectStage(s.stage)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-mono whitespace-nowrap transition-colors cursor-pointer border ${
                        activeProject.currentStage === s.stage
                          ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)] font-semibold'
                          : s.stage < activeProject.currentStage
                          ? 'bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] border-[var(--vz-border)] hover:border-[var(--vz-accent)]'
                          : 'bg-[var(--vz-bg-canvas)] text-[var(--vz-text-tertiary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
                      }`}
                    >
                      {s.stage}. {s.name}
                    </button>
                  ))}
                </div>

                <Link
                  href={
                    matchedWorkspaceId
                      ? `/client-access?code=${encodeURIComponent(activeProject.accessCode)}`
                      : '/client-access'
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open Client Workspace</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* 7-STAGE TIMELINE */}
            <div className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-5">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                  Production Milestones · 7 Stages
                </h4>
                <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                  Milestone History
                </span>
              </div>

              <div className="relative pl-7 space-y-4 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-[var(--vz-border)]">
                {ALL_STAGES.map((stg) => {
                  const stageData = activeProject.stages.find((s) => s.stage === stg.stage);
                  const isCompleted = stageData?.status === 'completed';
                  const isInProgress = stageData?.status === 'in-progress';

                  return (
                    <div key={stg.stage} className="relative">
                      <div
                        className={`absolute -left-7 top-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold ${
                          isCompleted
                            ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                            : isInProgress
                            ? 'bg-[var(--vz-bg-canvas)] border-2 border-[var(--vz-accent)] text-[var(--vz-accent)]'
                            : 'bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-[var(--vz-text-tertiary)]'
                        }`}
                      >
                        {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : stg.stage}
                      </div>

                      <div
                        className={`p-5 rounded-xl border transition-colors ${
                          isInProgress
                            ? 'bg-[var(--vz-bg-canvas)] border-[var(--vz-accent)]'
                            : 'bg-[var(--vz-bg-canvas)]/70 border-[var(--vz-border)]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-1.5">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <h5 className="text-sm font-semibold text-[var(--vz-text-primary)]">
                              Stage {stg.stage}: {stageData?.name || stg.name}
                            </h5>
                            <span
                              className={`text-xs font-mono ${
                                isInProgress
                                  ? 'text-[var(--vz-accent)] font-semibold'
                                  : isCompleted
                                  ? 'text-[var(--vz-text-secondary)]'
                                  : 'text-[var(--vz-text-tertiary)]'
                              }`}
                            >
                              · {isInProgress ? 'In Progress' : isCompleted ? 'Completed' : 'Upcoming'}
                            </span>
                          </div>
                          {stageData?.date && (
                            <span className="text-xs font-mono text-[var(--vz-text-tertiary)] inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {stageData.date}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                          {stageData?.description || stg.desc}
                        </p>

                        {stageData?.deliverables && stageData.deliverables.length > 0 && (
                          <div className="mt-4 pt-3.5 border-t border-[var(--vz-border)] space-y-2.5">
                            <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                              Attached Proofs ({stageData.deliverables.length})
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {stageData.deliverables.map((deliv, dIdx) => (
                                <div
                                  key={dIdx}
                                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                                    <span className="truncate text-[var(--vz-text-primary)] font-medium">
                                      {deliv.name}
                                    </span>
                                    <span className="text-[11px] text-[var(--vz-text-tertiary)] font-mono shrink-0">
                                      {deliv.size}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                    {deliv.previewUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openLightbox([
                                            {
                                              url: deliv.previewUrl!,
                                              title: deliv.name,
                                              type: 'image',
                                            },
                                          ])
                                        }
                                        className="p-1.5 rounded-md border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-[var(--vz-text-primary)] transition-colors cursor-pointer"
                                        title="Quick View Proof"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        showToast(`Preparing download for ${deliv.name}`, 'info')
                                      }
                                      className="p-1.5 rounded-md bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:bg-[var(--vz-accent-hover)] transition-colors cursor-pointer"
                                      title="Download Proof"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
