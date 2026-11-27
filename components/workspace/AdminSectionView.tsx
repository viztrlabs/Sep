'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import WorkspaceDataTable, { StatusBadge, type WorkspaceKpi } from '@/components/workspace/WorkspaceDataTable';
import DashboardPerformanceSection from '@/components/workspace/DashboardPerformanceSection';
import { ALL_SERVICES } from '@/data/viztr-catalog';
import { Check, ExternalLink, X } from 'lucide-react';

export type AdminSectionKey =
  | 'projects'
  | 'leads'
  | 'clients'
  | 'team'
  | 'quotes'
  | 'invoices'
  | 'payments'
  | 'files'
  | 'approvals'
  | 'meetings'
  | 'support'
  | 'analytics'
  | 'settings';

interface AdminRow {
  id: string;
  primary: string;
  secondary: string;
  category: string;
  metric: string;
  date: string;
  status: string;
  href?: string;
}

const DEFAULT_ROWS: Record<AdminSectionKey, AdminRow[]> = {
  projects: [
    { id: 'VIZTR-882', primary: 'Nordic Cliffside Pavilion', secondary: 'Nordic Monolith Architects', category: 'Still Renders', metric: '$48,500', date: '2026-11-18', status: 'In Progress', href: '/app/client/projects/VIZTR-882' },
    { id: 'VIZTR-883', primary: 'Azure Horizon Residences', secondary: 'Vance Luxury Developments', category: 'Walkthrough & Animation', metric: '$89,000', date: '2026-11-22', status: 'In Review', href: '/app/client/projects/VIZTR-883' },
    { id: 'VIZTR-884', primary: 'Glass Pavilion WebXR Deck', secondary: 'Apex Spatial Group', category: 'WebXR', metric: '$62,000', date: '2026-11-24', status: 'Approved', href: '/app/client/projects/VIZTR-884' },
    { id: 'VIZTR-885', primary: 'Atrium Heritage VizSplat', secondary: 'Kengo Studio Partners', category: 'VizSplat', metric: '$34,000', date: '2026-11-25', status: 'Published', href: '/app/client/projects/VIZTR-885' },
  ],
  leads: [
    { id: 'LD-401', primary: 'Marina Bay Mixed-Use Tower', secondary: 's.chen@meridian-arch.com', category: 'Still Renders', metric: '$40k–$75k', date: '2026-11-25', status: 'New' },
    { id: 'LD-402', primary: 'Alpine Wellness Sanctuary', secondary: 'l.meyer@helvetia.ch', category: 'Virtual Tour', metric: '$25k–$40k', date: '2026-11-24', status: 'In Review' },
    { id: 'LD-403', primary: 'Flagship Showroom AR Configurator', secondary: 'd.patel@forma-retail.io', category: 'WebAR', metric: '$50k+', date: '2026-11-21', status: 'Approved' },
  ],
  clients: [
    { id: 'CL-101', primary: 'Nordic Monolith Architects', secondary: 'Oslo · Enterprise VIP', category: '3 Active Projects', metric: '$142,000', date: '2025-04-12', status: 'Active' },
    { id: 'CL-102', primary: 'Vance Luxury Developments', secondary: 'Dubai · Retainer Partner', category: '2 Active Projects', metric: '$218,500', date: '2025-06-08', status: 'Active' },
    { id: 'CL-103', primary: 'Apex Spatial Group', secondary: 'London · Standard Studio', category: '1 Active Project', metric: '$62,000', date: '2026-01-19', status: 'In Review' },
  ],
  team: [
    { id: 'TM-01', primary: 'Elena Rostova', secondary: 'Principal ArchViz Director', category: 'Admin', metric: '8 Projects', date: 'Active Now', status: 'Active' },
    { id: 'TM-02', primary: 'Kenji Takahashi', secondary: 'Lead Lighting & Still Artist', category: 'Team', metric: '5 Projects', date: 'Active Now', status: 'Active' },
    { id: 'TM-03', primary: 'Chloe Zhang', secondary: 'WebXR / Three.js Engineer', category: 'Team', metric: '4 Projects', date: '2h ago', status: 'Active' },
    { id: 'TM-04', primary: 'Damon Morales', secondary: 'VizSplat & Photogrammetry Lead', category: 'Editor', metric: '6 Projects', date: '1h ago', status: 'Active' },
  ],
  quotes: [
    { id: 'QT-901', primary: 'Marina Bay Exterior + Interior Suite (12 Stills)', secondary: 'Meridian Architecture', category: 'Still Renders', metric: '$32,400', date: '2026-11-25', status: 'Pending' },
    { id: 'QT-902', primary: 'Alpine Resort 90s Film + 360° Virtual Tour', secondary: 'Helvetia Hospitality', category: 'Walkthrough & Animation', metric: '$54,000', date: '2026-11-23', status: 'In Review' },
    { id: 'QT-903', primary: 'Pavilion WebXR + WebAR Twin', secondary: 'Apex Spatial Group', category: 'WebXR', metric: '$62,000', date: '2026-11-14', status: 'Approved' },
  ],
  invoices: [
    { id: 'INV-2026-089', primary: 'Nordic Cliffside Pavilion — Milestone 2 (50%)', secondary: 'Nordic Monolith Architects', category: 'Still Renders', metric: '$24,250', date: 'Due 2026-12-05', status: 'Pending' },
    { id: 'INV-2026-084', primary: 'Azure Horizon — Final Film Delivery', secondary: 'Vance Luxury Developments', category: 'Walkthrough & Animation', metric: '$44,500', date: 'Paid 2026-11-19', status: 'Paid' },
    { id: 'INV-2026-079', primary: 'Atrium Heritage VizSplat Capture', secondary: 'Kengo Studio Partners', category: 'VizSplat', metric: '$34,000', date: 'Paid 2026-11-12', status: 'Paid' },
  ],
  payments: [
    { id: 'PAY-7712', primary: 'Wire Transfer — Vance Luxury Developments', secondary: 'INV-2026-084', category: 'Bank Wire', metric: '$44,500', date: '2026-11-19', status: 'Paid' },
    { id: 'PAY-7708', primary: 'ACH Settlement — Kengo Studio Partners', secondary: 'INV-2026-079', category: 'ACH', metric: '$34,000', date: '2026-11-12', status: 'Paid' },
    { id: 'PAY-7702', primary: 'Deposit 50% — Nordic Monolith Architects', secondary: 'INV-2026-071', category: 'Bank Wire', metric: '$24,250', date: '2026-10-28', status: 'Paid' },
  ],
  files: [
    { id: 'AST-501', primary: 'nordic-pavilion-twilight-8k.tiff', secondary: 'viztr-private/projects/VIZTR-882', category: 'Still Renders', metric: '184 MB', date: '2026-11-24', status: 'Active' },
    { id: 'AST-502', primary: 'glass-pavilion-draco.glb', secondary: 'viztr-private/projects/VIZTR-884', category: 'WebXR', metric: '28.4 MB', date: '2026-11-23', status: 'Published' },
    { id: 'AST-503', primary: 'atrium-heritage-clean.spz', secondary: 'viztr-public/experiences/atrium', category: 'VizSplat', metric: '64.2 MB', date: '2026-11-22', status: 'Published' },
  ],
  approvals: [
    { id: 'APR-301', primary: 'Exterior Dusk Camera Pack (04 Views)', secondary: 'VIZTR-882 · Nordic Monolith', category: 'Still Renders', metric: 'v3 Final', date: '2026-11-25', status: 'Pending' },
    { id: 'APR-302', primary: 'Walkthrough Color Grade & Foley Cut', secondary: 'VIZTR-883 · Vance Luxury', category: 'Walkthrough & Animation', metric: 'v2 Cut', date: '2026-11-24', status: 'In Review' },
    { id: 'APR-303', primary: 'WebXR Material Swapper & Lighting Preset', secondary: 'VIZTR-884 · Apex Spatial', category: 'WebXR', metric: 'v1 Release', date: '2026-11-21', status: 'Approved' },
  ],
  meetings: [
    { id: 'MTG-112', primary: 'Lighting & Material Sign-Off — Nordic Pavilion', secondary: 'Elena Rostova + Client Team', category: 'Design Review', metric: '45 min', date: '2026-11-27 14:00', status: 'Confirmed' },
    { id: 'MTG-113', primary: 'VR Headset Playtest & Comfort QA', secondary: 'Chloe Zhang + Vance Luxury', category: 'Virtual Reality', metric: '60 min', date: '2026-11-28 10:30', status: 'Confirmed' },
    { id: 'MTG-114', primary: 'Marina Bay Scoping Consultation', secondary: 'Meridian Architecture', category: 'Discovery', metric: '30 min', date: '2026-11-29 16:00', status: 'Pending' },
  ],
  support: [
    { id: 'TKT-204', primary: 'Signed URL expiry extension for press kit', secondary: 'Vance Luxury Developments', category: 'Storage Access', metric: 'Priority: High', date: '2026-11-25', status: 'In Progress' },
    { id: 'TKT-201', primary: 'Meta Quest 3 WebXR bookmark instructions', secondary: 'Apex Spatial Group', category: 'WebXR', metric: 'Priority: Normal', date: '2026-11-22', status: 'Complete' },
  ],
  analytics: ALL_SERVICES.map((svc, idx) => ({
    id: svc.id,
    primary: svc.title,
    secondary: svc.division === 'studio' ? 'Studio Category' : 'XR World Category',
    category: svc.division === 'studio' ? 'Studio' : 'XR World',
    metric: `${12 + idx * 7} Active Views`,
    date: 'Last 30 days',
    status: 'Active',
    href: svc.href,
  })),
  settings: [
    { id: 'CFG-01', primary: 'Supabase PostgreSQL & RLS Enforcement', secondary: 'Migrations 0001–0005 ready', category: 'Database', metric: '24 Tables', date: 'Verified', status: 'Active' },
    { id: 'CFG-02', primary: 'Supabase Storage Buckets (Public & Private)', secondary: 'viztr-public + viztr-private signed URLs', category: 'Storage', metric: '500 MB Max', date: 'Verified', status: 'Active' },
    { id: 'CFG-03', primary: 'Service Catalog Taxonomy', secondary: '2 Categories (Studio 2 + XR World 5)', category: 'Catalog', metric: '7 Services', date: 'Synced', status: 'Published' },
    { id: 'CFG-04', primary: 'AES-256-GCM Credentials Vault', secondary: 'GA4 private key encryption at rest', category: 'Security', metric: 'Active', date: 'Verified', status: 'Active' },
  ],
};

const SECTION_META: Record<
  AdminSectionKey,
  { title: string; subtitle: string; primaryCol: string; categoryCol: string; metricCol: string; dateCol: string; filters: string[]; kpis: WorkspaceKpi[] }
> = {
  projects: {
    title: 'Projects Pipeline',
    subtitle: 'Track active Studio and XR World commissions across delivery stages.',
    primaryCol: 'Project & Client',
    categoryCol: 'Service',
    metricCol: 'Budget',
    dateCol: 'Updated',
    filters: ['In Progress', 'In Review', 'Approved', 'Published'],
    kpis: [
      { label: 'Active Commissions', value: 4, delta: '2 Studio · 2 XR', tone: 'neutral' },
      { label: 'Pipeline Value', value: '$233.5K', delta: '+14% MoM', tone: 'positive' },
      { label: 'Awaiting Review', value: 1, delta: 'On schedule', tone: 'warning' },
      { label: 'Published XR', value: 2, delta: 'Live hubs', tone: 'positive' },
    ],
  },
  leads: {
    title: 'Leads & Enquiries',
    subtitle: 'Inbound quote requests and consultation briefs captured from public forms.',
    primaryCol: 'Lead & Contact',
    categoryCol: 'Requested Service',
    metricCol: 'Est. Budget',
    dateCol: 'Received',
    filters: ['New', 'In Review', 'Approved'],
    kpis: [
      { label: 'Open Enquiries', value: 3, delta: 'Last 7 days', tone: 'positive' },
      { label: 'Avg Response SLA', value: '3.2h', delta: 'Under 4h target', tone: 'positive' },
      { label: 'Quote Conversion', value: '64%', delta: '+6%', tone: 'positive' },
      { label: 'Form Endpoint', value: 'Live', delta: 'Rate-limited', tone: 'neutral' },
    ],
  },
  clients: {
    title: 'Client Directory',
    subtitle: 'Tenant-isolated client organizations, retainers, and assigned directors.',
    primaryCol: 'Organization',
    categoryCol: 'Engagement',
    metricCol: 'Lifetime Value',
    dateCol: 'Onboarded',
    filters: ['Active', 'In Review'],
    kpis: [
      { label: 'Active Organizations', value: 3, delta: 'Tenant-isolated', tone: 'positive' },
      { label: 'Combined Retainer', value: '$422.5K', delta: 'FY 2026', tone: 'positive' },
      { label: 'Client Portal Access', value: '100%', delta: 'RLS enforced', tone: 'neutral' },
      { label: 'NPS Rating', value: '4.9/5', delta: 'Verified', tone: 'positive' },
    ],
  },
  team: {
    title: 'Team & Role Assignments',
    subtitle: 'Studio directors, CG artists, and spatial engineers mapped to RBAC roles.',
    primaryCol: 'Member & Role',
    categoryCol: 'Access Tier',
    metricCol: 'Workload',
    dateCol: 'Last Seen',
    filters: ['Active'],
    kpis: [
      { label: 'Active Staff', value: 4, delta: 'Full coverage', tone: 'positive' },
      { label: 'RBAC Roles', value: 7, delta: 'Strict hierarchy', tone: 'neutral' },
      { label: 'Avg Utilization', value: '82%', delta: 'Healthy band', tone: 'positive' },
      { label: '2FA Coverage', value: '100%', delta: 'Enforced', tone: 'positive' },
    ],
  },
  quotes: {
    title: 'Proposals & Quotes',
    subtitle: 'Scoped fee estimates across VizTR’s 2 categories and 7 canonical services.',
    primaryCol: 'Proposal Scope',
    categoryCol: 'Service',
    metricCol: 'Quoted Total',
    dateCol: 'Issued',
    filters: ['Pending', 'In Review', 'Approved'],
    kpis: [
      { label: 'Open Quotes', value: 2, delta: '$86.4K pending', tone: 'warning' },
      { label: 'Approved', value: 1, delta: '$62.0K won', tone: 'positive' },
      { label: 'Median Turnaround', value: '18h', delta: 'Brief to quote', tone: 'neutral' },
      { label: 'Catalog Services', value: 7, delta: 'Studio 2 · XR 5', tone: 'neutral' },
    ],
  },
  invoices: {
    title: 'Invoices',
    subtitle: 'Milestone billing, deposits, and final delivery settlements.',
    primaryCol: 'Invoice & Client',
    categoryCol: 'Service',
    metricCol: 'Amount',
    dateCol: 'Status Date',
    filters: ['Pending', 'Paid'],
    kpis: [
      { label: 'Collected (MTD)', value: '$78.5K', delta: '2 settled', tone: 'positive' },
      { label: 'Outstanding', value: '$24.25K', delta: '1 due Dec 5', tone: 'warning' },
      { label: 'Overdue', value: '$0', delta: '0 accounts', tone: 'positive' },
      { label: 'Avg Days to Pay', value: '6.4d', delta: 'Net 15 terms', tone: 'neutral' },
    ],
  },
  payments: {
    title: 'Payments Ledger',
    subtitle: 'Verified incoming wire transfers, ACH settlements, and milestone deposits.',
    primaryCol: 'Transaction',
    categoryCol: 'Method',
    metricCol: 'Amount',
    dateCol: 'Settled On',
    filters: ['Paid'],
    kpis: [
      { label: 'Settled Volume', value: '$102.75K', delta: 'Last 30 days', tone: 'positive' },
      { label: 'Reconciled', value: '100%', delta: '3 of 3', tone: 'positive' },
      { label: 'Pending Wires', value: 0, delta: 'Clear', tone: 'neutral' },
      { label: 'Refunds', value: '$0', delta: '0 disputes', tone: 'positive' },
    ],
  },
  files: {
    title: 'Files & Supabase Storage',
    subtitle: 'Private project masters (viztr-private signed URLs) and published public bundles (viztr-public).',
    primaryCol: 'Asset & Storage Path',
    categoryCol: 'Service',
    metricCol: 'Size',
    dateCol: 'Uploaded',
    filters: ['Active', 'Published'],
    kpis: [
      { label: 'Private Bucket', value: 'viztr-private', delta: 'Signed URLs', tone: 'neutral' },
      { label: 'Public Bucket', value: 'viztr-public', delta: 'Published CDN', tone: 'positive' },
      { label: 'Max Upload', value: '500 MB', delta: 'Magic-byte checked', tone: 'neutral' },
      { label: 'Tracked Assets', value: 3, delta: 'RLS scoped', tone: 'positive' },
    ],
  },
  approvals: {
    title: 'Client Sign-Offs & Approvals',
    subtitle: 'Track deliverable reviews, revision sign-offs, and publication gates.',
    primaryCol: 'Deliverable & Project',
    categoryCol: 'Service',
    metricCol: 'Revision',
    dateCol: 'Submitted',
    filters: ['Pending', 'In Review', 'Approved'],
    kpis: [
      { label: 'Pending Sign-Off', value: 2, delta: 'Actionable', tone: 'warning' },
      { label: 'Approved This Week', value: 1, delta: 'Ready to publish', tone: 'positive' },
      { label: 'Avg Review Cycle', value: '1.4d', delta: 'Fast sign-off', tone: 'positive' },
      { label: 'Audit Trail', value: '100%', delta: 'Immutable log', tone: 'neutral' },
    ],
  },
  meetings: {
    title: 'Meetings & Design Reviews',
    subtitle: 'Scheduled client walkthroughs, VR comfort QA sessions, and scoping calls.',
    primaryCol: 'Session & Attendees',
    categoryCol: 'Type',
    metricCol: 'Duration',
    dateCol: 'Scheduled',
    filters: ['Confirmed', 'Pending'],
    kpis: [
      { label: 'Upcoming Sessions', value: 3, delta: 'Next 7 days', tone: 'positive' },
      { label: 'Confirmed', value: 2, delta: 'Calendar synced', tone: 'positive' },
      { label: 'Pending RSVP', value: 1, delta: 'Awaiting client', tone: 'warning' },
      { label: 'Avg Session', value: '45m', delta: 'Focused review', tone: 'neutral' },
    ],
  },
  support: {
    title: 'Client Support Queue',
    subtitle: 'Technical assistance for WebXR headsets, signed asset downloads, and portal access.',
    primaryCol: 'Ticket & Client',
    categoryCol: 'Area',
    metricCol: 'Priority',
    dateCol: 'Opened',
    filters: ['In Progress', 'Complete'],
    kpis: [
      { label: 'Open Tickets', value: 1, delta: 'Assigned', tone: 'warning' },
      { label: 'Resolved (30d)', value: 14, delta: '100% SLA', tone: 'positive' },
      { label: 'First Response', value: '22m', delta: 'Median', tone: 'positive' },
      { label: 'Escalations', value: 0, delta: 'None', tone: 'neutral' },
    ],
  },
  analytics: {
    title: 'Service & Engagement Analytics',
    subtitle: 'Performance breakdown across VizTR’s 2 categories and 7 services.',
    primaryCol: 'Service Line',
    categoryCol: 'Category',
    metricCol: 'Engagement',
    dateCol: 'Window',
    filters: ['Active'],
    kpis: [
      { label: 'Categories', value: 2, delta: 'Studio · XR World', tone: 'neutral' },
      { label: 'Official Services', value: 7, delta: 'All live', tone: 'positive' },
      { label: 'Public API Health', value: '100%', delta: 'Zero errors', tone: 'positive' },
      { label: 'Storage Security', value: 'RLS', delta: 'Signed private', tone: 'neutral' },
    ],
  },
  settings: {
    title: 'Workspace & Platform Settings',
    subtitle: 'Verified system configuration, security controls, and storage status.',
    primaryCol: 'Configuration Module',
    categoryCol: 'Domain',
    metricCol: 'State',
    dateCol: 'Audit',
    filters: ['Active', 'Published'],
    kpis: [
      { label: 'Auth Mode', value: 'Hardened', delta: 'JWT + Supabase', tone: 'positive' },
      { label: 'Encryption', value: 'AES-256', delta: 'GCM Vault', tone: 'positive' },
      { label: 'Pixel Streaming', value: 'Retired', delta: '308 -> XR World', tone: 'neutral' },
      { label: 'Schema Migrations', value: '0001–0005', delta: 'Versioned SQL', tone: 'positive' },
    ],
  },
};

export default function AdminSectionView({ section }: { section: AdminSectionKey }) {
  const meta = SECTION_META[section];
  const [rows, setRows] = useState<AdminRow[]>(DEFAULT_ROWS[section]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace?scope=admin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active) return;
        if (payload?.success && payload.configured) {
          if (section === 'projects' && Array.isArray(payload.projects) && payload.projects.length > 0) {
            setRows(
              payload.projects.map((p: any) => ({
                id: p.id,
                primary: p.name,
                secondary: p.code || p.slug,
                category: p.service_slug || 'Studio',
                metric: p.budget_amount ? `$${Number(p.budget_amount).toLocaleString()}` : '—',
                date: p.updated_at ? new Date(p.updated_at).toLocaleDateString() : '—',
                status: p.status || 'In Progress',
                href: `/app/client/projects/${p.id}`,
              }))
            );
          } else if (section === 'leads' && Array.isArray(payload.enquiries) && payload.enquiries.length > 0) {
            setRows(
              payload.enquiries.map((e: any) => ({
                id: e.id,
                primary: e.company || e.full_name,
                secondary: e.email,
                category: e.service_slug || 'General',
                metric: e.budget_range || 'TBD',
                date: e.created_at ? new Date(e.created_at).toLocaleDateString() : '—',
                status: e.status || 'New',
              }))
            );
          } else if (section === 'meetings' && Array.isArray(payload.bookings) && payload.bookings.length > 0) {
            setRows(
              payload.bookings.map((b: any) => ({
                id: b.id,
                primary: b.client_name,
                secondary: b.client_email,
                category: b.service_slug || 'Consultation',
                metric: '45 min',
                date: b.scheduled_at ? new Date(b.scheduled_at).toLocaleString() : '—',
                status: b.status || 'Pending',
              }))
            );
          } else if (section === 'files' && Array.isArray(payload.assets) && payload.assets.length > 0) {
            setRows(
              payload.assets.map((a: any) => ({
                id: a.id,
                primary: a.file_name,
                secondary: a.visibility === 'public' ? 'viztr-public' : 'viztr-private',
                category: a.asset_type || 'Asset',
                metric: `${(Number(a.size_bytes || 0) / (1024 * 1024)).toFixed(1)} MB`,
                date: a.created_at ? new Date(a.created_at).toLocaleDateString() : '—',
                status: a.visibility === 'public' ? 'Published' : 'Active',
              }))
            );
          }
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

  const updateRowStatus = (id: string, nextStatus: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)));
    setNotice(`Updated record ${id} to "${nextStatus}".`);
  };

  return (
    <RoleLayout role="admin">
      <div className="space-y-6">
        {section === 'analytics' && <DashboardPerformanceSection />}
        <WorkspaceDataTable<AdminRow>
        title={meta.title}
        subtitle={meta.subtitle}
        kpis={meta.kpis}
        rows={rows}
        loading={loading}
        notice={notice}
        searchKeys={['id', 'primary', 'secondary', 'category', 'status']}
        statusFilters={meta.filters}
        primaryAction={
          section === 'projects'
            ? { label: 'New Project', href: '/app/user/projects/new' }
            : section === 'leads'
              ? { label: 'Quote Intake Form', href: '/request-quote' }
              : { label: 'Super Admin Core', href: '/admin/dashboard' }
        }
        columns={[
          {
            key: 'primary',
            label: meta.primaryCol,
            render: (row) => (
              <div>
                <div className="font-semibold text-[#14171A] dark:text-white">{row.primary}</div>
                <div className="text-[11px] font-mono text-neutral-500">{row.secondary}</div>
              </div>
            ),
          },
          {
            key: 'category',
            label: meta.categoryCol,
            render: (row) => <span className="font-mono text-[11px]">{row.category}</span>,
          },
          {
            key: 'metric',
            label: meta.metricCol,
            align: 'right',
            render: (row) => <span className="font-mono font-semibold">{row.metric}</span>,
          },
          {
            key: 'date',
            label: meta.dateCol,
            align: 'right',
            render: (row) => <span className="font-mono text-neutral-500">{row.date}</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.status} />,
          },
          {
            key: 'actions',
            label: 'Action',
            align: 'right',
            render: (row) =>
              section === 'approvals' || section === 'quotes' ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateRowStatus(row.id, 'Approved')}
                    className="p-1.5 rounded-md border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                    title="Approve"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRowStatus(row.id, 'Rejected')}
                    className="p-1.5 rounded-md border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    title="Request Revisions"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : row.href ? (
                <Link
                  href={row.href}
                  className="inline-flex items-center gap-1 text-[#0B7A8C] dark:text-[#63D7E8] hover:underline font-mono text-[11px]"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </Link>
              ) : (
                <span className="font-mono text-[11px] text-neutral-400">{row.id}</span>
              ),
          },
        ]}
      />
      </div>
    </RoleLayout>
  );
}
