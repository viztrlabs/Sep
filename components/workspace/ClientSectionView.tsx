'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import RoleLayout from '@/app/app/RoleLayout';
import WorkspaceDataTable, { StatusBadge } from '@/components/workspace/WorkspaceDataTable';
import {
  ArrowUpRight,
  Box,
  Calendar,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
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
  tag: string;
  amountOrMeta: string;
  date: string;
  status: string;
  href?: string;
}

const CLIENT_SECTION_DATA: Record<
  ClientSectionKey,
  { title: string; subtitle: string; rows: ClientRow[]; filters: string[] }
> = {
  projects: {
    title: 'My Projects',
    subtitle: 'Your tenant-isolated architectural visualization and XR commissions.',
    filters: ['In Progress', 'In Review', 'Published'],
    rows: [
      { id: 'VIZTR-882', title: 'Nordic Cliffside Pavilion', detail: 'Still Renders (Exterior & Interior)', tag: 'Studio', amountOrMeta: '75% Complete', date: '2026-11-25', status: 'In Review', href: '/app/client/projects/VIZTR-882' },
      { id: 'VIZTR-884', title: 'Glass Pavilion WebXR Deck', detail: 'Interactive WebXR + WebAR Showcase', tag: 'XR World', amountOrMeta: '100% Ready', date: '2026-11-24', status: 'Published', href: '/app/client/projects/VIZTR-884' },
    ],
  },
  meetings: {
    title: 'Scheduled Meetings',
    subtitle: 'Design reviews, camera sign-offs, and live spatial walkthroughs.',
    filters: ['Confirmed', 'Pending'],
    rows: [
      { id: 'MTG-112', title: 'Lighting & Material Sign-Off — Nordic Pavilion', detail: 'Lead Director: Elena Rostova', tag: 'Video Call', amountOrMeta: '45 min', date: '2026-11-27 14:00', status: 'Confirmed' },
      { id: 'MTG-113', title: 'WebXR Spatial Walkthrough Review', detail: 'XR Engineer: Chloe Zhang', tag: 'Live XR', amountOrMeta: '60 min', date: '2026-11-29 10:30', status: 'Pending' },
    ],
  },
  messages: {
    title: 'Studio Messages',
    subtitle: 'Direct project communication with your assigned VizTR production team.',
    filters: ['New', 'Complete'],
    rows: [
      { id: 'MSG-01', title: 'Twilight Exterior v3 Renders Uploaded', detail: 'Elena Rostova · VIZTR-882', tag: 'Deliverable', amountOrMeta: '4 Images', date: '2h ago', status: 'New', href: '/app/client/projects/VIZTR-882/renders' },
      { id: 'MSG-02', title: 'WebXR Share Link Published for Stakeholder Review', detail: 'Chloe Zhang · VIZTR-884', tag: 'XR World', amountOrMeta: 'Live URL', date: '1d ago', status: 'Complete', href: '/app/client/projects/VIZTR-884/webxr' },
    ],
  },
  invoices: {
    title: 'Invoices',
    subtitle: 'Project milestone invoices and downloadable billing statements.',
    filters: ['Pending', 'Paid'],
    rows: [
      { id: 'INV-2026-089', title: 'Nordic Cliffside Pavilion — Milestone 2 (50%)', detail: 'Due Dec 5, 2026', tag: 'Still Renders', amountOrMeta: '$24,250', date: '2026-11-20', status: 'Pending' },
      { id: 'INV-2026-071', title: 'Nordic Cliffside Pavilion — Deposit (50%)', detail: 'Paid via Wire Transfer', tag: 'Still Renders', amountOrMeta: '$24,250', date: '2026-10-28', status: 'Paid' },
    ],
  },
  payments: {
    title: 'Payment History',
    subtitle: 'Settled wire transfers and milestone receipts.',
    filters: ['Paid'],
    rows: [
      { id: 'PAY-7702', title: 'Deposit Settlement — INV-2026-071', detail: 'Bank Wire · Ref #VZ-9981', tag: 'Receipt Ready', amountOrMeta: '$24,250', date: '2026-10-28', status: 'Paid' },
    ],
  },
  support: {
    title: 'Client Support',
    subtitle: 'Request signed asset downloads, headset onboarding, or delivery adjustments.',
    filters: ['In Progress', 'Complete'],
    rows: [
      { id: 'TKT-201', title: 'Meta Quest 3 WebXR bookmark instructions', detail: 'Resolved by XR Support Desk', tag: 'WebXR', amountOrMeta: '18m reply', date: '2026-11-22', status: 'Complete' },
    ],
  },
  profile: {
    title: 'Client Account Profile',
    subtitle: 'Organization details, portal security, and notification preferences.',
    filters: ['Active'],
    rows: [
      { id: 'PRF-01', title: 'Tenant-Isolated Client Access', detail: 'Row-Level Security verified per project membership', tag: 'Security', amountOrMeta: 'Protected', date: 'Active', status: 'Active' },
      { id: 'PRF-02', title: 'Deliverable Approval Notifications', detail: 'Email alerts on new render packs and XR publishes', tag: 'Preferences', amountOrMeta: 'Enabled', date: 'Active', status: 'Active' },
    ],
  },
};

export function ClientSectionView({ section }: { section: ClientSectionKey }) {
  const config = CLIENT_SECTION_DATA[section];
  const [rows, setRows] = useState<ClientRow[]>(config.rows);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace?scope=client', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.success || !payload.configured) return;
        if (section === 'projects' && Array.isArray(payload.projects) && payload.projects.length > 0) {
          setRows(
            payload.projects.map((p: any) => ({
              id: p.id,
              title: p.name,
              detail: p.service_slug || 'Visualization Project',
              tag: p.code || 'Project',
              amountOrMeta: `${p.progress ?? 0}% Complete`,
              date: p.updated_at ? new Date(p.updated_at).toLocaleDateString() : '—',
              status: p.status || 'In Progress',
              href: `/app/client/projects/${p.id}`,
            }))
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [section]);

  return (
    <RoleLayout role="client">
      <WorkspaceDataTable<ClientRow>
        title={config.title}
        subtitle={config.subtitle}
        rows={rows}
        loading={loading}
        searchKeys={['id', 'title', 'detail', 'tag', 'status']}
        statusFilters={config.filters}
        primaryAction={{ label: 'Request New Commission', href: '/request-quote' }}
        columns={[
          {
            key: 'title',
            label: 'Item',
            render: (row) => (
              <div>
                <div className="font-semibold text-[#14171A] dark:text-white">{row.title}</div>
                <div className="text-[11px] font-mono text-neutral-500">{row.detail}</div>
              </div>
            ),
          },
          {
            key: 'tag',
            label: 'Category',
            render: (row) => <span className="font-mono text-[11px]">{row.tag}</span>,
          },
          {
            key: 'amountOrMeta',
            label: 'Metric',
            align: 'right',
            render: (row) => <span className="font-mono font-semibold">{row.amountOrMeta}</span>,
          },
          {
            key: 'date',
            label: 'Date',
            align: 'right',
            render: (row) => <span className="font-mono text-neutral-500">{row.date}</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            key: 'open',
            label: 'View',
            align: 'right',
            render: (row) =>
              row.href ? (
                <Link
                  href={row.href}
                  className="inline-flex items-center gap-1 text-[#0B7A8C] dark:text-[#63D7E8] hover:underline font-mono text-[11px]"
                >
                  Open <ArrowUpRight className="w-3 h-3" />
                </Link>
              ) : (
                <span className="font-mono text-[11px] text-neutral-400">{row.id}</span>
              ),
          },
        ]}
      />
    </RoleLayout>
  );
}

const PROJECT_TABS: Array<{ key: ClientProjectTabKey; label: string; path: string; icon: React.ElementType }> = [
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

export function ClientProjectWorkspace({
  projectId,
  tab,
}: {
  projectId: string;
  tab: ClientProjectTabKey;
}) {
  const [forbidden, setForbidden] = useState(false);
  const [projectName, setProjectName] = useState(`Project ${projectId}`);
  const [feedbackInput, setFeedbackInput] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [feedbackList, setFeedbackList] = useState<Array<{ id: string; text: string; date: string }>>([
    { id: 'fb-1', text: 'Warm dusk exposure on the south glass facade looks spot-on. Approved for 8K master pass.', date: '2026-11-24' },
  ]);

  useEffect(() => {
    let active = true;
    fetch(`/api/workspace/projects/${encodeURIComponent(projectId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 403) {
          setForbidden(true);
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.project?.name) setProjectName(data.project.name);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId]);

  const submitProjectAction = async (action: 'approve' | 'feedback') => {
    const note = action === 'approve' ? 'Client approved current milestone deliverables.' : feedbackInput.trim();
    if (!note) return;

    try {
      const res = await fetch(`/api/workspace/projects/${encodeURIComponent(projectId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note }),
      });
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (action === 'feedback') {
        setFeedbackList((prev) => [{ id: `fb-${Date.now()}`, text: note, date: 'Just now' }, ...prev]);
        setFeedbackInput('');
        setStatusMessage('Review note saved to project audit log.');
      } else {
        setStatusMessage('Milestone approval recorded.');
      }
    } catch {
      setStatusMessage('Saved locally; sign in to sync with Supabase.');
    }
  };

  if (forbidden) {
    return (
      <RoleLayout role="client">
        <div className="max-w-lg mx-auto mt-16 rounded-2xl bg-white dark:bg-[#161A1E] border border-rose-500/30 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-display font-semibold">Project Access Restricted (403)</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Your account does not belong to project <span className="font-mono">{projectId}</span>. Client workspaces are strictly isolated per project membership.
          </p>
          <Link
            href="/app/client/projects"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold"
          >
            Return to My Projects
          </Link>
        </div>
      </RoleLayout>
    );
  }

  const basePath = `/app/client/projects/${encodeURIComponent(projectId)}`;

  return (
    <RoleLayout role="client">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-[#0B7A8C] dark:text-[#63D7E8]">
              Client Project Workspace · {projectId}
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold mt-1">{projectName}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => submitProjectAction('approve')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve Milestone
            </button>
          </div>
        </div>

        {/* Project Tab Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-black/10 dark:border-white/10">
          {PROJECT_TABS.map((t) => {
            const Icon = t.icon;
            const active = t.key === tab;
            return (
              <Link
                key={t.key}
                href={`${basePath}${t.path}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </Link>
            );
          })}
        </div>

        {statusMessage && (
          <div className="px-4 py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMessage}
          </div>
        )}

        {/* Tab-Specific Interactive Surface */}
        {tab === 'renders' || tab === 'overview' ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: 'Exterior Twilight Master — 8K', src: '/images/viztr/hero-pavilion.jpg', tag: 'Still Renders · v3' },
              { title: 'Interior Living Atrium — Daylight', src: '/images/viztr/studio-interior.jpg', tag: 'Still Renders · v3' },
              { title: 'Walkthrough Keyframe — Arrival Sequence', src: '/images/viztr/studio-walkthrough.jpg', tag: 'Walkthrough · 4K' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl overflow-hidden bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10"
              >
                <div className="relative aspect-[16/10] bg-black/10">
                  <Image
                    src={item.src}
                    alt={item.title}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-[11px] font-mono text-neutral-500">{item.tag}</div>
                  </div>
                  <StatusBadge status="Approved" />
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'webxr' || tab === 'webar' || tab === 'virtual-tour' || tab === 'vizsplat' || tab === '3d-view' ? (
          <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="text-[11px] font-mono uppercase tracking-widest text-[#0B7A8C] dark:text-[#63D7E8]">
                XR World Interactive Delivery · {tab.toUpperCase()}
              </div>
              <h2 className="text-xl font-display font-semibold">Launch Interactive Spatial Viewer</h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Inspect real-time materials, lighting, and scale directly inside your browser or connected XR headset with zero software installation.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href={
                  tab === 'virtual-tour'
                    ? '/xr-world/virtual-tour'
                    : tab === 'vizsplat'
                      ? '/xr-world/vizsplat'
                      : tab === 'webar'
                        ? '/xr-world/webar'
                        : '/xr-world/webxr'
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold hover:opacity-90"
              >
                Open Live Experience
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : tab === 'feedback' ? (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-4">
              <h2 className="text-base font-display font-semibold">Submit Revision Note</h2>
              <textarea
                rows={4}
                value={feedbackInput}
                onChange={(e) => setFeedbackInput(e.target.value)}
                placeholder="Describe camera angle, lighting, or material refinements..."
                className="w-full rounded-lg p-3 text-xs bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 focus:outline-none focus:border-[#0B7A8C] dark:focus:border-[#63D7E8]"
              />
              <button
                type="button"
                onClick={() => submitProjectAction('feedback')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#101316] text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Post Feedback
              </button>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 p-5 space-y-3">
              <h2 className="text-base font-display font-semibold">Review Log</h2>
              {feedbackList.map((item) => (
                <div key={item.id} className="p-3 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 space-y-1">
                  <p className="text-xs">{item.text}</p>
                  <div className="text-[10px] font-mono text-neutral-500">{item.date}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-white dark:bg-[#161A1E] border border-black/10 dark:border-white/10 divide-y divide-black/10 dark:divide-white/10">
            {[
              { name: '01 · Clay Geometry & Camera Framing', meta: 'Signed off · 2026-11-12', status: 'Complete' },
              { name: '02 · Material & Lighting Look-Dev', meta: 'Delivered · 2026-11-20', status: 'Approved' },
              { name: '03 · 8K Master Renders & WebXR Export', meta: 'Ready for Client Sign-Off', status: 'In Review' },
              { name: '04 · Final Archive & Signed Downloads', meta: 'Private Bucket · viztr-private', status: 'Pending' },
            ].map((row) => (
              <div key={row.name} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">{row.name}</div>
                  <div className="text-[11px] font-mono text-neutral-500">{row.meta}</div>
                </div>
                <StatusBadge status={row.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </RoleLayout>
  );
}
