'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import {
  formatLabel,
  ProjectInspectorDrawer,
  projectStatusTone,
} from '@/components/dashboard/AdminProjectModals';
import { ExperienceConfigDrawer } from '@/components/dashboard/ExperienceConfigDrawer';
import {
  Button,
  Dialog,
  ErrorState,
  Input,
  PageHeader,
  Select,
  StatusLabel,
  Surface,
  TableSkeleton,
} from '@/components/ui';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Clock,
  Compass,
  FolderOpen,
  Globe,
  HardDrive,
  Layers,
  Plus,
  Rocket,
  Sliders,
  Sparkles,
} from 'lucide-react';

export default function UserStudioQueuePage() {
  const { state, activeProfile, uiMode, setUiMode, logHours } = useFrontendData();
  const { showToast } = useAppStore();

  const [inspectedProjectId, setInspectedProjectId] = useState<string | null>(null);
  const [selectedExperienceId, setSelectedExperienceId] = useState<string | null>(null);
  const [logDialogOpen, setLogDialogOpen] = useState(false);

  // Quick Log Hours dialog fields
  const [logProjectId, setLogProjectId] = useState(state.projects[0]?.id || '');
  const [logHoursVal, setLogHoursVal] = useState('3.5');
  const [logSummary, setLogSummary] = useState('');

  const totalLoggedHours = useMemo(
    () => state.timeLogs.reduce((acc, entry) => acc + entry.hours, 0),
    [state.timeLogs]
  );

  const masterAssetsCount = useMemo(
    () => state.assets.filter((a) => a.classification === 'original_master').length,
    [state.assets]
  );

  const handleLogHoursSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Number(logHoursVal);
    if (!logProjectId || !hrs || hrs <= 0 || !logSummary.trim()) {
      showToast('Select a commission, enter valid hours, and add a brief summary.', 'error');
      return;
    }
    logHours({
      projectId: logProjectId,
      memberName: activeProfile.name,
      role: activeProfile.title || 'Spatial Artist',
      hours: hrs,
      date: new Date().toISOString().slice(0, 10),
      summary: logSummary.trim(),
    });
    setLogSummary('');
    setLogDialogOpen(false);
    showToast(`Logged ${hrs}h to production timesheet.`, 'success');
  };

  const authoringTools = [
    {
      label: 'Spatial Experience Builder',
      desc: 'Configure cameras, hotspots & publish snapshots',
      href: '/app/builder',
      icon: Layers,
    },
    {
      label: 'PlayCanvas 3D Editor',
      desc: 'Interactive WebXR scene & EngineBridge editor',
      href: `/editor/${encodeURIComponent(state.projects[0]?.id || 'proj-obsidian-pavilion')}`,
      icon: Box,
    },
    {
      label: 'SuperSplat / VizSplat Studio',
      desc: 'Gaussian Splat cleanup & PLY / SPZ publishing',
      href: '/creator/supersplat',
      icon: Sparkles,
    },
    {
      label: '360° Tour Builder',
      desc: 'Marzipano & Pano2VR tour authoring suite',
      href: '/xr-world/virtual-tour/tour-builder',
      icon: Compass,
    },
    {
      label: 'Creator 3D Scene Studio',
      desc: 'GLB / GLTF lighting & material review',
      href: '/creator/3d-editor',
      icon: Globe,
    },
  ];

  return (
    <RoleLayout role="editor">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Creator & Production Queue"
          title="Studio Queue"
          description="Track assigned Studio and XR World commissions, launch preserved spatial editors, configure Experience snapshots, and log production hours."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => setLogDialogOpen(true)}>
                <Clock className="w-3.5 h-3.5" />
                Log Hours
              </Button>
              <Link href="/app/user/projects/new">
                <Button size="sm">
                  <Plus className="w-3.5 h-3.5" />
                  New Commission
                </Button>
              </Link>
            </>
          }
        />

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Assigned Commissions</span>
              <FolderOpen className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {state.projects.length}
            </div>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              Active Studio &amp; XR World queue
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Original Masters</span>
              <HardDrive className="w-4 h-4 text-[var(--vz-text-secondary)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {masterAssetsCount}
            </div>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              {state.assets.length} total tracked assets
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>XR Experiences</span>
              <Rocket className="w-4 h-4 text-[var(--vz-success)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {state.experiences.length}
            </div>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              {state.experiences.filter((e) => e.status === 'published').length} published live
            </div>
          </Surface>

          <Surface padding="sm" className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
              <span>Logged Hours</span>
              <Clock className="w-4 h-4 text-[var(--vz-accent)]" />
            </div>
            <div className="text-2xl font-display font-semibold font-mono tabular-nums">
              {totalLoggedHours.toFixed(1)}h
            </div>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              {state.timeLogs.length} studio entries
            </div>
          </Surface>
        </div>

        {uiMode === 'loading' ? (
          <TableSkeleton rows={5} />
        ) : uiMode === 'error' ? (
          <ErrorState
            title="Production queue temporarily unavailable"
            description="Simulated error state active. Retry to restore assigned commissions and time logs."
            onRetry={() => setUiMode('ready')}
          />
        ) : (
          <>
            {/* Authoring Launchers + Assigned Commissions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Surface padding="md" className="lg:col-span-4 space-y-3 h-fit">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[var(--vz-text-tertiary)]">
                    Authoring Launchers
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--vz-accent)]">Preserved</span>
                </div>

                <div className="space-y-2.5">
                  {authoringTools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <Link
                        key={tool.href}
                        href={tool.href}
                        className="flex items-center justify-between gap-3 p-3 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--vz-text-primary)] truncate">
                              {tool.label}
                            </div>
                            <div className="text-[11px] text-[var(--vz-text-tertiary)] truncate">
                              {tool.desc}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[var(--vz-text-tertiary)] shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </Surface>

              <Surface padding="none" className="lg:col-span-8 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--vz-border)]">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[var(--vz-text-primary)]">
                      Assigned Commissions
                    </h2>
                    <p className="text-xs text-[var(--vz-text-tertiary)] mt-0.5">
                      Select any commission to inspect Project Services or jump straight to Spatial Builder.
                    </p>
                  </div>
                  <Link
                    href="/app/user/projects"
                    className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    All Projects
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-[var(--vz-border)]">
                  {state.projects.map((project) => (
                    <motion.div
                      key={project.id}
                      whileHover={{ y: -2 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      onClick={() => setInspectedProjectId(project.id)}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-[var(--vz-bg-canvas)]/70 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] text-[var(--vz-accent)]">
                            {project.code}
                          </span>
                          <span className="font-medium text-sm text-[var(--vz-text-primary)] truncate">
                            {project.title}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--vz-text-tertiary)] truncate">
                          {project.clientOrganization} · {project.services.length} services · Due{' '}
                          {project.targetLaunchDate}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="w-24">
                          <div className="flex justify-between text-[11px] font-mono tabular-nums text-[var(--vz-text-tertiary)] mb-1">
                            <span>Progress</span>
                            <span>{project.progressPercent}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--vz-border)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--vz-accent)] rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, project.progressPercent))}%`,
                              }}
                            />
                          </div>
                        </div>

                        <StatusLabel
                          tone={projectStatusTone(project.status)}
                          label={formatLabel(project.status)}
                        />

                        <Link
                          href={`/app/builder?project=${encodeURIComponent(project.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-0.5"
                        >
                          Builder
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </Surface>
            </div>

            {/* Bottom Row: Recent Experience Builds + Recent Time Logs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Surface padding="none" className="lg:col-span-7 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--vz-border)]">
                  <h2 className="font-display text-sm font-semibold text-[var(--vz-text-primary)]">
                    Active Experience Configurations
                  </h2>
                  <Link
                    href="/app/builder"
                    className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1"
                  >
                    Open Builder
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="divide-y divide-[var(--vz-border)]">
                  {state.experiences.slice(0, 5).map((exp) => (
                    <div
                      key={exp.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--vz-text-primary)] truncate">
                          {exp.title}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          {exp.serviceKey} · {exp.engine} · {exp.config.hotspots.length} hotspots
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusLabel
                          tone={
                            exp.status === 'published'
                              ? 'success'
                              : exp.status === 'staging'
                              ? 'warning'
                              : 'neutral'
                          }
                          label={formatLabel(exp.status)}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setSelectedExperienceId(exp.id)}
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          Config
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Surface>

              <Surface padding="none" className="lg:col-span-5 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--vz-border)]">
                  <h2 className="font-display text-sm font-semibold text-[var(--vz-text-primary)]">
                    Recent Studio Time Logs
                  </h2>
                  <Button size="sm" variant="secondary" onClick={() => setLogDialogOpen(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Log
                  </Button>
                </div>
                <div className="divide-y divide-[var(--vz-border)]">
                  {state.timeLogs.slice(0, 6).map((entry) => {
                    const proj = state.projects.find((p) => p.id === entry.projectId);
                    return (
                      <div
                        key={entry.id}
                        className="px-5 py-3 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--vz-text-primary)] truncate">
                            {entry.summary}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                            {entry.memberName} · {proj?.code || entry.projectId} · {entry.date}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vz-accent)] shrink-0">
                          {entry.hours}h
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Surface>
            </div>
          </>
        )}
      </div>

      {/* Drawers & Log Hours Dialog */}
      <ProjectInspectorDrawer
        projectId={inspectedProjectId}
        onClose={() => setInspectedProjectId(null)}
      />

      <ExperienceConfigDrawer
        experienceId={selectedExperienceId}
        onClose={() => setSelectedExperienceId(null)}
      />

      <Dialog
        open={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        title="Log Production Hours"
        description="Record hours against an assigned Studio or XR World commission."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setLogDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="studio-log-hours-form">
              <Clock className="w-3.5 h-3.5" />
              Save Entry
            </Button>
          </>
        }
      >
        <form id="studio-log-hours-form" onSubmit={handleLogHoursSubmit} className="space-y-4">
          <Select
            id="log-project"
            label="Commission"
            value={logProjectId}
            onChange={(e) => setLogProjectId(e.target.value)}
            options={state.projects.map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.title}`,
            }))}
          />
          <Input
            id="log-hours"
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            label="Hours Spent"
            value={logHoursVal}
            onChange={(e) => setLogHoursVal(e.target.value)}
          />
          <Input
            id="log-summary"
            label="Work Summary"
            required
            placeholder="e.g. Calibrated twilight lighting & PlayCanvas WebXR hotspot markers"
            value={logSummary}
            onChange={(e) => setLogSummary(e.target.value)}
          />
        </form>
      </Dialog>
    </RoleLayout>
  );
}
