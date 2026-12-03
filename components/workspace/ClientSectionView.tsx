'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import RoleLayout from '@/app/app/RoleLayout';
import AccountProfileWorkspace from '@/components/account/AccountProfileWorkspace';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import {
  ScheduleMeetingDialog,
  formatLabel,
  projectStatusTone,
  serviceStatusTone,
} from '@/components/dashboard/AdminProjectModals';
import { ExperienceShareDialog } from '@/components/dashboard/ExperienceShareDialog';
import {
  Button,
  DataTable,
  Dialog,
  EmptyState,
  ErrorState,
  FilterBar,
  Input,
  PageHeader,
  SectionHeader,
  Select,
  StatusLabel,
  Surface,
  Textarea,
  type DataTableColumn,
  type StatusTone,
} from '@/components/ui';
import type { CanonicalServiceKey, Experience, Project } from '@/lib/frontend/types';
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Plus,
  QrCode,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

export type ClientSectionKey =
  | 'projects'
  | 'meetings'
  | 'messages'
  | 'invoices'
  | 'payments'
  | 'support'
  | 'profile';

export type ClientProjectTabKey =
  | 'overview'
  | 'renders'
  | '3d-view'
  | 'webxr'
  | 'webar'
  | 'virtual-tour'
  | 'vizsplat'
  | 'files'
  | 'downloads'
  | 'approvals'
  | 'feedback'
  | 'milestones'
  | 'timeline';

interface ClientRow {
  id: string;
  title: string;
  detail: string;
  category: string;
  metric: string;
  date: string;
  status: string;
  tone: StatusTone;
  href?: string;
}

const SEVEN_STAGES = [
  { num: '01', name: 'CAD / BIM Ingest', desc: 'Architectural geometry validation & scale calibration' },
  { num: '02', name: 'Clay & Camera Framing', desc: 'Primary viewpoints and composition lock' },
  { num: '03', name: 'Materials & Look-Dev', desc: 'Physically calibrated PBR shaders & solar lighting' },
  { num: '04', name: 'Render & XR Build', desc: '8K plates, Three.js & IWSDK WebXR, WebAR, Tours & VizSplat' },
  { num: '05', name: 'Client Staging Review', desc: 'Interactive browser review and visual annotations' },
  { num: '06', name: 'Revisions & Sign-Off', desc: 'Final adjustments and stakeholder approval gates' },
  { num: '07', name: 'Published Delivery', desc: 'Live XR share links, QR codes & master archives' },
];

const SERVICE_PREVIEW_IMAGES: Record<string, string> = {
  renders: '/images/viztr/studio-exterior.jpg',
  'still-renders': '/images/viztr/studio-exterior.jpg',
  'walkthrough-animation': '/images/viztr/studio-walkthrough.jpg',
  '3d-view': '/images/viztr/xr-webxr.jpg',
  webxr: '/images/viztr/xr-webxr.jpg',
  webar: '/images/viztr/xr-webar.jpg',
  'virtual-reality': '/images/viztr/xr-vr.jpg',
  'virtual-tour': '/images/viztr/xr-virtual-tour.jpg',
  vizsplat: '/images/viztr/xr-vizsplat.jpg',
};

function statusToneFromLabel(status: string): StatusTone {
  const s = status.toLowerCase();
  if (
    s.includes('paid') ||
    s.includes('approved') ||
    s.includes('published') ||
    s.includes('delivered') ||
    s.includes('completed') ||
    s.includes('resolved')
  ) {
    return 'success';
  }
  if (
    s.includes('review') ||
    s.includes('pending') ||
    s.includes('issued') ||
    s.includes('staging') ||
    s.includes('scheduled')
  ) {
    return 'warning';
  }
  if (s.includes('overdue') || s.includes('changes') || s.includes('cancelled')) {
    return 'danger';
  }
  if (s.includes('progress') || s.includes('production') || s.includes('open')) {
    return 'info';
  }
  return 'neutral';
}

const SECTION_COPY: Record<
  Exclude<ClientSectionKey, 'profile'>,
  {
    eyebrow: string;
    title: string;
    description: string;
    categoryCol: string;
    metricCol: string;
  }
> = {
  projects: {
    eyebrow: 'Client Portal · Commissions',
    title: 'My Projects',
    description:
      'All architectural visualization and XR World commissions scoped for your organization.',
    categoryCol: 'Services & Access Code',
    metricCol: 'Progress',
  },
  meetings: {
    eyebrow: 'Client Portal · Collaboration',
    title: 'Scheduled Reviews & Meetings',
    description:
      'Live design reviews, WebXR co-walkthroughs, and lighting sign-off sessions.',
    categoryCol: 'Channel',
    metricCol: 'Duration',
  },
  messages: {
    eyebrow: 'Client Portal · Studio Thread',
    title: 'Producer Messages & Updates',
    description:
      'Direct delivery updates and revision notes exchanged with your VizTR production team.',
    categoryCol: 'Commission',
    metricCol: 'Type',
  },
  invoices: {
    eyebrow: 'Client Portal · Billing',
    title: 'Invoices & Statements',
    description:
      'Deposit and milestone billing statements for active and delivered commissions.',
    categoryCol: 'Organization',
    metricCol: 'Amount',
  },
  payments: {
    eyebrow: 'Client Portal · Treasury',
    title: 'Payment History & Receipts',
    description: 'Settled wire transfers and verified milestone receipts.',
    categoryCol: 'Reference',
    metricCol: 'Settled',
  },
  support: {
    eyebrow: 'Client Portal · Concierge',
    title: 'Client Support & Onboarding',
    description:
      'Headset setup guides, signed download extensions, and access-code assistance.',
    categoryCol: 'Topic',
    metricCol: 'Priority',
  },
};

/* -------------------------------------------------------------------------- */
/*                             ClientSectionView                              */
/* -------------------------------------------------------------------------- */

export function ClientSectionView({ section }: { section: ClientSectionKey }) {
  if (section === 'profile') {
    return (
      <RoleLayout role="client">
        <AccountProfileWorkspace roleOverride="client" />
      </RoleLayout>
    );
  }
  return <ClientOperationalSectionView section={section} />;
}

function ClientOperationalSectionView({
  section,
}: {
  section: Exclude<ClientSectionKey, 'profile'>;
}) {
  const {
    state,
    uiMode,
    setUiMode,
    activeProfile,
    createApprovalRequest,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerProjectId, setComposerProjectId] = useState(state.projects[0]?.id || '');
  const [composerSubject, setComposerSubject] = useState('');
  const [composerBody, setComposerBody] = useState('');
  const [localTickets, setLocalTickets] = useState<ClientRow[]>([
    {
      id: 'SUP-204',
      title: 'Meta Quest 3 WebXR bookmark instructions for sales gallery',
      detail: 'Assigned to VizTR XR Support Desk · Average reply < 30m',
      category: 'WebXR Hardware',
      metric: 'Normal',
      date: '2026-11-26',
      status: 'In Progress',
      tone: 'info',
    },
    {
      id: 'SUP-201',
      title: 'Extend 8K press render archive download window',
      detail: 'Signed archive link extended by 30 days for PR agency',
      category: 'Deliverables',
      metric: 'High',
      date: '2026-11-22',
      status: 'Resolved',
      tone: 'success',
    },
  ]);

  const sectionSearchParams = useSearchParams();
  const readyOnly = section === 'projects' && sectionSearchParams?.get('filter') === 'ready';
  const copy = SECTION_COPY[section];

  const { rows, kpis } = useMemo<{
    rows: ClientRow[];
    kpis: Array<{ label: string; value: string; detail: string }>;
  }>(() => {
    switch (section) {
      case 'projects': {
        const filteredProjects = readyOnly
          ? state.projects.filter((p) =>
              state.experiences.some(
                (e) => e.projectId === p.id && (e.status === 'published' || e.status === 'staging')
              )
            )
          : state.projects;
        const avgProgress = Math.round(
          filteredProjects.reduce((sum, p) => sum + p.progressPercent, 0) /
            Math.max(1, filteredProjects.length)
        );
        const publishedCount = filteredProjects.filter((p) => p.status === 'published').length;
        return {
          kpis: [
            { label: readyOnly ? 'Ready XR Projects' : 'Assigned Projects', value: String(filteredProjects.length), detail: readyOnly ? 'With live XR experiences' : 'Active & delivered' },
            { label: 'Average Completion', value: `${avgProgress}%`, detail: 'Across milestones' },
            { label: 'Published', value: String(publishedCount), detail: 'Live client deliverables' },
            {
              label: 'XR Experiences',
              value: String(state.experiences.length),
              detail: 'WebXR · WebAR · Tours · VizSplat',
            },
          ],
          rows: filteredProjects.map((p) => ({
            id: p.id,
            title: p.title,
            detail: `${p.code} · ${p.location} · ${p.typology}`,
            category: `${p.services.length} services · Key ${p.clientAccessCode}`,
            metric: `${p.progressPercent}%`,
            date: p.targetLaunchDate,
            status: formatLabel(p.status),
            tone: projectStatusTone(p.status),
            href: `/app/client/projects/${encodeURIComponent(p.id)}`,
          })),
        };
      }

      case 'meetings': {
        const scheduled = state.meetings.filter((m) => m.status === 'scheduled').length;
        const xrCount = state.meetings.filter((m) => m.channel === 'WebXR Co-Walkthrough').length;
        return {
          kpis: [
            { label: 'Total Sessions', value: String(state.meetings.length), detail: 'Reviews & walkthroughs' },
            { label: 'Upcoming', value: String(scheduled), detail: 'Confirmed on calendar' },
            { label: 'WebXR Co-Walkthroughs', value: String(xrCount), detail: 'Live spatial reviews' },
            { label: 'Studio Concierge', value: 'Synced', detail: 'Connected to Admin PM' },
          ],
          rows: state.meetings.map((m) => ({
            id: m.id,
            title: m.title,
            detail: `${m.clientName} · ${m.agenda}`,
            category: m.channel,
            metric: `${m.durationMinutes} min`,
            date: m.scheduledFor,
            status: formatLabel(m.status),
            tone: statusToneFromLabel(m.status),
            href: m.projectId ? `/app/client/projects/${encodeURIComponent(m.projectId)}` : undefined,
          })),
        };
      }

      case 'messages': {
        const msgRows: ClientRow[] = state.approvals.map((ap) => {
          const proj = state.projects.find((p) => p.id === ap.projectId);
          return {
            id: ap.id,
            title: ap.targetTitle,
            detail: `${ap.requestedBy} → ${ap.reviewerName}: ${ap.comment}`,
            category: proj ? `${proj.code} · ${proj.title}` : ap.projectId,
            metric: formatLabel(ap.targetType),
            date: new Date(ap.createdAt).toLocaleDateString(),
            status: formatLabel(ap.state),
            tone: statusToneFromLabel(ap.state),
            href: `/app/client/projects/${encodeURIComponent(ap.projectId)}/feedback`,
          };
        });
        return {
          kpis: [
            { label: 'Active Threads', value: String(msgRows.length), detail: 'Project review logs' },
            {
              label: 'Awaiting Reply',
              value: String(state.approvals.filter((a) => a.state === 'pending').length),
              detail: 'Pending client input',
            },
            {
              label: 'Changes Requested',
              value: String(state.approvals.filter((a) => a.state === 'changes_requested').length),
              detail: 'In artist revision',
            },
            {
              label: 'Approved',
              value: String(state.approvals.filter((a) => a.state === 'approved').length),
              detail: 'Signed off',
            },
          ],
          rows: msgRows,
        };
      }

      case 'invoices': {
        const totalPaid = state.invoices
          .filter((i) => i.status === 'paid')
          .reduce((s, i) => s + i.amountUsd, 0);
        const totalOpen = state.invoices
          .filter((i) => i.status !== 'paid')
          .reduce((s, i) => s + i.amountUsd, 0);
        return {
          kpis: [
            { label: 'Total Invoices', value: String(state.invoices.length), detail: 'Commission milestones' },
            { label: 'Settled', value: `$${totalPaid.toLocaleString('en-US')}`, detail: 'Paid in full' },
            { label: 'Open Balance', value: `$${totalOpen.toLocaleString('en-US')}`, detail: 'Issued / upcoming' },
            { label: 'Billing Currency', value: 'USD', detail: 'Wire & ACH supported' },
          ],
          rows: state.invoices.map((inv) => ({
            id: inv.id,
            title: `${inv.invoiceNumber} · ${inv.projectTitle}`,
            detail: `Issued ${inv.issuedDate} · Due ${inv.dueDate}`,
            category: inv.clientOrganization,
            metric: `$${inv.amountUsd.toLocaleString('en-US')}`,
            date: inv.dueDate,
            status: formatLabel(inv.status),
            tone: statusToneFromLabel(inv.status),
            href: `/app/client/projects/${encodeURIComponent(inv.projectId)}`,
          })),
        };
      }

      case 'payments': {
        const settled = state.invoices.filter((i) => i.status === 'paid');
        const settledUsd = settled.reduce((s, i) => s + i.amountUsd, 0);
        return {
          kpis: [
            { label: 'Settled Total', value: `$${settledUsd.toLocaleString('en-US')}`, detail: 'Verified receipts' },
            { label: 'Receipts Available', value: String(settled.length), detail: 'Downloadable PDF' },
            {
              label: 'Open Invoices',
              value: String(state.invoices.length - settled.length),
              detail: 'Pending milestone',
            },
            { label: 'Account Standing', value: 'Good', detail: 'Zero overdue balances' },
          ],
          rows: settled.map((inv) => ({
            id: `rcpt-${inv.id}`,
            title: `Receipt · ${inv.invoiceNumber} (${inv.projectTitle})`,
            detail: `Bank Wire Settlement · ${inv.clientOrganization}`,
            category: `REF-${inv.invoiceNumber}`,
            metric: `$${inv.amountUsd.toLocaleString('en-US')}`,
            date: inv.issuedDate,
            status: 'Paid',
            tone: 'success',
          })),
        };
      }

      case 'support':
      default:
        return {
          kpis: [
            {
              label: 'Open Requests',
              value: String(localTickets.filter((t) => t.status !== 'Resolved').length),
              detail: 'Active concierge cases',
            },
            {
              label: 'Resolved',
              value: String(localTickets.filter((t) => t.status === 'Resolved').length),
              detail: 'Completed assistance',
            },
            { label: 'XR Hardware Guide', value: 'Quest & Vision', detail: 'Browser-native WebXR' },
            { label: 'Portal Access Keys', value: String(state.projects.length), detail: 'Active codes' },
          ],
          rows: localTickets,
        };
    }
  }, [section, state, localTickets]);

  const uniqueStatuses = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => s.add(r.status));
    return Array.from(s);
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const statusOk = statusFilter === 'all' || row.status === statusFilter;
      const searchOk =
        !q ||
        row.title.toLowerCase().includes(q) ||
        row.detail.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [rows, search, statusFilter]);

  const handleComposerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerSubject.trim() || !composerBody.trim()) {
      showToast('Enter a subject and message details.', 'error');
      return;
    }

    if (section === 'messages') {
      const project = state.projects.find((p) => p.id === composerProjectId) || state.projects[0];
      if (project) {
        createApprovalRequest({
          projectId: project.id,
          projectServiceId: project.services[0]?.id || 'svc-general',
          targetTitle: composerSubject.trim(),
          targetType: 'deliverable',
          requestedBy: activeProfile.name,
          reviewerName: project.leadArchitect,
          comment: composerBody.trim(),
        });
      }
      showToast('Message posted to your Studio review log and synced to Admin.', 'success');
    } else {
      setLocalTickets((prev) => [
        {
          id: `SUP-${Math.floor(210 + Math.random() * 700)}`,
          title: composerSubject.trim(),
          detail: composerBody.trim(),
          category: 'Client Concierge',
          metric: 'Normal',
          date: new Date().toISOString().slice(0, 10),
          status: 'Open',
          tone: 'info',
        },
        ...prev,
      ]);
      showToast('Support request submitted to VizTR Concierge.', 'success');
    }

    setComposerSubject('');
    setComposerBody('');
    setComposerOpen(false);
  };

  const columns: Array<DataTableColumn<ClientRow>> = [
    {
      key: 'title',
      header: 'Item',
      render: (row) => (
        <div className="min-w-0">
          <div className="font-semibold text-[var(--vz-text-primary)]">{row.title}</div>
          <div className="text-xs text-[var(--vz-text-secondary)] truncate max-w-md">
            {row.detail}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: copy.categoryCol,
      render: (row) => (
        <span className="text-xs font-mono text-[var(--vz-text-secondary)]">{row.category}</span>
      ),
    },
    {
      key: 'metric',
      header: copy.metricCol,
      align: 'right',
      mono: true,
      render: (row) => <span className="font-semibold">{row.metric}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      align: 'right',
      mono: true,
      render: (row) => <span className="text-[var(--vz-text-secondary)]">{row.date}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusLabel tone={row.tone} label={row.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) => {
        if (section === 'invoices' || section === 'payments') {
          return (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                showToast(`Prepared PDF statement for ${row.title}.`, 'info')
              }
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </Button>
          );
        }
        if (row.href) {
          return (
            <Link
              href={row.href}
              className="inline-flex items-center gap-1 text-xs font-mono text-[var(--vz-accent)] hover:underline"
            >
              Open
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          );
        }
        return <span className="font-mono text-xs text-[var(--vz-text-tertiary)]">{row.id}</span>;
      },
    },
  ];

  return (
    <RoleLayout role="client">
      <div className="space-y-6">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
          actions={
            section === 'meetings' ? (
              <Button size="sm" onClick={() => setMeetingOpen(true)}>
                <Calendar className="w-3.5 h-3.5" />
                Schedule Review
              </Button>
            ) : section === 'messages' || section === 'support' ? (
              <Button size="sm" onClick={() => setComposerOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {section === 'messages' ? 'New Message' : 'Open Ticket'}
              </Button>
            ) : (
              <Link href="/request-quote">
                <Button size="sm">
                  New Commission
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            )
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <Surface key={kpi.label} padding="sm" className="space-y-1">
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">{kpi.label}</div>
              <div className="text-2xl font-display font-semibold font-mono tabular-nums">
                {kpi.value}
              </div>
              <div className="text-xs text-[var(--vz-text-secondary)]">{kpi.detail}</div>
            </Surface>
          ))}
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={`Filter ${copy.title.toLowerCase()}...`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 h-9 rounded-[var(--vz-radius-sm)] text-xs font-medium border transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)]'
                  : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
              }`}
            >
              All ({rows.length})
            </button>
            {uniqueStatuses.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 h-9 rounded-[var(--vz-radius-sm)] text-xs font-medium border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)]'
                    : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </FilterBar>

        {uiMode === 'error' ? (
          <ErrorState
            title={`Unable to load ${copy.title}`}
            description="A simulated preview error is active. Retry to restore this client view."
            onRetry={() => setUiMode('ready')}
          />
        ) : (
          <DataTable
            loading={uiMode === 'loading'}
            columns={columns}
            rows={filteredRows}
            rowKey={(row) => row.id}
            emptyTitle={`No ${copy.title.toLowerCase()} found`}
            emptyDescription="Adjust filters or create a new entry to populate this view."
          />
        )}
      </div>

      <ScheduleMeetingDialog open={meetingOpen} onClose={() => setMeetingOpen(false)} />

      <Dialog
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title={section === 'messages' ? 'Message Production Team' : 'Open Support Request'}
        description={
          section === 'messages'
            ? 'Post a review note or asset request directly into your commission approval thread.'
            : 'Request headset onboarding, archive download extensions, or access-code assistance.'
        }
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setComposerOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="client-composer-form">
              <Send className="w-3.5 h-3.5" />
              Submit
            </Button>
          </>
        }
      >
        <form id="client-composer-form" onSubmit={handleComposerSubmit} className="space-y-4">
          {section === 'messages' && (
            <Select
              id="msg-project"
              label="Commission"
              value={composerProjectId}
              onChange={(e) => setComposerProjectId(e.target.value)}
              options={state.projects.map((p) => ({
                value: p.id,
                label: `${p.code} · ${p.title}`,
              }))}
            />
          )}
          <Input
            id="msg-subject"
            label="Subject"
            required
            placeholder={
              section === 'messages'
                ? 'e.g. Exterior Twilight Plate #04 Sky Warmth'
                : 'e.g. Meta Quest 3 Sales Gallery Bookmark Setup'
            }
            value={composerSubject}
            onChange={(e) => setComposerSubject(e.target.value)}
          />
          <Textarea
            id="msg-body"
            label="Details"
            required
            placeholder="Share specific camera angles, materials, devices, or timelines..."
            value={composerBody}
            onChange={(e) => setComposerBody(e.target.value)}
          />
        </form>
      </Dialog>
    </RoleLayout>
  );
}

/* -------------------------------------------------------------------------- */
/*                           ClientProjectWorkspace                           */
/* -------------------------------------------------------------------------- */

const PROJECT_TABS: Array<{
  key: ClientProjectTabKey;
  label: string;
  path: string;
  icon: React.ElementType;
}> = [
  { key: 'overview', label: 'Overview', path: '', icon: FolderOpen },
  { key: 'renders', label: 'Still Renders', path: '/renders', icon: ImageIcon },
  { key: '3d-view', label: '3D View', path: '/3d-view', icon: Box },
  { key: 'webxr', label: 'WebXR', path: '/webxr', icon: Globe },
  { key: 'webar', label: 'WebAR', path: '/webar', icon: Layers },
  { key: 'virtual-tour', label: 'Virtual Tour', path: '/virtual-tour', icon: Compass },
  { key: 'vizsplat', label: 'VizSplat', path: '/vizsplat', icon: Sparkles },
  { key: 'files', label: 'Files', path: '/files', icon: FileText },
  { key: 'downloads', label: 'Downloads', path: '/downloads', icon: Download },
  { key: 'approvals', label: 'Approvals', path: '/approvals', icon: CheckCircle2 },
  { key: 'feedback', label: 'Feedback', path: '/feedback', icon: MessageSquare },
  { key: 'milestones', label: 'Milestones', path: '/milestones', icon: Calendar },
  { key: 'timeline', label: 'Timeline', path: '/timeline', icon: Calendar },
];

const TAB_TO_SERVICE_KEY: Partial<Record<ClientProjectTabKey, CanonicalServiceKey>> = {
  renders: 'still-renders',
  '3d-view': 'webxr',
  webxr: 'webxr',
  webar: 'webar',
  'virtual-tour': 'virtual-tour',
  vizsplat: 'vizsplat',
};

const TAB_FALLBACK_VIEWER: Record<string, { title: string; route: string; summary: string }> = {
  '3d-view': {
    title: 'Interactive 3D Architectural Viewer',
    route: '/xr-world/webxr',
    summary:
      'Orbit, inspect PBR material finishes, toggle daylight presets, and verify architectural proportions in real time.',
  },
  webxr: {
    title: 'WebXR Spatial Review',
    route: '/xr-world/webxr',
    summary:
      'Browser-native WebXR environment running across desktop, mobile, and standalone Quest / Vision-class headsets.',
  },
  webar: {
    title: 'WebAR Scale Model Placement',
    route: '/xr-world/webar',
    summary:
      'Place 1:500 tabletop or 1:1 on-site architectural models instantly via iOS QuickLook and Android WebXR.',
  },
  'virtual-tour': {
    title: '360° Interactive Virtual Tour',
    route: '/xr-world/virtual-tour',
    summary:
      'Multi-node panoramic architectural tour with calibrated floorplan radar, hotspots, and day-to-dusk lighting.',
  },
  vizsplat: {
    title: 'VizSplat Gaussian Splatting Viewer',
    route: '/xr-world/vizsplat',
    summary:
      'Photographic real-time neural radiance and Gaussian splat walkthrough powered by VizTR SuperSplat pipelines.',
  },
};

const SERVICE_TITLE_FALLBACKS: Record<string, string> = {
  'still-renders': '8K Still Renders',
  'walkthrough-animation': 'Walkthrough Cinema',
  webxr: 'Interactive WebXR',
  webar: 'Tabletop AR',
  'virtual-reality': 'Virtual Reality',
  'virtual-tour': 'Virtual Tour',
  vizsplat: 'VizSplat',
};

function formatEngineBadge(engine: string): string {
  const key = (engine || '').toLowerCase();
  if (key === 'playcanvas' || key === 'threejs' || key === 'iwsdk') {
    return 'Three.js & IWSDK';
  }
  if (key === 'vizsplat' || key === 'sparkjs') {
    return 'SparkJS 2.0 (SPZ)';
  }
  if (key === 'marzipano' || key === 'three-sphr' || key === 'sphr') {
    return 'Three.js SPHR (16K)';
  }
  return engine || 'Three.js & IWSDK';
}

function normalizeTabParam(raw: string | null, fallback: ClientProjectTabKey): ClientProjectTabKey {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === '3d' || normalized === '3d-view') return '3d-view';
  const valid: ClientProjectTabKey[] = [
    'overview',
    'renders',
    '3d-view',
    'webxr',
    'webar',
    'virtual-tour',
    'vizsplat',
    'files',
    'downloads',
    'approvals',
    'feedback',
    'milestones',
    'timeline',
  ];
  return valid.includes(normalized as ClientProjectTabKey)
    ? (normalized as ClientProjectTabKey)
    : fallback;
}

export function ClientProjectWorkspace({
  projectId,
  tab: initialTab,
}: {
  projectId: string;
  tab: ClientProjectTabKey;
}) {
  const searchParams = useSearchParams();
  const tab = normalizeTabParam(searchParams?.get('tab') ?? null, initialTab);
  const {
    state,
    uiMode,
    setUiMode,
    activeProfile,
    submitApprovalDecision,
    createApprovalRequest,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const project: Project | null = useMemo(() => {
    const normalized = decodeURIComponent(projectId).trim().toLowerCase();
    return (
      state.projects.find(
        (p) =>
          p.id.toLowerCase() === normalized ||
          p.slug.toLowerCase() === normalized ||
          p.code.toLowerCase() === normalized ||
          p.clientAccessCode.toLowerCase() === normalized
      ) ||
      state.projects[0] ||
      null
    );
  }, [state.projects, projectId]);

  const [shareExperience, setShareExperience] = useState<Experience | null | undefined>(undefined);
  const [lightboxPlate, setLightboxPlate] = useState<{
    title: string;
    src: string;
    version: string;
    resolution: string;
  } | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState('Exterior Daylight & Dusk Plates');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [revisionNoteMap, setRevisionNoteMap] = useState<Record<string, string>>({});

  if (!project) {
    return (
      <RoleLayout role="client">
        <EmptyState
          title="Commission not found"
          description="Return to your project directory to select an assigned VizTR commission."
          action={
            <Link href="/app/client/projects">
              <Button size="sm">Back to My Projects</Button>
            </Link>
          }
        />
      </RoleLayout>
    );
  }

  const basePath = `/app/client/projects/${encodeURIComponent(project.id)}`;
  const projectExperiences = state.experiences.filter((e) => e.projectId === project.id);
  const projectDeliverables = state.deliverables.filter((d) => d.projectId === project.id);
  const projectAssets = state.assets.filter((a) => a.projectId === project.id);
  const projectApprovals = state.approvals.filter((a) => a.projectId === project.id);

  const activeStageIndex = Math.min(
    SEVEN_STAGES.length - 1,
    Math.floor((project.progressPercent / 100) * SEVEN_STAGES.length)
  );

  const renderPlates =
    projectDeliverables.length > 0
      ? projectDeliverables.map((d, i) => ({
          id: d.id,
          title: d.title,
          src:
            i % 3 === 0
              ? '/images/viztr/hero-pavilion.jpg'
              : i % 3 === 1
              ? '/images/viztr/studio-interior.jpg'
              : '/images/viztr/studio-walkthrough.jpg',
          version: d.version,
          resolution: d.resolution || `${d.format.toUpperCase()} · ${d.fileSizeMb} MB`,
          status: d.status,
          downloadLabel: d.downloadLabel,
        }))
      : [
          {
            id: 'plate-1',
            title: `${project.title} — Exterior Dusk Hero Plate`,
            src: '/images/viztr/hero-pavilion.jpg',
            version: 'v3.0',
            resolution: '6000 × 3375 px',
            status: 'approved' as const,
            downloadLabel: `${project.code}_Exterior_6K.zip`,
          },
          {
            id: 'plate-2',
            title: `${project.title} — Interior Atrium Daylight`,
            src: '/images/viztr/studio-interior.jpg',
            version: 'v2.4',
            resolution: '6000 × 3375 px',
            status: 'pending' as const,
            downloadLabel: `${project.code}_Interior_6K.zip`,
          },
          {
            id: 'plate-3',
            title: `${project.title} — Arrival Sequence Keyframe`,
            src: '/images/viztr/studio-walkthrough.jpg',
            version: 'v1.8',
            resolution: '3840 × 2160 px',
            status: 'approved' as const,
            downloadLabel: `${project.code}_Walkthrough_4K.mp4`,
          },
        ];

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackComment.trim()) {
      showToast('Enter your review annotation or revision feedback.', 'error');
      return;
    }
    createApprovalRequest({
      projectId: project.id,
      projectServiceId: project.services[0]?.id || 'svc-client-review',
      targetTitle: feedbackTarget.trim() || `${project.title} Review Note`,
      targetType: tab === 'renders' ? 'deliverable' : 'experience',
      requestedBy: activeProfile.name,
      reviewerName: project.leadArchitect,
      comment: feedbackComment.trim(),
    });
    setFeedbackComment('');
    showToast('Revision note posted and synced to Admin / PM Approvals.', 'success');
  };

  const isSpatialTab =
    tab === '3d-view' ||
    tab === 'webxr' ||
    tab === 'webar' ||
    tab === 'virtual-tour' ||
    tab === 'vizsplat';

  const matchedServiceKey = TAB_TO_SERVICE_KEY[tab];
  const matchingExperiences = matchedServiceKey
    ? projectExperiences.filter((e) => e.serviceKey === matchedServiceKey)
    : projectExperiences;
  const primarySpatialExperience = matchingExperiences[0] || projectExperiences[0] || null;

  return (
    <RoleLayout role="client">
      <div className="space-y-6">
        <div className="space-y-3">
          <Link
            href="/app/client"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-tertiary)] hover:text-[var(--vz-accent)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Client Hub
          </Link>

          <PageHeader
            eyebrow={`${project.code} · ${project.clientOrganization}`}
            title={project.title}
            description={project.summary}
            meta={`${project.location} · ${project.typology} · Access Key ${project.clientAccessCode}`}
            actions={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(project.clientAccessCode);
                    }
                    showToast(`Copied Client Access Code ${project.clientAccessCode}.`, 'info');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  {project.clientAccessCode}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShareExperience(primarySpatialExperience)}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Share &amp; QR
                </Button>
                <Link href={`${basePath}/approvals`}>
                  <Button size="sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sign-Offs ({projectApprovals.filter((a) => a.state !== 'approved').length})
                  </Button>
                </Link>
              </>
            }
          />
        </div>

        {/* Project Tab Strip */}
        <div
          role="tablist"
          aria-label="Project sections"
          className="flex items-center gap-1 overflow-x-auto pb-2 border-b border-[var(--vz-border)]"
        >
          {PROJECT_TABS.map((t) => {
            const Icon = t.icon;
            const active = t.key === tab;
            return (
              <Link
                key={t.key}
                href={`${basePath}${t.path}`}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-[var(--vz-radius-sm)] text-xs whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-semibold'
                    : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-elevated)] font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </Link>
            );
          })}
        </div>

        {uiMode === 'error' ? (
          <ErrorState
            title="Unable to sync commission workspace"
            description="A simulated preview error is active. Retry to restore project deliverables and XR experiences."
            onRetry={() => setUiMode('ready')}
          />
        ) : tab === 'overview' ? (
          <div className="space-y-6">
            {/* 7-Stage Pipeline Strip */}
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="7-Stage Architectural Delivery Tracker"
                description={`Currently at Stage 0${activeStageIndex + 1} (${SEVEN_STAGES[activeStageIndex].name}) · ${project.progressPercent}% complete`}
                actions={
                  <StatusLabel
                    tone={projectStatusTone(project.status)}
                    label={formatLabel(project.status)}
                  />
                }
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {SEVEN_STAGES.map((stage, i) => {
                  const done = i < activeStageIndex;
                  const current = i === activeStageIndex;
                  return (
                    <div
                      key={stage.num}
                      className={`p-3 rounded-[var(--vz-radius-md)] border ${
                        current
                          ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)]'
                          : done
                          ? 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]'
                          : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className={current || done ? 'text-[var(--vz-accent)] font-semibold' : 'text-[var(--vz-text-tertiary)]'}>
                          {stage.num}
                        </span>
                        {done && <Check className="w-3.5 h-3.5 text-[var(--vz-success)]" />}
                      </div>
                      <div className="text-xs font-semibold text-[var(--vz-text-primary)] mt-1.5 leading-snug">
                        {stage.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Surface>

            {/* Scoped Services & Linked XR Experiences */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <SectionHeader
                  title="Commissioned Services"
                  description="Strict separation across VizTR Studio deliverables and interactive XR World experiences."
                />
                <Surface padding="none" className="divide-y divide-[var(--vz-border)]">
                  {project.services.map((svc) => (
                    <div key={svc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                          {svc.title || SERVICE_TITLE_FALLBACKS[svc.serviceKey] || 'Spatial Deliverable'}
                        </div>
                        <div className="text-xs text-[var(--vz-text-secondary)]">{svc.notes}</div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          {svc.pillar === 'studio' ? 'VizTR Studio' : 'VizTR XR World'} · Lead:{' '}
                          {svc.leadArtist} · Due {svc.targetDeliveryDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-[var(--vz-text-secondary)]">
                          {svc.progressPercent}%
                        </span>
                        <StatusLabel
                          tone={serviceStatusTone(svc.status)}
                          label={formatLabel(svc.status)}
                        />
                      </div>
                    </div>
                  ))}
                </Surface>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <SectionHeader
                  title="Interactive XR Builds"
                  description="Launch browser-native spatial reviews or copy a shareable QR code."
                />
                {projectExperiences.length === 0 ? (
                  <EmptyState
                    title="No XR experiences published yet"
                    description="Interactive WebXR, WebAR, Virtual Tour, or VizSplat builds attached to this commission will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {projectExperiences.map((exp) => (
                      <Surface key={exp.id} padding="sm" className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                              {exp.title}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                              {formatEngineBadge(exp.engine)} · {exp.config.hotspots.length} hotspot
                              {exp.config.hotspots.length === 1 ? '' : 's'}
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
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={exp.viewerRoute}>
                            <Button size="sm">
                              Launch Viewer
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setShareExperience(exp)}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Share &amp; QR
                          </Button>
                        </div>
                      </Surface>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'renders' ? (
          <div className="space-y-4">
            <SectionHeader
              title="High-Resolution Render Plates"
              description="Click any plate to inspect full-frame lighting, request revisions, or download the mastered archive."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {renderPlates.map((plate) => (
                <Surface key={plate.id} padding="none" className="overflow-hidden flex flex-col">
                  <button
                    type="button"
                    onClick={() => setLightboxPlate(plate)}
                    className="relative aspect-[16/10] bg-[var(--vz-bg-elevated)] block w-full group cursor-pointer overflow-hidden text-left"
                  >
                    <Image
                      src={plate.src}
                      alt={plate.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-300 group-hover:scale-103"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--vz-radius-sm)] bg-black/75 text-white text-xs font-medium">
                        <Eye className="w-3.5 h-3.5" />
                        Inspect Plate
                      </span>
                    </div>
                  </button>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                          {plate.title}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                          {plate.version} · {plate.resolution}
                        </div>
                      </div>
                      <StatusLabel
                        tone={statusToneFromLabel(plate.status)}
                        label={formatLabel(plate.status)}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vz-border)]">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          showToast(`Started download: ${plate.downloadLabel}`, 'success')
                        }
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </Button>
                      <Link href={`${basePath}/feedback`}>
                        <Button size="sm" variant="secondary">
                          Add Note
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Surface>
              ))}
            </div>
          </div>
        ) : isSpatialTab ? (
          <div className="space-y-5">
            {(() => {
              const fallback = TAB_FALLBACK_VIEWER[tab];
              const exp = matchingExperiences[0] || null;
              const activePub = exp
                ? exp.publishHistory.find((p) => p.id === exp.activePublishId) ||
                  exp.publishHistory[0] ||
                  null
                : null;
              const previewImg = SERVICE_PREVIEW_IMAGES[tab] || '/images/viztr/xr-webxr.jpg';
              const launchHref = activePub?.publicUrl || exp?.viewerRoute || fallback.route;

              return (
                <Surface padding="none" className="overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-6 relative min-h-[260px] bg-[var(--vz-bg-elevated)]">
                      <Image
                        src={previewImg}
                        alt={exp?.title || fallback.title}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs font-mono text-white">
                        <span>{exp ? exp.engine : tab.toUpperCase()}</span>
                        <span>{activePub ? activePub.version : 'Staging Preview'}</span>
                      </div>
                    </div>

                    <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--vz-accent)]">
                            XR World Delivery · {formatLabel(tab)}
                          </span>
                          <StatusLabel
                            tone={
                              exp?.status === 'published'
                                ? 'success'
                                : exp?.status === 'staging'
                                ? 'warning'
                                : 'info'
                            }
                            label={exp ? formatLabel(exp.status) : 'Preview Ready'}
                          />
                        </div>
                        <h2 className="font-display text-2xl font-semibold text-[var(--vz-text-primary)]">
                          {exp?.title || `${project.title} — ${fallback.title}`}
                        </h2>
                        <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                          {activePub?.releaseNotes || fallback.summary}
                        </p>

                        {exp && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                            <div className="p-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
                              <div className="text-[10px] font-mono text-[var(--vz-text-tertiary)]">
                                Camera Preset
                              </div>
                              <div className="text-xs font-medium mt-0.5 truncate">
                                {exp.config.cameraPresetName}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
                              <div className="text-[10px] font-mono text-[var(--vz-text-tertiary)]">
                                Lighting
                              </div>
                              <div className="text-xs font-medium mt-0.5 truncate">
                                {formatLabel(exp.config.environmentPreset)}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
                              <div className="text-[10px] font-mono text-[var(--vz-text-tertiary)]">
                                Hotspots / FOV
                              </div>
                              <div className="text-xs font-mono tabular-nums mt-0.5">
                                {exp.config.hotspots.length} pts · {exp.config.fov}°
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--vz-border)]">
                        <Link href={launchHref}>
                          <Button>
                            Open Live Experience
                            <ArrowUpRight className="w-4 h-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="secondary"
                          onClick={() => setShareExperience(exp)}
                        >
                          <QrCode className="w-4 h-4" />
                          Share Link &amp; QR
                        </Button>
                      </div>
                    </div>
                  </div>
                </Surface>
              );
            })()}

            {/* Experience Hotspots & Annotations */}
            {primarySpatialExperience && primarySpatialExperience.config.hotspots.length > 0 && (
              <Surface padding="md" className="space-y-3">
                <SectionHeader
                  title="Configured Spatial Hotspots"
                  description="Interactive points of interest authored in Experience Config."
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {primarySpatialExperience.config.hotspots.map((hs) => (
                    <div
                      key={hs.id}
                      className="p-3.5 rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--vz-text-primary)]">
                          {hs.label}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--vz-accent)]">
                          {formatLabel(hs.category)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)]">{hs.description}</p>
                    </div>
                  ))}
                </div>
              </Surface>
            )}
          </div>
        ) : tab === 'files' || tab === 'downloads' ? (
          <div className="space-y-5">
            <SectionHeader
              title={tab === 'downloads' ? 'Final Approved Downloads' : 'Project Files & Asset Ledger'}
              description="Verified deliverables and checksum-tracked derivatives prepared for your organization."
            />
            <DataTable
              rowKey={(row) => row.id}
              rows={[
                ...projectDeliverables.map((d) => ({
                  id: d.id,
                  name: d.title,
                  meta: `${d.downloadLabel} · Uploaded by ${d.uploadedBy}`,
                  format: `${d.format.toUpperCase()} · ${d.version}`,
                  size: `${d.fileSizeMb} MB`,
                  status: formatLabel(d.status),
                  tone: statusToneFromLabel(d.status),
                })),
                ...projectAssets.map((a) => ({
                  id: a.id,
                  name: a.name,
                  meta: `${a.storagePath} · sha:${a.checksumShort}`,
                  format: `${a.format.toUpperCase()} · ${a.version}`,
                  size: `${a.sizeMb.toFixed(1)} MB`,
                  status: a.classification === 'original_master' ? 'Master' : 'Derivative',
                  tone: (a.classification === 'original_master' ? 'info' : 'success') as StatusTone,
                })),
              ]}
              columns={[
                {
                  key: 'name',
                  header: 'File / Deliverable',
                  render: (row) => (
                    <div>
                      <div className="font-semibold text-[var(--vz-text-primary)]">{row.name}</div>
                      <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                        {row.meta}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'format',
                  header: 'Format',
                  mono: true,
                  render: (row) => row.format,
                },
                {
                  key: 'size',
                  header: 'Size',
                  align: 'right',
                  mono: true,
                  render: (row) => row.size,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => <StatusLabel tone={row.tone} label={row.status} />,
                },
                {
                  key: 'dl',
                  header: 'Download',
                  align: 'right',
                  render: (row) => (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        showToast(`Downloading ${row.name} (${row.size}).`, 'success')
                      }
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </Button>
                  ),
                },
              ]}
              emptyTitle="No files available yet"
              emptyDescription="Approved renders, walkthrough exports, and tour bundles will appear here as they are delivered."
            />
          </div>
        ) : tab === 'approvals' || tab === 'feedback' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Approval Gates List */}
            <div className="lg:col-span-7 space-y-4">
              <SectionHeader
                title="Revision & Sign-Off Gates"
                description="Approving or requesting revisions immediately updates the Admin / PM approvals ledger."
              />
              {projectApprovals.length === 0 ? (
                <EmptyState
                  title="No approval gates yet"
                  description="Submit a review note on the right or await the next Studio milestone upload."
                />
              ) : (
                <div className="space-y-3">
                  {projectApprovals.map((ap) => (
                    <Surface key={ap.id} padding="md" className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                            {ap.targetTitle}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                            {formatLabel(ap.targetType)} · Requested by {ap.requestedBy} ·{' '}
                            {new Date(ap.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <StatusLabel
                          tone={statusToneFromLabel(ap.state)}
                          label={formatLabel(ap.state)}
                        />
                      </div>

                      <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                        {ap.comment}
                      </p>

                      <div className="pt-2 border-t border-[var(--vz-border)] space-y-2.5">
                        <input
                          type="text"
                          value={revisionNoteMap[ap.id] || ''}
                          onChange={(e) =>
                            setRevisionNoteMap((prev) => ({
                              ...prev,
                              [ap.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional sign-off note or revision instruction..."
                          className="w-full h-9 px-3 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              const note =
                                revisionNoteMap[ap.id]?.trim() ||
                                'Client requested lighting/material revisions from portal.';
                              submitApprovalDecision(
                                ap.id,
                                'changes_requested',
                                note,
                                activeProfile.name
                              );
                              setRevisionNoteMap((prev) => ({ ...prev, [ap.id]: '' }));
                              showToast(`Requested revisions for "${ap.targetTitle}".`, 'info');
                            }}
                          >
                            <X className="w-3.5 h-3.5" />
                            Request Revisions
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => {
                              const note =
                                revisionNoteMap[ap.id]?.trim() ||
                                'Approved by client stakeholder for final delivery.';
                              submitApprovalDecision(
                                ap.id,
                                'approved',
                                note,
                                activeProfile.name
                              );
                              setRevisionNoteMap((prev) => ({ ...prev, [ap.id]: '' }));
                              showToast(`Approved "${ap.targetTitle}".`, 'success');
                            }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve Sign-Off
                          </Button>
                        </div>
                      </div>
                    </Surface>
                  ))}
                </div>
              )}
            </div>

            {/* Submit Structured Feedback Form */}
            <Surface padding="md" className="lg:col-span-5 space-y-4">
              <SectionHeader
                title="Submit Review Annotation"
                description="Log camera, material, or XR interactivity feedback directly to your VizTR director."
              />
              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                <Input
                  id="fb-target"
                  label="Deliverable or Scene Area"
                  value={feedbackTarget}
                  onChange={(e) => setFeedbackTarget(e.target.value)}
                />
                <Textarea
                  id="fb-note"
                  label="Annotation & Direction"
                  required
                  placeholder="Describe desired warm dusk exposure, travertine sheen, hotspot placement, or furniture styling..."
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                />
                <Button type="submit" size="sm" className="w-full">
                  <Send className="w-3.5 h-3.5" />
                  Post Feedback to Studio
                </Button>
              </form>
            </Surface>
          </div>
        ) : (
          /* MILESTONES & TIMELINE */
          <div className="space-y-6">
            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Commission Milestones"
                description={`Start ${project.startDate} · Target Delivery ${project.targetLaunchDate} · Lead Architect ${project.leadArchitect}`}
              />
              <div className="divide-y divide-[var(--vz-border)]">
                {project.milestones.map((ms, idx) => (
                  <div
                    key={ms.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-3">
                      <span className="font-mono text-xs text-[var(--vz-accent)] font-semibold pt-0.5">
                        0{idx + 1}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                          {ms.title}
                        </div>
                        <div className="text-xs text-[var(--vz-text-secondary)]">
                          Owner: {ms.owner} · Due <span className="font-mono">{ms.dueDate}</span>
                        </div>
                      </div>
                    </div>
                    <StatusLabel
                      tone={
                        ms.status === 'completed'
                          ? 'success'
                          : ms.status === 'active'
                          ? 'info'
                          : 'neutral'
                      }
                      label={formatLabel(ms.status)}
                    />
                  </div>
                ))}
              </div>
            </Surface>

            <Surface padding="md" className="space-y-4">
              <SectionHeader
                title="Standard 7-Stage Production Blueprint"
                description="Full architectural pipeline from BIM ingestion through interactive XR publication."
              />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {SEVEN_STAGES.map((stage, i) => (
                  <div
                    key={stage.num}
                    className="p-3.5 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[var(--vz-accent)]">
                        Stage {stage.num}
                      </span>
                      <StatusLabel
                        tone={
                          i < activeStageIndex
                            ? 'success'
                            : i === activeStageIndex
                            ? 'info'
                            : 'neutral'
                        }
                        label={
                          i < activeStageIndex
                            ? 'Complete'
                            : i === activeStageIndex
                            ? 'Active'
                            : 'Upcoming'
                        }
                      />
                    </div>
                    <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                      {stage.name}
                    </div>
                    <p className="text-xs text-[var(--vz-text-secondary)]">{stage.desc}</p>
                  </div>
                ))}
              </div>
            </Surface>
          </div>
        )}
      </div>

      {/* Share & QR Code Modal */}
      {shareExperience !== undefined && (
        <ExperienceShareDialog
          open={shareExperience !== undefined}
          onClose={() => setShareExperience(undefined)}
          project={project}
          experience={shareExperience}
        />
      )}

      {/* Render Lightbox Modal */}
      {lightboxPlate && (
        <Dialog
          open={Boolean(lightboxPlate)}
          onClose={() => setLightboxPlate(null)}
          title={lightboxPlate.title}
          description={`${lightboxPlate.version} · ${lightboxPlate.resolution}`}
          maxWidthClass="max-w-4xl"
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setLightboxPlate(null)}>
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  showToast(`Started high-res download for ${lightboxPlate.title}.`, 'success');
                  setLightboxPlate(null);
                }}
              >
                <Download className="w-3.5 h-3.5" />
                Download Master Plate
              </Button>
            </>
          }
        >
          <div className="relative aspect-[16/10] w-full rounded-[var(--vz-radius-md)] overflow-hidden bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
            <Image
              src={lightboxPlate.src}
              alt={lightboxPlate.title}
              fill
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
        </Dialog>
      )}
    </RoleLayout>
  );
}
