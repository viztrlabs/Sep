'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { CANONICAL_SERVICES_CATALOG } from '@/lib/frontend/mock-seed';
import {
  formatLabel,
  ProjectInspectorDrawer,
  projectStatusTone,
} from '@/components/dashboard/AdminProjectModals';
import { ExperienceConfigDrawer } from '@/components/dashboard/ExperienceConfigDrawer';
import { CreateExperienceDialog } from '@/components/dashboard/CreateExperienceDialog';
import { ExperienceShareDialog } from '@/components/dashboard/ExperienceShareDialog';
import AccountProfileWorkspace from '@/components/account/AccountProfileWorkspace';
import type {
  AssetRecord,
  CanonicalServiceKey,
  Deliverable,
  Experience,
  Project,
} from '@/lib/frontend/types';
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  Input,
  PageHeader,
  StatusLabel,
  Surface,
  TableSkeleton,
  Textarea,
  type DataTableColumn,
} from '@/components/ui';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  Plus,
  QrCode,
  Sliders,
  Sparkles,
} from 'lucide-react';

export type TeamSectionKey =
  | 'projects'
  | 'projects-new'
  | 'files'
  | 'assets'
  | 'renders'
  | 'xr-experiences'
  | 'vizsplat'
  | 'editor'
  | 'shared'
  | 'team'
  | 'usage'
  | 'billing'
  | 'settings';

/* -------------------------------------------------------------------------- */
/*                       Inline Create Project Section                        */
/* -------------------------------------------------------------------------- */

function CreateProjectInlineSection() {
  const { createProject } = useFrontendData();
  const { showToast } = useAppStore();

  const [title, setTitle] = useState('');
  const [clientOrganization, setClientOrganization] = useState('');
  const [clientContactName, setClientContactName] = useState('');
  const [clientContactEmail, setClientContactEmail] = useState('');
  const [location, setLocation] = useState('London, UK');
  const [typology, setTypology] = useState('Architectural Pavilion');
  const [targetLaunchDate, setTargetLaunchDate] = useState('2027-02-28');
  const [summary, setSummary] = useState('');
  const [selectedServices, setSelectedServices] = useState<CanonicalServiceKey[]>([
    'still-renders',
    'webxr',
  ]);
  const [createdProject, setCreatedProject] = useState<Project | null>(null);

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
      clientContactName: clientContactName.trim() || 'Client Stakeholder',
      clientContactEmail: clientContactEmail.trim() || 'client@organization.com',
      location: location.trim() || 'Global',
      typology: typology.trim() || 'Architectural Development',
      budgetUsd: 38000,
      allocatedHours: 140,
      targetLaunchDate,
      summary:
        summary.trim() ||
        `Commission scoped across ${selectedServices.length} canonical VizTR Studio & XR World services.`,
      initialServices: selectedServices,
    });

    setCreatedProject(created);
    setTitle('');
    setClientOrganization('');
    setSummary('');
    showToast(
      `Created "${created.title}" (${created.code}) with Client Portal code ${created.clientAccessCode}.`,
      'success'
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Production Queue"
        title="Initialize Commission Workspace"
        description="Scope a new Project across VizTR Studio (2 services) and VizTR XR World (5 services). Changes sync immediately to Admin, Spatial Builder, and Client Portal."
        actions={
          <Link href="/app/user/projects">
            <Button variant="secondary" size="sm">
              Back to Projects
            </Button>
          </Link>
        }
      />

      {createdProject && (
        <Surface
          padding="md"
          elevated
          className="border-[var(--vz-success)]/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[var(--vz-success)] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                Created {createdProject.code} · {createdProject.title}
              </div>
              <div className="text-xs font-mono text-[var(--vz-text-secondary)] mt-0.5">
                Client Access Code: {createdProject.clientAccessCode} ·{' '}
                {createdProject.services.length} attached services
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href={`/app/builder?project=${encodeURIComponent(createdProject.id)}`}>
              <Button size="sm">
                Open in Spatial Builder
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </Surface>
      )}

      <Surface padding="lg">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="new-proj-title"
              label="Commission Title"
              required
              placeholder="e.g. Horizon Waterfront Pavilion"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              id="new-proj-org"
              label="Client Organization"
              required
              placeholder="e.g. Atelier Nord Developments"
              value={clientOrganization}
              onChange={(e) => setClientOrganization(e.target.value)}
            />
            <Input
              id="new-proj-contact"
              label="Client Contact Name"
              placeholder="e.g. Claire Beaumont"
              value={clientContactName}
              onChange={(e) => setClientContactName(e.target.value)}
            />
            <Input
              id="new-proj-email"
              type="email"
              label="Client Contact Email"
              placeholder="claire@ateliernord.com"
              value={clientContactEmail}
              onChange={(e) => setClientContactEmail(e.target.value)}
            />
            <Input
              id="new-proj-location"
              label="Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="new-proj-typology"
                label="Typology"
                value={typology}
                onChange={(e) => setTypology(e.target.value)}
              />
              <Input
                id="new-proj-date"
                type="date"
                label="Target Delivery"
                value={targetLaunchDate}
                onChange={(e) => setTargetLaunchDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="text-xs font-medium text-[var(--vz-text-secondary)]">
              Attach Canonical Services ({selectedServices.length} selected)
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                VizTR Studio · 2 Services
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
            id="new-proj-summary"
            label="Production Scope Notes"
            placeholder="Outline architectural cameras, lighting moods, or WebXR / VizSplat targets..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />

          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" size="sm">
              <Plus className="w-3.5 h-3.5" />
              Create Commission
            </Button>
            <Link href="/app/user/projects">
              <Button type="button" variant="secondary" size="sm">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </Surface>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     Operational Team / Editor Sections                     */
/* -------------------------------------------------------------------------- */

type OperationalTeamSection = Exclude<TeamSectionKey, 'settings' | 'projects-new'>;

const SECTION_META: Record<
  OperationalTeamSection,
  { eyebrow: string; title: string; description: string }
> = {
  projects: {
    eyebrow: 'Studio Queue',
    title: 'Assigned Commissions',
    description:
      'Active Studio and XR World commissions with direct links to Project Services and Spatial Builder.',
  },
  files: {
    eyebrow: 'Asset Pipeline',
    title: 'Working Master Files',
    description:
      'Original master CAD, EXR, PLY, and GLB working files segregated from client-facing derivatives.',
  },
  assets: {
    eyebrow: 'Asset Pipeline',
    title: 'Master & Derivative Asset Vault',
    description:
      'All tracked original masters (viztr-masters) and service derivatives (viztr-derivatives, viztr-tours).',
  },
  renders: {
    eyebrow: 'VizTR Studio',
    title: 'Still Renders & Walkthroughs',
    description:
      'High-resolution architectural still packs and 4K/60fps walkthrough animation masters.',
  },
  'xr-experiences': {
    eyebrow: 'VizTR XR World',
    title: 'XR World Experiences',
    description:
      'Configure, preview, share, and publish WebXR, WebAR, VR, Virtual Tour, and VizSplat experiences.',
  },
  vizsplat: {
    eyebrow: 'VizTR XR World',
    title: 'VizSplat Gaussian Splatting',
    description:
      'Gaussian Splat captures, PLY/SPZ builds, and direct handoff to SuperSplat / VizSplat Studio.',
  },
  editor: {
    eyebrow: 'Authoring Tools',
    title: 'Spatial 3D Editor Workspaces',
    description:
      'Launch preserved PlayCanvas, SuperSplat, 360° Tour Builder, and Creator 3D Scene authoring tools.',
  },
  shared: {
    eyebrow: 'Client Delivery',
    title: 'Published Snapshots & Share Links',
    description:
      'Active published Experience snapshots with QR codes, share codes, and Client Portal links.',
  },
  team: {
    eyebrow: 'Production Squad',
    title: 'Collaborators & Specialists',
    description:
      'Lead artists, spatial engineers, and hours logged across active commissions.',
  },
  usage: {
    eyebrow: 'Pipeline Storage',
    title: 'Storage & Asset Allocation',
    description:
      'Live footprint across original masters, service derivatives, and Pano2VR tour packages.',
  },
  billing: {
    eyebrow: 'Workspace Quotas',
    title: 'Studio Seat & Pipeline Quotas',
    description:
      'Active VizTR Studio (2) and XR World (5) production pipelines enabled for your seat.',
  },
};

function TeamOperationalView({ section }: { section: OperationalTeamSection }) {
  const { state, uiMode, setUiMode } = useFrontendData();

  const [search, setSearch] = useState('');
  const [bucketFilter, setBucketFilter] = useState('all');
  const [inspectedProjectId, setInspectedProjectId] = useState<string | null>(null);
  const [selectedExperienceId, setSelectedExperienceId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<Experience | null>(null);
  const [createExpOpen, setCreateExpOpen] = useState(false);

  const meta = SECTION_META[section];

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    state.projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [state.projects]);

  const q = search.trim().toLowerCase();

  const filteredProjects = useMemo(
    () =>
      state.projects.filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.clientOrganization.toLowerCase().includes(q)
      ),
    [state.projects, q]
  );

  const filteredAssets = useMemo(() => {
    return state.assets.filter((a) => {
      if (section === 'files' && a.classification !== 'original_master') return false;
      if (bucketFilter !== 'all' && a.storageBucket !== bucketFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.format.toLowerCase().includes(q) ||
        a.storageBucket.toLowerCase().includes(q)
      );
    });
  }, [state.assets, section, bucketFilter, q]);

  const filteredRenders = useMemo(() => {
    return state.deliverables.filter((d) => {
      const isStudio = d.type === 'still_render_pack' || d.type === 'animation_master';
      if (!isStudio) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.format.toLowerCase().includes(q) ||
        d.uploadedBy.toLowerCase().includes(q)
      );
    });
  }, [state.deliverables, q]);

  const filteredExperiences = useMemo(() => {
    return state.experiences.filter((exp) => {
      if (section === 'vizsplat' && exp.serviceKey !== 'vizsplat') return false;
      if (section === 'shared' && exp.publishHistory.length === 0) return false;
      if (!q) return true;
      const proj = projectMap.get(exp.projectId);
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.serviceKey.toLowerCase().includes(q) ||
        exp.engine.toLowerCase().includes(q) ||
        (proj?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.experiences, section, q, projectMap]);

  const teamRows = useMemo(() => {
    const memberMap = new Map<
      string,
      { name: string; role: string; services: Set<string>; hours: number }
    >();

    state.projects.forEach((p) => {
      p.services.forEach((svc) => {
        const existing = memberMap.get(svc.leadArtist) || {
          name: svc.leadArtist,
          role: svc.pillar === 'studio' ? 'Studio Lead Artist' : 'Spatial XR Engineer',
          services: new Set<string>(),
          hours: 0,
        };
        existing.services.add(svc.title);
        memberMap.set(svc.leadArtist, existing);
      });
    });

    state.timeLogs.forEach((log) => {
      const existing = memberMap.get(log.memberName) || {
        name: log.memberName,
        role: log.role,
        services: new Set<string>(),
        hours: 0,
      };
      existing.hours += log.hours;
      memberMap.set(log.memberName, existing);
    });

    return Array.from(memberMap.values())
      .map((m, idx) => ({
        id: `member-${idx}`,
        name: m.name,
        role: m.role,
        specialties: Array.from(m.services).slice(0, 3).join(', ') || 'Production Support',
        hours: m.hours,
      }))
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.specialties.toLowerCase().includes(q)
      );
  }, [state.projects, state.timeLogs, q]);

  const usageRows = useMemo(() => {
    const buckets: Array<'viztr-masters' | 'viztr-derivatives' | 'viztr-tours'> = [
      'viztr-masters',
      'viztr-derivatives',
      'viztr-tours',
    ];
    return buckets.map((bucket) => {
      const items = state.assets.filter((a) => a.storageBucket === bucket);
      const totalMb = items.reduce((acc, a) => acc + a.sizeMb, 0);
      return {
        id: bucket,
        bucket,
        purpose:
          bucket === 'viztr-masters'
            ? 'Original Master Sources (Restricted)'
            : bucket === 'viztr-derivatives'
            ? 'Client-Ready Derivatives & XR Bundles'
            : '360° & Pano2VR Multi-Res Packages',
        fileCount: items.length,
        sizeLabel:
          totalMb >= 1024 ? `${(totalMb / 1024).toFixed(2)} GB` : `${totalMb.toFixed(1)} MB`,
      };
    });
  }, [state.assets]);

  const projectColumns: Array<DataTableColumn<Project>> = [
    {
      key: 'title',
      header: 'Commission',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-medium text-[var(--vz-text-primary)]">{row.title}</div>
          <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
            {row.code} · {row.clientOrganization} · {row.location}
          </div>
        </div>
      ),
    },
    {
      key: 'services',
      header: 'Services',
      mono: true,
      render: (row) => <span>{row.services.length} attached</span>,
    },
    {
      key: 'progress',
      header: 'Progress',
      mono: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.progressPercent}%</span>,
    },
    {
      key: 'status',
      header: 'Stage',
      render: (row) => (
        <StatusLabel
          tone={projectStatusTone(row.status)}
          label={formatLabel(row.status)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Workspace',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            href={`/app/builder?project=${encodeURIComponent(row.id)}`}
            className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-0.5"
          >
            Spatial Builder
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  const assetColumns: Array<DataTableColumn<AssetRecord>> = [
    {
      key: 'name',
      header: 'Asset File',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-medium text-[var(--vz-text-primary)]">
            {row.name}
          </div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            {row.storagePath} · Checksum {row.checksumShort}
          </div>
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Classification',
      render: (row) => (
        <StatusLabel
          tone={row.classification === 'original_master' ? 'info' : 'success'}
          label={
            row.classification === 'original_master' ? 'Original Master' : 'Service Derivative'
          }
        />
      ),
    },
    {
      key: 'bucket',
      header: 'Bucket',
      mono: true,
      render: (row) => <span className="text-xs">{row.storageBucket}</span>,
    },
    {
      key: 'size',
      header: 'Size & Ver.',
      mono: true,
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-xs">
          {row.sizeMb.toFixed(1)} MB · {row.version}
        </span>
      ),
    },
  ];

  const renderColumns: Array<DataTableColumn<Deliverable>> = [
    {
      key: 'title',
      header: 'Studio Deliverable',
      render: (row) => {
        const proj = projectMap.get(row.projectId);
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-[var(--vz-text-primary)]">{row.title}</div>
            <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
              {proj ? `${proj.code} · ${proj.title}` : row.projectId} ·{' '}
              {row.resolution || row.format.toUpperCase()}
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Service Type',
      mono: true,
      render: (row) => (
        <span className="text-xs">
          {row.type === 'still_render_pack' ? 'Still Renders' : 'Walkthrough & Animation'}
        </span>
      ),
    },
    {
      key: 'size',
      header: 'Master Size',
      mono: true,
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-xs">
          {row.fileSizeMb} MB · {row.version}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Client Approval',
      render: (row) => (
        <StatusLabel
          tone={
            row.status === 'approved'
              ? 'success'
              : row.status === 'changes_requested'
              ? 'warning'
              : 'info'
          }
          label={formatLabel(row.status)}
        />
      ),
    },
  ];

  const experienceColumns: Array<DataTableColumn<Experience>> = [
    {
      key: 'title',
      header: 'Experience',
      render: (row) => {
        const proj = projectMap.get(row.projectId);
        const activeSnap =
          row.publishHistory.find((s) => s.id === row.activePublishId) || row.publishHistory[0];
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-[var(--vz-text-primary)]">{row.title}</div>
            <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
              {proj ? `${proj.code} · ${proj.title}` : row.projectId} · {row.engine}
              {activeSnap ? ` · ${activeSnap.version} (${activeSnap.shareCode})` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'State',
      render: (row) => (
        <StatusLabel
          tone={
            row.status === 'published'
              ? 'success'
              : row.status === 'staging'
              ? 'warning'
              : 'neutral'
          }
          label={formatLabel(row.status)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Author / Share',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelectedExperienceId(row.id)}
          >
            <Sliders className="w-3.5 h-3.5" />
            Configure &amp; Publish
          </Button>
          <button
            type="button"
            onClick={() => setShareTarget(row)}
            aria-label={`Share ${row.title}`}
            className="h-8 w-8 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
          </button>
          <Link
            href={row.editorRoute}
            className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-0.5 px-1"
          >
            Editor
            <ArrowUpRight className="w-3 h-3" />
          </Link>
          <Link
            href={row.viewerRoute}
            className="text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] inline-flex items-center gap-0.5 px-1"
          >
            Viewer
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      ),
    },
  ];

  const renderPrimaryActions = () => {
    switch (section) {
      case 'projects':
        return (
          <Link href="/app/user/projects/new">
            <Button size="sm">
              <Plus className="w-3.5 h-3.5" />
              New Commission
            </Button>
          </Link>
        );
      case 'vizsplat':
        return (
          <Link href="/creator/supersplat">
            <Button size="sm">
              <Sparkles className="w-3.5 h-3.5" />
              Open SuperSplat Studio
            </Button>
          </Link>
        );
      case 'editor':
        return (
          <>
            <Link href="/editor/proj-obsidian-pavilion">
              <Button variant="secondary" size="sm">
                PlayCanvas Editor
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
            <Link href="/creator/3d-editor">
              <Button size="sm">
                Creator 3D Studio
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </>
        );
      case 'xr-experiences':
      case 'shared':
        return (
          <Button size="sm" onClick={() => setCreateExpOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            New Experience
          </Button>
        );
      case 'renders':
        return (
          <Link href="/studio">
            <Button variant="secondary" size="sm">
              Public Studio Hub
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
        );
      default:
        return (
          <Link href="/app/builder">
            <Button variant="secondary" size="sm">
              <Layers className="w-3.5 h-3.5" />
              Spatial Builder
            </Button>
          </Link>
        );
    }
  };

  const shareProject = shareTarget
    ? projectMap.get(shareTarget.projectId) || state.projects[0]
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
        actions={renderPrimaryActions()}
      />

      {section !== 'usage' && section !== 'billing' && (
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={`Filter ${meta.title.toLowerCase()}...`}
        >
          {section === 'assets' ? (
            <select
              aria-label="Filter storage bucket"
              value={bucketFilter}
              onChange={(e) => setBucketFilter(e.target.value)}
              className="h-9 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] cursor-pointer"
            >
              <option value="all">All Buckets</option>
              <option value="viztr-masters">viztr-masters</option>
              <option value="viztr-derivatives">viztr-derivatives</option>
              <option value="viztr-tours">viztr-tours</option>
            </select>
          ) : null}
        </FilterBar>
      )}

      {uiMode === 'loading' ? (
        <TableSkeleton rows={5} />
      ) : uiMode === 'error' ? (
        <ErrorState
          title="Unable to load workspace section"
          description="Simulated error state active. Retry to restore live workspace records."
          onRetry={() => setUiMode('ready')}
        />
      ) : section === 'projects' ? (
        <DataTable
          columns={projectColumns}
          rows={filteredProjects}
          rowKey={(r) => r.id}
          onRowClick={(r) => setInspectedProjectId(r.id)}
        />
      ) : section === 'files' || section === 'assets' ? (
        filteredAssets.length === 0 ? (
          <EmptyState
            title="No matching assets"
            description="Adjust search or storage bucket filters to inspect tracked assets."
          />
        ) : (
          <DataTable columns={assetColumns} rows={filteredAssets} rowKey={(r) => r.id} />
        )
      ) : section === 'renders' ? (
        <DataTable columns={renderColumns} rows={filteredRenders} rowKey={(r) => r.id} />
      ) : section === 'xr-experiences' ||
        section === 'vizsplat' ||
        section === 'editor' ||
        section === 'shared' ? (
        filteredExperiences.length === 0 ? (
          <EmptyState
            title="No experiences found"
            description="Initialize a draft Experience or clear active search filters."
            action={
              <Button size="sm" onClick={() => setCreateExpOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                New Experience
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={experienceColumns}
            rows={filteredExperiences}
            rowKey={(r) => r.id}
            onRowClick={(r) => setSelectedExperienceId(r.id)}
          />
        )
      ) : section === 'team' ? (
        teamRows.length === 0 ? (
          <EmptyState
            title="No matching specialists"
            description="Clear search filters to view assigned squad members."
          />
        ) : (
          <DataTable
            columns={[
              {
                key: 'name',
                header: 'Specialist',
                render: (row) => (
                  <div className="space-y-0.5">
                    <div className="font-medium text-[var(--vz-text-primary)]">{row.name}</div>
                    <div className="text-xs text-[var(--vz-text-tertiary)]">{row.role}</div>
                  </div>
                ),
              },
              {
                key: 'specialties',
                header: 'Assigned Services',
                render: (row) => (
                  <span className="text-xs text-[var(--vz-text-secondary)]">
                    {row.specialties}
                  </span>
                ),
              },
              {
                key: 'hours',
                header: 'Logged Hours',
                mono: true,
                align: 'right',
                render: (row) => (
                  <span className="tabular-nums font-semibold text-[var(--vz-accent)]">
                    {row.hours.toFixed(1)}h
                  </span>
                ),
              },
            ]}
            rows={teamRows}
            rowKey={(r) => r.id}
          />
        )
      ) : section === 'usage' ? (
        <DataTable
          columns={[
            {
              key: 'bucket',
              header: 'Storage Bucket',
              mono: true,
              render: (row) => (
                <span className="font-semibold text-[var(--vz-text-primary)]">{row.bucket}</span>
              ),
            },
            {
              key: 'purpose',
              header: 'Segregation Policy',
              render: (row) => (
                <span className="text-xs text-[var(--vz-text-secondary)]">{row.purpose}</span>
              ),
            },
            {
              key: 'files',
              header: 'Tracked Files',
              mono: true,
              align: 'right',
              render: (row) => <span className="tabular-nums">{row.fileCount}</span>,
            },
            {
              key: 'size',
              header: 'Footprint',
              mono: true,
              align: 'right',
              render: (row) => <span className="tabular-nums font-semibold">{row.sizeLabel}</span>,
            },
          ]}
          rows={usageRows}
          rowKey={(r) => r.id}
        />
      ) : (
        /* billing / seat quotas */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Surface padding="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-display text-base font-semibold text-[var(--vz-text-primary)]">
                VizTR Enterprise Studio Seat
              </div>
              <StatusLabel tone="success" label="Active" />
            </div>
            <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
              Full authoring access across PlayCanvas 3D Editor, SuperSplat / VizSplat Studio,
              Marzipano &amp; Pano2VR 360° Tour Builder, and Spatial Experience publishing.
            </p>
            <div className="pt-2 border-t border-[var(--vz-border)] grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <div className="text-[var(--vz-text-tertiary)]">Canonical Pipelines</div>
                <div className="text-[var(--vz-text-primary)] font-semibold mt-0.5">
                  2 Studio · 5 XR World
                </div>
              </div>
              <div>
                <div className="text-[var(--vz-text-tertiary)]">Tracked Commissions</div>
                <div className="text-[var(--vz-text-primary)] font-semibold mt-0.5 tabular-nums">
                  {state.projects.length} active
                </div>
              </div>
            </div>
          </Surface>

          <Surface padding="md" className="space-y-3">
            <div className="font-display text-base font-semibold text-[var(--vz-text-primary)]">
              Enabled Production Pipelines
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CANONICAL_SERVICES_CATALOG.map((svc) => (
                <div
                  key={svc.key}
                  className="px-3 py-2 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-medium text-[var(--vz-text-primary)] truncate">
                    {svc.shortTitle}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--vz-text-tertiary)]">
                    {svc.pillar === 'studio' ? 'Studio' : 'XR'}
                  </span>
                </div>
              ))}
            </div>
          </Surface>
        </div>
      )}

      {/* Interactive Drawers & Dialogs */}
      <ProjectInspectorDrawer
        projectId={inspectedProjectId}
        onClose={() => setInspectedProjectId(null)}
      />

      <ExperienceConfigDrawer
        experienceId={selectedExperienceId}
        onClose={() => setSelectedExperienceId(null)}
      />

      <CreateExperienceDialog
        open={createExpOpen}
        onClose={() => setCreateExpOpen(false)}
        onCreated={(created) => setSelectedExperienceId(created.id)}
      />

      {shareTarget && shareProject && (
        <ExperienceShareDialog
          open={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
          project={shareProject}
          experience={shareTarget}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Exported Shell                               */
/* -------------------------------------------------------------------------- */

export default function TeamSectionView({ section }: { section: TeamSectionKey }) {
  if (section === 'settings') {
    return (
      <RoleLayout role="editor">
        <AccountProfileWorkspace roleOverride="editor" />
      </RoleLayout>
    );
  }

  if (section === 'projects-new') {
    return (
      <RoleLayout role="editor">
        <CreateProjectInlineSection />
      </RoleLayout>
    );
  }

  return (
    <RoleLayout role="editor">
      <TeamOperationalView section={section} />
    </RoleLayout>
  );
}
