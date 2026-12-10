'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { formatLabel } from '@/components/dashboard/AdminProjectModals';
import { ExperienceConfigDrawer } from '@/components/dashboard/ExperienceConfigDrawer';
import {
  CreateExperienceDialog,
  RegisterPano2VrDialog,
} from '@/components/dashboard/CreateExperienceDialog';
import { ExperienceShareDialog } from '@/components/dashboard/ExperienceShareDialog';
import type {
  AssetRecord,
  Experience,
  Pano2VrPackageRegistration,
  Project,
} from '@/lib/frontend/types';
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  PageHeader,
  SkeletonBlock,
  StatusLabel,
  Surface,
  TableSkeleton,
  Tabs,
  type DataTableColumn,
} from '@/components/ui';
import {
  ArrowUpRight,
  Box,
  Compass,
  ExternalLink,
  FolderArchive,
  HardDrive,
  Layers,
  Plus,
  QrCode,
  Rocket,
  Sliders,
  Sparkles,
} from 'lucide-react';

type BuilderTab = 'experiences' | 'assets' | 'pano2vr';

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

function BuilderWorkspaceInner() {
  const searchParams = useSearchParams();
  const initialProjectParam = searchParams.get('project') || 'all';

  const { state, hydrated, uiMode, setUiMode } = useFrontendData();

  const [activeTab, setActiveTab] = useState<BuilderTab>('experiences');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>(initialProjectParam);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assetClassFilter, setAssetClassFilter] = useState<string>('all');

  const [selectedExperienceId, setSelectedExperienceId] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<Experience | null>(null);
  const [createExpOpen, setCreateExpOpen] = useState(false);
  const [panoDialogOpen, setPanoDialogOpen] = useState(false);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    state.projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [state.projects]);

  const activeProjectIdForEditor =
    projectFilter !== 'all' ? projectFilter : state.projects[0]?.id || 'proj-obsidian-pavilion';

  const filteredExperiences = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.experiences.filter((exp) => {
      if (projectFilter !== 'all' && exp.projectId !== projectFilter) return false;
      if (statusFilter !== 'all' && exp.status !== statusFilter) return false;
      if (!q) return true;
      const proj = projectMap.get(exp.projectId);
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.serviceKey.toLowerCase().includes(q) ||
        exp.engine.toLowerCase().includes(q) ||
        (proj?.title.toLowerCase().includes(q) ?? false) ||
        (proj?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.experiences, projectFilter, statusFilter, search, projectMap]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.assets.filter((asset) => {
      if (projectFilter !== 'all' && asset.projectId !== projectFilter) return false;
      if (assetClassFilter !== 'all' && asset.classification !== assetClassFilter) return false;
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.format.toLowerCase().includes(q) ||
        asset.storageBucket.toLowerCase().includes(q)
      );
    });
  }, [state.assets, projectFilter, assetClassFilter, search]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.tourPackages.filter((pkg) => {
      if (projectFilter !== 'all' && pkg.projectId !== projectFilter) return false;
      if (!q) return true;
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.entryFile.toLowerCase().includes(q)
      );
    });
  }, [state.tourPackages, projectFilter, search]);

  const publishedCount = state.experiences.filter((e) => e.status === 'published').length;
  const stagingCount = state.experiences.filter((e) => e.status === 'staging').length;
  const masterCount = state.assets.filter((a) => a.classification === 'original_master').length;

  const experienceColumns: Array<DataTableColumn<Experience>> = [
    {
      key: 'title',
      header: 'Experience & Commission',
      render: (row) => {
        const proj = projectMap.get(row.projectId);
        return (
          <div className="space-y-0.5 min-w-0">
            <div className="font-medium text-[var(--vz-text-primary)] truncate">{row.title}</div>
            <div className="text-xs font-mono text-[var(--vz-text-tertiary)] truncate">
              {proj ? `${proj.code} · ${proj.title}` : row.projectId} · {row.serviceKey}
            </div>
          </div>
        );
      },
    },
    {
      key: 'engine',
      header: 'Runtime Engine',
      mono: true,
      render: (row) => (
        <span className="text-xs text-[var(--vz-text-secondary)]">{row.engine}</span>
      ),
    },
    {
      key: 'config',
      header: 'Config & Hotspots',
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <div className="text-[var(--vz-text-primary)] truncate max-w-[200px]">
            {row.config.cameraPresetName}
          </div>
          <div className="font-mono text-[11px] text-[var(--vz-text-tertiary)] tabular-nums">
            {row.config.hotspots.length} hotspot{row.config.hotspots.length === 1 ? '' : 's'} ·{' '}
            {row.publishHistory.length} snapshot{row.publishHistory.length === 1 ? '' : 's'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Publish State',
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
      header: 'Author / Deliver',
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
            Configure
          </Button>
          <button
            type="button"
            onClick={() => setShareTarget(row)}
            title="Share QR & Client Link"
            aria-label={`Share ${row.title}`}
            className="h-8 w-8 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
          </button>
          <Link
            href={row.editorRoute}
            title="Open Preserved Authoring Editor"
            className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-0.5 px-1.5"
          >
            Editor
            <ArrowUpRight className="w-3 h-3" />
          </Link>
          <Link
            href={row.viewerRoute}
            title="Open Client Viewer Runtime"
            className="text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] inline-flex items-center gap-0.5 px-1"
          >
            Viewer
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      ),
    },
  ];

  const assetColumns: Array<DataTableColumn<AssetRecord>> = [
    {
      key: 'name',
      header: 'Asset File',
      render: (row) => {
        const proj = projectMap.get(row.projectId);
        return (
          <div className="space-y-0.5">
            <div className="font-mono text-xs font-medium text-[var(--vz-text-primary)]">
              {row.name}
            </div>
            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
              {proj ? `${proj.code} · ${proj.title}` : row.projectId} · {row.storagePath}
            </div>
          </div>
        );
      },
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
      align: 'right',
      mono: true,
      render: (row) => (
        <span className="tabular-nums text-xs">
          {row.sizeMb.toFixed(1)} MB · {row.version}
        </span>
      ),
    },
  ];

  const packageColumns: Array<DataTableColumn<Pano2VrPackageRegistration>> = [
    {
      key: 'title',
      header: 'Pano2VR HTML5 Package',
      render: (row) => {
        const proj = projectMap.get(row.projectId);
        return (
          <div className="space-y-0.5">
            <div className="font-medium text-[var(--vz-text-primary)]">{row.title}</div>
            <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
              {proj ? `${proj.code} · ${proj.title}` : row.projectId} · Entry: {row.entryFile}
            </div>
          </div>
        );
      },
    },
    {
      key: 'files',
      header: 'Tiles / Files',
      mono: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.fileCount}</span>,
    },
    {
      key: 'size',
      header: 'Bundle Size',
      mono: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{formatBytes(row.totalBytes)}</span>,
    },
    {
      key: 'launch',
      header: 'Delivery Runtime',
      align: 'right',
      render: (row) => (
        <Link
          href={row.viewerUrl}
          className="inline-flex items-center gap-1 text-xs font-mono text-[var(--vz-accent)] hover:underline"
        >
          Open Tour Runtime
          <ExternalLink className="w-3 h-3" />
        </Link>
      ),
    },
  ];

  const preservedTools = [
    {
      title: 'PlayCanvas 3D Editor',
      subtitle: 'WebXR scene graph, lighting & EngineBridge',
      badge: 'Authoring Editor',
      href: `/editor/${encodeURIComponent(activeProjectIdForEditor)}`,
      icon: Box,
    },
    {
      title: 'SuperSplat / VizSplat Studio',
      subtitle: 'Gaussian Splat cleanup, PLY/SPZ optimization',
      badge: 'Authoring Editor',
      href: '/creator/supersplat',
      icon: Sparkles,
    },
    {
      title: '360° Tour Builder',
      subtitle: 'Marzipano & Pano2VR hotspot & floorplan authoring',
      badge: 'Authoring Editor',
      href: '/xr-world/virtual-tour/tour-builder',
      icon: Compass,
    },
    {
      title: 'Creator 3D Scene Studio',
      subtitle: 'GLB / PBR material review & publish handoff',
      badge: 'Authoring Editor',
      href: '/creator/3d-editor',
      icon: Layers,
    },
  ];

  const shareProject = shareTarget
    ? projectMap.get(shareTarget.projectId) || state.projects[0]
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Editor & Builder Workspace"
        title="Spatial Experience Builder"
        description="Author and publish WebXR, WebAR, Virtual Reality, 360° Virtual Tour, and VizSplat builds along Project → Service → Experience → Config → Publish."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPanoDialogOpen(true)}>
              <FolderArchive className="w-3.5 h-3.5" />
              Register Pano2VR
            </Button>
            <Button size="sm" onClick={() => setCreateExpOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              New Experience
            </Button>
          </>
        }
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Tracked Experiences</span>
            <Sparkles className="w-4 h-4 text-[var(--vz-accent)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums">
            {!hydrated ? (
              <SkeletonBlock className="w-20 h-8 mx-auto" />
            ) : (
              state.experiences.length
            )}
          </div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            Across {!hydrated ? (
              <SkeletonBlock className="w-8 h-4 inline-block" />
            ) : (
              state.projects.length
            )} active commissions
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Published / Staging</span>
            <Rocket className="w-4 h-4 text-[var(--vz-success)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums">
            {!hydrated ? (
              <SkeletonBlock className="w-24 h-8 mx-auto" />
            ) : (
              <>
                {publishedCount} / {stagingCount}
              </>
            )}
          </div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            Live snapshots synced to Client Portal
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Masters &amp; Derivatives</span>
            <HardDrive className="w-4 h-4 text-[var(--vz-text-secondary)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums">
            {!hydrated ? (
              <SkeletonBlock className="w-24 h-8 mx-auto" />
            ) : (
              <>
                {masterCount} / {state.assets.length - masterCount}
              </>
            )}
          </div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            Original masters vs delivery assets
          </div>
        </Surface>

        <Surface padding="sm" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span>Pano2VR Packages</span>
            <FolderArchive className="w-4 h-4 text-[var(--vz-accent)]" />
          </div>
          <div className="text-2xl font-display font-semibold font-mono tabular-nums">
            {!hydrated ? (
              <SkeletonBlock className="w-20 h-8 mx-auto" />
            ) : (
              state.tourPackages.length
            )}
          </div>
          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            Direct HTML5 multi-res bundles
          </div>
        </Surface>
      </div>

      {/* Preserved Spatial Authoring Launchers */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-[var(--vz-text-tertiary)]">
            Preserved Spatial Authoring Runtimes (Editors)
          </h2>
          <Link
            href="/creator/publish"
            className="text-xs font-mono text-[var(--vz-accent)] hover:underline inline-flex items-center gap-1"
          >
            Legacy Publish Utility
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {preservedTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                href={tool.href}
                className="group rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-4 hover:border-[var(--vz-accent)] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                    {tool.badge}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors flex items-center justify-between gap-1">
                    <span className="truncate">{tool.title}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <p className="text-xs text-[var(--vz-text-secondary)] mt-1 leading-relaxed">
                    {tool.subtitle}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Interactive Workbench Tabs */}
      <div className="space-y-4">
        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as BuilderTab)}
          items={[
            {
              id: 'experiences',
              label: 'Experience Queue & Publishing',
              count: filteredExperiences.length,
            },
            {
              id: 'assets',
              label: 'Master & Derivative Assets',
              count: filteredAssets.length,
            },
            {
              id: 'pano2vr',
              label: 'Pano2VR Packages',
              count: filteredPackages.length,
            },
          ]}
        />

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={
            activeTab === 'experiences'
              ? 'Search experiences, engines, or project codes...'
              : activeTab === 'assets'
              ? 'Search master/derivative filenames, formats, or buckets...'
              : 'Search Pano2VR packages...'
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by commission"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-9 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] cursor-pointer"
            >
              <option value="all">All Commissions</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.title}
                </option>
              ))}
            </select>

            {activeTab === 'experiences' && (
              <select
                aria-label="Filter by publish status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] cursor-pointer"
              >
                <option value="all">All States</option>
                <option value="published">Published</option>
                <option value="staging">Staging</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            )}

            {activeTab === 'assets' && (
              <select
                aria-label="Filter by asset classification"
                value={assetClassFilter}
                onChange={(e) => setAssetClassFilter(e.target.value)}
                className="h-9 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] cursor-pointer"
              >
                <option value="all">All Classifications</option>
                <option value="original_master">Original Master</option>
                <option value="service_derivative">Service Derivative</option>
              </select>
            )}
          </div>
        </FilterBar>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={uiMode !== 'ready' ? uiMode : activeTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeInOut' }}
          >
        {uiMode === 'loading' ? (
          <TableSkeleton rows={5} />
        ) : uiMode === 'error' ? (
          <ErrorState
            title="Spatial Builder queue unavailable"
            description="Simulated error state active. Retry to restore the local Experience Config and publishing queue."
            onRetry={() => setUiMode('ready')}
          />
        ) : activeTab === 'experiences' ? (
          filteredExperiences.length === 0 ? (
            <EmptyState
              title="No XR experiences match your filters"
              description="Initialize a draft Experience bound to a Project Service or clear active search filters."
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
              rowKey={(row) => row.id}
              onRowClick={(row) => setSelectedExperienceId(row.id)}
            />
          )
        ) : activeTab === 'assets' ? (
          filteredAssets.length === 0 ? (
            <EmptyState
              title="No matching assets found"
              description="Adjust commission or classification filters to inspect original masters and service derivatives."
            />
          ) : (
            <DataTable
              columns={assetColumns}
              rows={filteredAssets}
              rowKey={(row) => row.id}
            />
          )
        ) : filteredPackages.length === 0 ? (
          <EmptyState
            title="No Pano2VR packages registered"
            description="Register an exported Pano2VR HTML5 bundle to attach direct multi-resolution playback."
            action={
              <Button size="sm" onClick={() => setPanoDialogOpen(true)}>
                <FolderArchive className="w-3.5 h-3.5" />
                Register Pano2VR
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={packageColumns}
            rows={filteredPackages}
            rowKey={(row) => row.id}
          />
        )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Drawers & Dialogs */}
      <ExperienceConfigDrawer
        experienceId={selectedExperienceId}
        onClose={() => setSelectedExperienceId(null)}
      />

      <CreateExperienceDialog
        open={createExpOpen}
        onClose={() => setCreateExpOpen(false)}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : undefined}
        onCreated={(created) => setSelectedExperienceId(created.id)}
      />

      <RegisterPano2VrDialog
        open={panoDialogOpen}
        onClose={() => setPanoDialogOpen(false)}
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

export default function BuilderWorkspaceHubPage() {
  return (
    <RoleLayout role="editor">
      <Suspense fallback={<SkeletonBlock className="h-64" />}>
        <BuilderWorkspaceInner />
      </Suspense>
    </RoleLayout>
  );
}
