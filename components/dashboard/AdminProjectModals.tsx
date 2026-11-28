'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { CANONICAL_SERVICES_CATALOG } from '@/lib/frontend/mock-seed';
import type {
  CanonicalServiceKey,
  MeetingRecord,
  Project,
  ProjectStatus,
  ServiceDeliveryStatus,
} from '@/lib/frontend/types';
import {
  Button,
  Dialog,
  Drawer,
  Input,
  Select,
  StatusLabel,
  Surface,
  Textarea,
  type StatusTone,
} from '@/components/ui';
import {
  ArrowUpRight,
  Clock,
  Copy,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';

export function projectStatusTone(status: ProjectStatus): StatusTone {
  switch (status) {
    case 'published':
      return 'success';
    case 'in_production':
      return 'info';
    case 'client_review':
      return 'warning';
    case 'discovery':
    case 'draft':
    case 'archived':
    default:
      return 'neutral';
  }
}

export function serviceStatusTone(status: ServiceDeliveryStatus): StatusTone {
  switch (status) {
    case 'delivered':
    case 'approved':
      return 'success';
    case 'in_progress':
      return 'info';
    case 'review':
      return 'warning';
    case 'planned':
    default:
      return 'neutral';
  }
}

export function formatLabel(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* -------------------------------------------------------------------------- */
/*                            CreateProjectDialog                             */
/* -------------------------------------------------------------------------- */

export function CreateProjectDialog({
  open,
  onClose,
  initialValues,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  initialValues?: {
    title?: string;
    clientOrganization?: string;
    clientContactName?: string;
    clientContactEmail?: string;
    typology?: string;
    services?: CanonicalServiceKey[];
    summary?: string;
  };
  onCreated?: (project: Project) => void;
}) {
  const { createProject } = useFrontendData();
  const { showToast } = useAppStore();

  const [title, setTitle] = useState(initialValues?.title || '');
  const [clientOrganization, setClientOrganization] = useState(
    initialValues?.clientOrganization || ''
  );
  const [clientContactName, setClientContactName] = useState(
    initialValues?.clientContactName || ''
  );
  const [clientContactEmail, setClientContactEmail] = useState(
    initialValues?.clientContactEmail || ''
  );
  const [location, setLocation] = useState('London, UK');
  const [typology, setTypology] = useState(initialValues?.typology || 'Mixed-Use Tower');
  const [budgetUsd, setBudgetUsd] = useState('42000');
  const [allocatedHours, setAllocatedHours] = useState('160');
  const [targetLaunchDate, setTargetLaunchDate] = useState('2027-02-15');
  const [summary, setSummary] = useState(initialValues?.summary || '');
  const [selectedServices, setSelectedServices] = useState<CanonicalServiceKey[]>(
    initialValues?.services?.length ? initialValues.services : ['still-renders', 'webxr']
  );

  const studioCatalog = CANONICAL_SERVICES_CATALOG.filter((s) => s.pillar === 'studio');
  const xrCatalog = CANONICAL_SERVICES_CATALOG.filter((s) => s.pillar === 'xr-world');

  const toggleService = (key: CanonicalServiceKey) => {
    setSelectedServices((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientOrganization.trim()) {
      showToast('Project title and client organization are required.', 'error');
      return;
    }

    const created = createProject({
      title: title.trim(),
      clientOrganization: clientOrganization.trim(),
      clientContactName: clientContactName.trim() || 'Client Director',
      clientContactEmail: clientContactEmail.trim() || 'client@organization.com',
      location: location.trim() || 'Global',
      typology: typology.trim() || 'Architectural Development',
      budgetUsd: Math.max(1000, Number(budgetUsd) || 25000),
      allocatedHours: Math.max(10, Number(allocatedHours) || 120),
      targetLaunchDate: targetLaunchDate || '2027-02-15',
      summary:
        summary.trim() ||
        `Commission scoped across ${selectedServices.length} VizTR Studio & XR World services.`,
      initialServices: selectedServices,
    });

    showToast(
      `Created "${created.title}" (${created.code}) with access code ${created.clientAccessCode}.`,
      'success'
    );
    onCreated?.(created);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create VizTR Commission"
      description="Initialize a Project record with scoped Studio and XR World services, milestones, and a Client Portal access code."
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" form="create-project-form">
            <Plus className="w-3.5 h-3.5" />
            Create Commission
          </Button>
        </>
      }
    >
      <form id="create-project-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            id="proj-title"
            label="Project Title"
            required
            placeholder="e.g. Meridian Harbour Residences"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            id="proj-org"
            label="Client Organization"
            required
            placeholder="e.g. Meridian Property Group"
            value={clientOrganization}
            onChange={(e) => setClientOrganization(e.target.value)}
          />
          <Input
            id="proj-contact"
            label="Client Contact Name"
            placeholder="e.g. Sofia Chen"
            value={clientContactName}
            onChange={(e) => setClientContactName(e.target.value)}
          />
          <Input
            id="proj-email"
            type="email"
            label="Client Contact Email"
            placeholder="s.chen@meridian.com"
            value={clientContactEmail}
            onChange={(e) => setClientContactEmail(e.target.value)}
          />
          <Input
            id="proj-location"
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Input
            id="proj-typology"
            label="Architectural Typology"
            value={typology}
            onChange={(e) => setTypology(e.target.value)}
          />
          <Input
            id="proj-budget"
            type="number"
            min={1000}
            step={500}
            label="Contract Budget (USD)"
            value={budgetUsd}
            onChange={(e) => setBudgetUsd(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="proj-hours"
              type="number"
              min={10}
              label="Hours Budget"
              value={allocatedHours}
              onChange={(e) => setAllocatedHours(e.target.value)}
            />
            <Input
              id="proj-launch"
              type="date"
              label="Target Delivery"
              value={targetLaunchDate}
              onChange={(e) => setTargetLaunchDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="text-xs font-medium text-[var(--vz-text-secondary)]">
            Attached Canonical Services ({selectedServices.length} selected)
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              VizTR Studio · 2 Services
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {studioCatalog.map((svc) => {
                const active = selectedServices.includes(svc.key);
                return (
                  <button
                    key={svc.key}
                    type="button"
                    onClick={() => toggleService(svc.key)}
                    className={`p-3 rounded-[var(--vz-radius-md)] border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)]'
                        : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                      {svc.title}
                    </div>
                    <div className="text-[11px] text-[var(--vz-text-tertiary)] mt-0.5">
                      {svc.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              VizTR XR World · 5 Services
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {xrCatalog.map((svc) => {
                const active = selectedServices.includes(svc.key);
                return (
                  <button
                    key={svc.key}
                    type="button"
                    onClick={() => toggleService(svc.key)}
                    className={`p-3 rounded-[var(--vz-radius-md)] border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)]'
                        : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-border-strong)]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                      {svc.shortTitle}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5 truncate">
                      {svc.defaultEngine}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Textarea
          id="proj-summary"
          label="Production Scope Summary"
          placeholder="Outline camera angles, material priorities, or interactive spatial requirements..."
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
      </form>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/*                           ProjectInspectorDrawer                           */
/* -------------------------------------------------------------------------- */

export function ProjectInspectorDrawer({
  projectId,
  onClose,
}: {
  projectId: string | null;
  onClose: () => void;
}) {
  const {
    state,
    updateProjectStatus,
    attachProjectService,
    updateProjectServiceStatus,
    logHours,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const project = useMemo(
    () => (projectId ? state.projects.find((p) => p.id === projectId) || null : null),
    [projectId, state.projects]
  );

  const [newServiceKey, setNewServiceKey] = useState<CanonicalServiceKey>('webar');
  const [leadArtist, setLeadArtist] = useState('Kenji Takahashi');
  const [targetDate, setTargetDate] = useState('2027-01-20');
  const [logMember, setLogMember] = useState('Elena Rostova');
  const [logHoursVal, setLogHoursVal] = useState('4');
  const [logSummary, setLogSummary] = useState('');

  if (!project) return null;

  const projectExperiences = state.experiences.filter((exp) => exp.projectId === project.id);
  const projectLogs = state.timeLogs.filter((t) => t.projectId === project.id).slice(0, 4);
  const unattachedServices = CANONICAL_SERVICES_CATALOG.filter(
    (svc) => !project.services.some((ps) => ps.serviceKey === svc.key)
  );

  const handleCopyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(project.clientAccessCode);
    }
    showToast(`Copied Client Access Code ${project.clientAccessCode}`, 'info');
  };

  const handleAttachService = (e: React.FormEvent) => {
    e.preventDefault();
    const svcToAdd =
      unattachedServices.find((s) => s.key === newServiceKey)?.key || unattachedServices[0]?.key;
    if (!svcToAdd) {
      showToast('All 7 canonical services are already attached to this project.', 'info');
      return;
    }
    attachProjectService(project.id, svcToAdd, leadArtist.trim() || 'Studio Team', targetDate);
    showToast(`Attached ${svcToAdd} to ${project.title}.`, 'success');
  };

  const handleLogHours = (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Number(logHoursVal);
    if (!hrs || hrs <= 0 || !logSummary.trim()) {
      showToast('Enter hours and a short work summary.', 'error');
      return;
    }
    logHours({
      projectId: project.id,
      memberName: logMember.trim() || 'Studio Artist',
      role: 'Production Team',
      hours: hrs,
      date: new Date().toISOString().slice(0, 10),
      summary: logSummary.trim(),
    });
    setLogSummary('');
    showToast(`Logged ${hrs}h on ${project.code}.`, 'success');
  };

  return (
    <Drawer
      open={Boolean(project)}
      onClose={onClose}
      title={project.title}
      description={`${project.code} · ${project.clientOrganization} · ${project.location}`}
      footer={
        <>
          <Link href={`/app/client?project=${encodeURIComponent(project.id)}`}>
            <Button variant="secondary" size="sm">
              Client Portal View
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
          <Link href={`/app/builder?project=${encodeURIComponent(project.id)}`}>
            <Button size="sm">
              Open in Builder
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {/* Top Metrics & Status Control */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Surface padding="sm" elevated>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">Budget</div>
            <div className="font-mono text-base font-semibold tabular-nums mt-1">
              ${project.budgetUsd.toLocaleString('en-US')}
            </div>
          </Surface>
          <Surface padding="sm" elevated>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">Hours Logged</div>
            <div className="font-mono text-base font-semibold tabular-nums mt-1">
              {project.spentHours} / {project.allocatedHours}h
            </div>
          </Surface>
          <Surface padding="sm" elevated className="col-span-2 sm:col-span-1">
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">Access Code</div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--vz-accent)] hover:underline cursor-pointer"
            >
              <span>{project.clientAccessCode}</span>
              <Copy className="w-3.5 h-3.5" />
            </button>
          </Surface>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Select
              id="drawer-project-status"
              label="Commission Stage"
              value={project.status}
              onChange={(e) => {
                const next = e.target.value as ProjectStatus;
                updateProjectStatus(project.id, next);
                showToast(`Project status updated to ${formatLabel(next)}.`, 'success');
              }}
              options={[
                { value: 'draft', label: 'Draft' },
                { value: 'discovery', label: 'Discovery & Scoping' },
                { value: 'in_production', label: 'In Production' },
                { value: 'client_review', label: 'Client Review' },
                { value: 'published', label: 'Published / Delivered' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
          <div className="text-xs font-mono text-[var(--vz-text-secondary)] pb-2.5 tabular-nums">
            Progress: <strong className="text-[var(--vz-accent)]">{project.progressPercent}%</strong>
          </div>
        </div>

        {/* Attached Project Services */}
        <div className="space-y-3 pt-2 border-t border-[var(--vz-border)]">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[var(--vz-text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Project Services ({project.services.length})</span>
            </h3>
            <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              Studio &amp; XR World
            </span>
          </div>

          <div className="divide-y divide-[var(--vz-border)] rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
            {project.services.map((svc) => (
              <div key={svc.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--vz-text-primary)]">
                      {svc.title}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                      {svc.pillar === 'studio' ? 'VizTR Studio' : 'VizTR XR World'} · Lead:{' '}
                      {svc.leadArtist} · Due {svc.targetDeliveryDate}
                    </div>
                  </div>
                  <StatusLabel
                    tone={serviceStatusTone(svc.status)}
                    label={formatLabel(svc.status)}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    aria-label={`Status for ${svc.title}`}
                    value={svc.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as ServiceDeliveryStatus;
                      const nextPct =
                        nextStatus === 'delivered'
                          ? 100
                          : nextStatus === 'approved'
                          ? 95
                          : nextStatus === 'review'
                          ? 80
                          : nextStatus === 'in_progress'
                          ? Math.max(45, svc.progressPercent)
                          : 15;
                      updateProjectServiceStatus(project.id, svc.id, nextStatus, nextPct);
                      showToast(`${svc.title} updated to ${formatLabel(nextStatus)}.`, 'success');
                    }}
                    className="h-8 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] cursor-pointer"
                  >
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Client Review</option>
                    <option value="approved">Approved</option>
                    <option value="delivered">Delivered</option>
                  </select>
                  <span className="text-xs font-mono tabular-nums text-[var(--vz-text-secondary)]">
                    {svc.progressPercent}% complete
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Attach Another Canonical Service */}
          {unattachedServices.length > 0 && (
            <form
              onSubmit={handleAttachService}
              className="p-3.5 rounded-[var(--vz-radius-md)] border border-dashed border-[var(--vz-border-strong)] space-y-3"
            >
              <div className="text-xs font-medium text-[var(--vz-text-primary)]">
                Attach Canonical Service
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={
                    unattachedServices.some((s) => s.key === newServiceKey)
                      ? newServiceKey
                      : unattachedServices[0].key
                  }
                  onChange={(e) => setNewServiceKey(e.target.value as CanonicalServiceKey)}
                  className="h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                >
                  {unattachedServices.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.shortTitle} ({s.pillar === 'studio' ? 'Studio' : 'XR'})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={leadArtist}
                  onChange={(e) => setLeadArtist(e.target.value)}
                  placeholder="Lead artist"
                  className="h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                />
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-3.5 h-3.5" />
                Attach Service
              </Button>
            </form>
          )}
        </div>

        {/* Linked Experiences (ProjectService -> Experience -> Publish) */}
        <div className="space-y-3 pt-2 border-t border-[var(--vz-border)]">
          <h3 className="font-display text-sm font-semibold text-[var(--vz-text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--vz-accent)]" />
            <span>Linked XR Experiences ({projectExperiences.length})</span>
          </h3>
          {projectExperiences.length === 0 ? (
            <p className="text-xs text-[var(--vz-text-tertiary)]">
              No interactive XR experiences initialized yet. Open Builder to configure WebXR, WebAR,
              Virtual Tour, or VizSplat builds.
            </p>
          ) : (
            <div className="space-y-2">
              {projectExperiences.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                      {exp.title}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                      {exp.engine} · {exp.publishHistory.length} publish snapshot
                      {exp.publishHistory.length === 1 ? '' : 's'}
                    </div>
                  </div>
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
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Log Hours */}
        <div className="space-y-3 pt-2 border-t border-[var(--vz-border)]">
          <h3 className="font-display text-sm font-semibold text-[var(--vz-text-primary)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--vz-accent)]" />
            <span>Log Production Hours</span>
          </h3>
          <form onSubmit={handleLogHours} className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={logMember}
                onChange={(e) => setLogMember(e.target.value)}
                placeholder="Team member"
                className="col-span-2 h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
              />
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={logHoursVal}
                onChange={(e) => setLogHoursVal(e.target.value)}
                placeholder="Hrs"
                className="h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs font-mono text-[var(--vz-text-primary)]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={logSummary}
                onChange={(e) => setLogSummary(e.target.value)}
                placeholder="Work completed (e.g. twilight lighting pass)"
                className="flex-1 h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
              />
              <Button type="submit" size="sm" variant="secondary">
                Log
              </Button>
            </div>
          </form>

          {projectLogs.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {projectLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 text-xs text-[var(--vz-text-secondary)]"
                >
                  <span className="truncate">
                    <strong className="text-[var(--vz-text-primary)]">{entry.memberName}</strong> ·{' '}
                    {entry.summary}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--vz-text-tertiary)] shrink-0">
                    {entry.hours}h
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}

/* -------------------------------------------------------------------------- */
/*                           ScheduleMeetingDialog                            */
/* -------------------------------------------------------------------------- */

export function ScheduleMeetingDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, createMeeting } = useFrontendData();
  const { showToast } = useAppStore();

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [projectId, setProjectId] = useState(state.projects[0]?.id || '');
  const [scheduledFor, setScheduledFor] = useState('2026-12-03 14:00 UTC');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [channel, setChannel] = useState<MeetingRecord['channel']>('WebXR Co-Walkthrough');
  const [agenda, setAgenda] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientName.trim()) {
      showToast('Meeting title and client name are required.', 'error');
      return;
    }

    createMeeting({
      projectId: projectId || undefined,
      title: title.trim(),
      clientName: clientName.trim(),
      scheduledFor: scheduledFor.trim(),
      durationMinutes: Math.max(15, Number(durationMinutes) || 30),
      channel,
      status: 'scheduled',
      agenda: agenda.trim() || 'Milestone review and next delivery sign-off.',
    });

    showToast(`Scheduled "${title.trim()}".`, 'success');
    setTitle('');
    setClientName('');
    setAgenda('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Schedule Review or Consultation"
      description="Create a synced client review, WebXR co-walkthrough, or scoping meeting."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" form="schedule-meeting-form">
            Schedule Session
          </Button>
        </>
      }
    >
      <form id="schedule-meeting-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="mtg-title"
          label="Session Title"
          required
          placeholder="e.g. Dusk Lighting & Material Sign-Off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            id="mtg-client"
            label="Client / Attendee"
            required
            placeholder="e.g. Claire Beaumont"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
          />
          <Select
            id="mtg-project"
            label="Linked Commission"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            options={[
              { value: '', label: 'General / New Lead' },
              ...state.projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.title}` })),
            ]}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            id="mtg-when"
            label="Date & Time"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
          />
          <Input
            id="mtg-dur"
            type="number"
            min={15}
            step={15}
            label="Duration (min)"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
          <Select
            id="mtg-channel"
            label="Channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as MeetingRecord['channel'])}
            options={[
              { value: 'Video Call', label: 'Video Call' },
              { value: 'WebXR Co-Walkthrough', label: 'WebXR Co-Walkthrough' },
              { value: 'Studio Review Room', label: 'Studio Review Room' },
            ]}
          />
        </div>
        <Textarea
          id="mtg-agenda"
          label="Agenda"
          placeholder="Key deliverables, revisions, or XR devices to review..."
          value={agenda}
          onChange={(e) => setAgenda(e.target.value)}
        />
      </form>
    </Dialog>
  );
}
