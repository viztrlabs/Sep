'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import DashboardPerformanceSection from '@/components/workspace/DashboardPerformanceSection';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import {
  CreateProjectDialog,
  ProjectInspectorDrawer,
  ScheduleMeetingDialog,
  formatLabel,
} from '@/components/dashboard/AdminProjectModals';
import {
  LeadConversionModal,
  LeadDetailDrawer,
  ServiceChipRow,
} from '@/components/workspace/LeadDetailAndConversion';
import {
  Button,
  DataTable,
  Dialog,
  ErrorState,
  FilterBar,
  Input,
  PageHeader,
  Select,
  StatusLabel,
  Surface,
  type DataTableColumn,
  type StatusTone,
} from '@/components/ui';
import { ALL_SERVICES } from '@/data/viztr-catalog';
import type { LeadEnquiry } from '@/lib/frontend/types';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Eye,
  FolderPlus,
  Plus,
  X,
} from 'lucide-react';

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

interface SectionRow {
  id: string;
  primary: string;
  secondary: string;
  category: string;
  metric: string;
  date: string;
  status: string;
  tone: StatusTone;
  projectId?: string;
  leadRef?: LeadEnquiry;
  services?: string[];
  href?: string;
}

interface SectionKpi {
  label: string;
  value: string;
  detail: string;
  filterKey?: string;
}

function statusToTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (
    s.includes('paid') ||
    s.includes('approved') ||
    s.includes('published') ||
    s.includes('converted') ||
    s.includes('active') ||
    s.includes('enabled') ||
    s.includes('completed') ||
    s.includes('verified')
  ) {
    return 'success';
  }
  if (
    s.includes('review') ||
    s.includes('pending') ||
    s.includes('issued') ||
    s.includes('qualified') ||
    s.includes('proposal') ||
    s.includes('scheduled')
  ) {
    return 'warning';
  }
  if (s.includes('overdue') || s.includes('changes') || s.includes('cancelled') || s.includes('rejected')) {
    return 'danger';
  }
  if (s.includes('new') || s.includes('scoping')) {
    return 'info';
  }
  return 'neutral';
}

const SECTION_COPY: Record<
  AdminSectionKey,
  {
    eyebrow: string;
    title: string;
    description: string;
    primaryCol: string;
    categoryCol: string;
    metricCol: string;
    dateCol: string;
  }
> = {
  projects: {
    eyebrow: 'Admin / PM · Delivery Pipeline',
    title: 'Projects Pipeline',
    description:
      'Manage active VizTR Studio and XR World commissions, canonical services, milestones, and client access codes.',
    primaryCol: 'Commission & Client',
    categoryCol: 'Services',
    metricCol: 'Budget',
    dateCol: 'Target Launch',
  },
  leads: {
    eyebrow: 'Admin / PM · Commercial Intake',
    title: 'Leads & Enquiries',
    description:
      'Inbound quote requests, direct briefs, and consultation enquiries captured live from the public website.',
    primaryCol: 'Organization & Contact',
    categoryCol: 'Requested Services',
    metricCol: 'Budget Band',
    dateCol: 'Received',
  },
  clients: {
    eyebrow: 'Admin / PM · Accounts',
    title: 'Client Directory',
    description:
      'Tenant-scoped client organizations, active portal access codes, and cumulative commission value.',
    primaryCol: 'Organization & Primary Contact',
    categoryCol: 'Access Codes',
    metricCol: 'Contract Value',
    dateCol: 'Commissions',
  },
  team: {
    eyebrow: 'Admin / PM · Production Capacity',
    title: 'Team & Production Hours',
    description:
      'Track hours logged by Studio visual directors, CGI artists, and XR engineers across active commissions.',
    primaryCol: 'Team Member & Task',
    categoryCol: 'Project',
    metricCol: 'Hours',
    dateCol: 'Logged Date',
  },
  quotes: {
    eyebrow: 'Admin / PM · Proposals',
    title: 'Proposals & Quotes',
    description:
      'Commercial proposals scoped across VizTR Studio (2 services) and XR World (5 services).',
    primaryCol: 'Proposal & Client',
    categoryCol: 'Scoped Formats',
    metricCol: 'Est. Value',
    dateCol: 'Timeline',
  },
  invoices: {
    eyebrow: 'Admin / PM · Billing',
    title: 'Invoices & Milestone Billing',
    description: 'Track commission deposits, milestone billings, and final delivery settlements.',
    primaryCol: 'Invoice & Project',
    categoryCol: 'Organization',
    metricCol: 'Amount',
    dateCol: 'Due Date',
  },
  payments: {
    eyebrow: 'Admin / PM · Treasury',
    title: 'Settled Payments Ledger',
    description: 'Reconciled milestone payments and settled studio retainers.',
    primaryCol: 'Settlement & Project',
    categoryCol: 'Client',
    metricCol: 'Settled Amount',
    dateCol: 'Issued',
  },
  files: {
    eyebrow: 'Admin / PM · Storage Governance',
    title: 'Master & Derivative Assets',
    description:
      'Standardized asset ledger separating master sources from optimized XR derivatives and 360° tour packages.',
    primaryCol: 'Asset & Storage Path',
    categoryCol: 'Bucket & Classification',
    metricCol: 'Size',
    dateCol: 'Version',
  },
  approvals: {
    eyebrow: 'Admin / PM · Quality Gates',
    title: 'Client Sign-Offs & Approvals',
    description:
      'Approve render deliverables and XR staging builds, or track client-requested revisions in real time.',
    primaryCol: 'Deliverable / Experience',
    categoryCol: 'Reviewer',
    metricCol: 'Target Type',
    dateCol: 'Created',
  },
  meetings: {
    eyebrow: 'Admin / PM · Calendar',
    title: 'Meetings & Strategy Calls',
    description:
      'Client design reviews, WebXR co-walkthroughs, and public consultation bookings.',
    primaryCol: 'Session & Client',
    categoryCol: 'Channel',
    metricCol: 'Duration',
    dateCol: 'Scheduled For',
  },
  support: {
    eyebrow: 'Admin / PM · Client Care',
    title: 'Client Support & Access Requests',
    description:
      'Active headset onboarding, signed download extensions, and client portal assistance.',
    primaryCol: 'Request & Client',
    categoryCol: 'Area',
    metricCol: 'Priority',
    dateCol: 'Updated',
  },
  analytics: {
    eyebrow: 'Admin / PM · Service Telemetry',
    title: 'Service Line Analytics',
    description:
      'Adoption and active experience distribution across VizTR’s 2 divisions and 7 canonical services.',
    primaryCol: 'Canonical Service',
    categoryCol: 'Division',
    metricCol: 'Active Commissions',
    dateCol: 'Turnaround',
  },
  settings: {
    eyebrow: 'Admin / PM · Workspace Configuration',
    title: 'Workspace Settings & Feature Switches',
    description: 'Inspect active platform feature flags and Studio/XR governance modules.',
    primaryCol: 'Capability Flag',
    categoryCol: 'Category',
    metricCol: 'Flag Key',
    dateCol: 'Updated',
  },
};

export default function AdminSectionView({ section }: { section: AdminSectionKey }) {
  const {
    state,
    uiMode,
    setUiMode,
    activeProfile,
    updateLeadStatus,
    submitApprovalDecision,
    toggleFeatureFlag,
    logHours,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const copy = SECTION_COPY[section];

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [convertLead, setConvertLead] = useState<LeadEnquiry | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [scheduleMeetingOpen, setScheduleMeetingOpen] = useState(false);
  const [logHoursOpen, setLogHoursOpen] = useState(false);

  // Debounced instant filtering for search input (180ms)
  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const selectedLead = useMemo(
    () => (selectedLeadId ? state.leads.find((l) => l.id === selectedLeadId) ?? null : null),
    [selectedLeadId, state.leads]
  );

  // Quick Log Hours dialog form state
  const [hourProjectId, setHourProjectId] = useState(state.projects[0]?.id || '');
  const [hourMember, setHourMember] = useState(activeProfile.name);
  const [hourRole, setHourRole] = useState('Principal Visual Director');
  const [hourAmount, setHourAmount] = useState('6');
  const [hourSummary, setHourSummary] = useState('');

  const { rows, kpis } = useMemo<{ rows: SectionRow[]; kpis: SectionKpi[] }>(() => {
    switch (section) {
      case 'projects': {
        const totalBudget = state.projects.reduce((s, p) => s + p.budgetUsd, 0);
        const totalServices = state.projects.reduce((s, p) => s + p.services.length, 0);
        const inReview = state.projects.filter((p) => p.status === 'client_review').length;
        return {
          kpis: [
            { label: 'Total Commissions', value: String(state.projects.length), detail: 'Studio + XR World' },
            { label: 'Contract Pipeline', value: `$${totalBudget.toLocaleString('en-US')}`, detail: 'Combined budget' },
            { label: 'Attached Services', value: String(totalServices), detail: 'Across 7 canonical lines' },
            { label: 'In Client Review', value: String(inReview), detail: 'Active review gates' },
          ],
          rows: state.projects.map((p) => ({
            id: p.id,
            primary: p.title,
            secondary: `${p.code} · ${p.clientOrganization} · Key: ${p.clientAccessCode}`,
            category: p.services.map((s) => s.title).slice(0, 2).join(', ') + (p.services.length > 2 ? ` +${p.services.length - 2}` : ''),
            metric: `$${p.budgetUsd.toLocaleString('en-US')}`,
            date: p.targetLaunchDate,
            status: formatLabel(p.status),
            tone: statusToTone(p.status),
            projectId: p.id,
          })),
        };
      }

      case 'leads': {
        const newCount = state.leads.filter((l) => l.status === 'new').length;
        const qualifiedCount = state.leads.filter((l) => l.status === 'qualified' || l.status === 'proposal_sent').length;
        const convertedCount = state.leads.filter((l) => l.status === 'converted').length;
        return {
          kpis: [
            { label: 'Total Briefs', value: String(state.leads.length), detail: 'Live website intake', filterKey: 'all' },
            { label: 'New / Unreviewed', value: String(newCount), detail: 'Needs triage', filterKey: 'New' },
            { label: 'Qualified / Proposal', value: String(qualifiedCount), detail: 'Active scoping', filterKey: 'qualified_proposal' },
            { label: 'Converted', value: String(convertedCount), detail: 'Active commissions', filterKey: 'Converted' },
          ],
          rows: state.leads.map((lead) => ({
            id: lead.id,
            primary: lead.company,
            secondary: `${lead.fullName} · ${lead.email}`,
            category: lead.requestedServices.join(', '),
            metric: lead.budgetRange,
            date: new Date(lead.createdAt).toLocaleDateString(),
            status: formatLabel(lead.status),
            tone: statusToTone(lead.status),
            leadRef: lead,
          })),
        };
      }

      case 'clients': {
        const orgMap = new Map<
          string,
          { org: string; contact: string; email: string; codes: string[]; count: number; total: number }
        >();
        for (const p of state.projects) {
          const cur = orgMap.get(p.clientOrganization);
          if (cur) {
            cur.codes.push(p.clientAccessCode);
            cur.count += 1;
            cur.total += p.budgetUsd;
          } else {
            orgMap.set(p.clientOrganization, {
              org: p.clientOrganization,
              contact: p.clientContactName,
              email: p.clientContactEmail,
              codes: [p.clientAccessCode],
              count: 1,
              total: p.budgetUsd,
            });
          }
        }
        const orgs = Array.from(orgMap.values());
        const combined = orgs.reduce((s, o) => s + o.total, 0);
        return {
          kpis: [
            { label: 'Client Organizations', value: String(orgs.length), detail: 'Tenant isolated' },
            { label: 'Portfolio Contract Value', value: `$${combined.toLocaleString('en-US')}`, detail: 'Active engagements' },
            { label: 'Portal Access Keys', value: String(state.projects.length), detail: 'Scoped per project' },
            { label: 'Published Experiences', value: String(state.experiences.filter((e) => e.status === 'published').length), detail: 'Client accessible' },
          ],
          rows: orgs.map((o) => ({
            id: o.org,
            primary: o.org,
            secondary: `${o.contact} · ${o.email}`,
            category: o.codes.join(', '),
            metric: `$${o.total.toLocaleString('en-US')}`,
            date: `${o.count} project${o.count === 1 ? '' : 's'}`,
            status: 'Active',
            tone: 'success',
          })),
        };
      }

      case 'team': {
        const totalHours = state.timeLogs.reduce((s, t) => s + t.hours, 0);
        const totalAllocated = state.projects.reduce((s, p) => s + p.allocatedHours, 0);
        const uniqueMembers = new Set(state.timeLogs.map((t) => t.memberName)).size;
        return {
          kpis: [
            { label: 'Active Specialists', value: String(uniqueMembers), detail: 'Logged this cycle' },
            { label: 'Hours Logged', value: `${totalHours}h`, detail: `of ${totalAllocated}h budgeted` },
            { label: 'Entries Recorded', value: String(state.timeLogs.length), detail: 'Audit linked' },
            { label: 'Utilization Band', value: `${Math.min(100, Math.round((totalHours / Math.max(1, totalAllocated)) * 100))}%`, detail: 'Across commissions' },
          ],
          rows: state.timeLogs.map((log) => {
            const proj = state.projects.find((p) => p.id === log.projectId);
            return {
              id: log.id,
              primary: log.memberName,
              secondary: `${log.role} · ${log.summary}`,
              category: proj ? `${proj.code} · ${proj.title}` : log.projectId,
              metric: `${log.hours}h`,
              date: log.date,
              status: 'Logged',
              tone: 'info',
              projectId: proj?.id,
            };
          }),
        };
      }

      case 'quotes': {
        const draftQuotes = state.invoices.filter(
          (i) => i.status === 'draft' || i.invoiceNumber.startsWith('VZT-QTE-')
        );
        const draftRows: SectionRow[] = draftQuotes.map((quote) => {
          const linkedProj = state.projects.find((p) => p.id === quote.projectId);
          return {
            id: quote.id,
            primary: `${quote.invoiceNumber} · ${quote.projectTitle}`,
            secondary: `${quote.clientOrganization} · Linked Draft Quote`,
            category: linkedProj ? `${linkedProj.code} · ${linkedProj.typology}` : 'Draft Quote',
            services: linkedProj?.services.map((s) => s.serviceKey),
            metric: `$${quote.amountUsd.toLocaleString('en-US')}`,
            date: `Valid ${quote.dueDate}`,
            status: 'Draft Quote',
            tone: 'info',
            projectId: quote.projectId,
          };
        });
        const leadRows: SectionRow[] = state.leads.map((lead) => ({
          id: lead.id,
          primary: `${lead.company} — ${lead.projectTypology}`,
          secondary: lead.draftQuoteNumber
            ? `${lead.fullName} · ${lead.email} · Draft ${lead.draftQuoteNumber}`
            : `${lead.fullName} · ${lead.email}`,
          category: lead.requestedServices.join(', '),
          metric: lead.budgetRange,
          date: lead.targetTimeline,
          status: formatLabel(lead.status),
          tone: statusToTone(lead.status),
          projectId: lead.convertedProjectId,
          leadRef: lead,
        }));
        return {
          kpis: [
            { label: 'Draft Quotes', value: String(draftQuotes.length), detail: 'Linked to projects' },
            { label: 'Scoped Proposals', value: String(state.leads.length), detail: 'From quote intake' },
            { label: 'Proposal Sent', value: String(state.leads.filter((l) => l.status === 'proposal_sent').length), detail: 'Awaiting signature' },
            { label: 'Converted to Project', value: String(state.leads.filter((l) => l.status === 'converted').length), detail: 'Won scopes' },
          ],
          rows: [...draftRows, ...leadRows],
        };
      }

      case 'invoices': {
        const paid = state.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amountUsd, 0);
        const issued = state.invoices.filter((i) => i.status === 'issued').reduce((s, i) => s + i.amountUsd, 0);
        const overdue = state.invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.amountUsd, 0);
        return {
          kpis: [
            { label: 'Collected Revenue', value: `$${paid.toLocaleString('en-US')}`, detail: 'Paid invoices' },
            { label: 'Issued / Open', value: `$${issued.toLocaleString('en-US')}`, detail: 'Awaiting wire' },
            { label: 'Overdue', value: `$${overdue.toLocaleString('en-US')}`, detail: overdue > 0 ? 'Follow up' : 'Clear' },
            { label: 'Total Invoices', value: String(state.invoices.length), detail: 'Milestone billing' },
          ],
          rows: state.invoices.map((inv) => ({
            id: inv.id,
            primary: `${inv.invoiceNumber} · ${inv.projectTitle}`,
            secondary: `Issued ${inv.issuedDate}`,
            category: inv.clientOrganization,
            metric: `$${inv.amountUsd.toLocaleString('en-US')}`,
            date: `Due ${inv.dueDate}`,
            status: formatLabel(inv.status),
            tone: statusToTone(inv.status),
            projectId: inv.projectId,
          })),
        };
      }

      case 'payments': {
        const paidInvoices = state.invoices.filter((i) => i.status === 'paid');
        const settledTotal = paidInvoices.reduce((s, i) => s + i.amountUsd, 0);
        return {
          kpis: [
            { label: 'Settled Volume', value: `$${settledTotal.toLocaleString('en-US')}`, detail: 'Verified receipts' },
            { label: 'Settled Invoices', value: String(paidInvoices.length), detail: 'Reconciled' },
            { label: 'Open Receivables', value: String(state.invoices.length - paidInvoices.length), detail: 'Pending settlement' },
            { label: 'Disputes', value: '0', detail: 'Zero chargebacks' },
          ],
          rows: paidInvoices.map((inv) => ({
            id: `pay-${inv.id}`,
            primary: `${inv.invoiceNumber} · ${inv.projectTitle}`,
            secondary: 'Wire / Bank Settlement',
            category: inv.clientOrganization,
            metric: `$${inv.amountUsd.toLocaleString('en-US')}`,
            date: inv.issuedDate,
            status: 'Paid',
            tone: 'success',
            projectId: inv.projectId,
          })),
        };
      }

      case 'files': {
        const totalMb = state.assets.reduce((s, a) => s + a.sizeMb, 0);
        const masters = state.assets.filter((a) => a.classification === 'original_master').length;
        const derivatives = state.assets.filter((a) => a.classification === 'service_derivative').length;
        return {
          kpis: [
            { label: 'Tracked Assets', value: String(state.assets.length), detail: 'Unified storage ledger' },
            { label: 'Master Sources', value: String(masters), detail: 'viztr-masters' },
            { label: 'XR Derivatives', value: String(derivatives), detail: 'viztr-derivatives' },
            { label: 'Total Footprint', value: `${totalMb.toFixed(1)} MB`, detail: 'Checksum verified' },
          ],
          rows: state.assets.map((asset) => ({
            id: asset.id,
            primary: asset.name,
            secondary: `${asset.storagePath} · sha:${asset.checksumShort}`,
            category: `${asset.storageBucket} · ${formatLabel(asset.classification)}`,
            metric: `${asset.sizeMb.toFixed(1)} MB`,
            date: asset.version,
            status: asset.classification === 'original_master' ? 'Original Master' : 'Service Derivative',
            tone: asset.classification === 'original_master' ? 'info' : 'success',
            projectId: asset.projectId,
          })),
        };
      }

      case 'approvals': {
        const pending = state.approvals.filter((a) => a.state === 'pending').length;
        const changes = state.approvals.filter((a) => a.state === 'changes_requested').length;
        const approved = state.approvals.filter((a) => a.state === 'approved').length;
        return {
          kpis: [
            { label: 'Pending Sign-Off', value: String(pending), detail: 'Action required' },
            { label: 'Changes Requested', value: String(changes), detail: 'In artist revision' },
            { label: 'Approved Gates', value: String(approved), detail: 'Ready to publish' },
            { label: 'Total Reviews', value: String(state.approvals.length), detail: 'Synced with Client Portal' },
          ],
          rows: state.approvals.map((ap) => ({
            id: ap.id,
            primary: ap.targetTitle,
            secondary: ap.comment,
            category: `${ap.reviewerName} (by ${ap.requestedBy})`,
            metric: formatLabel(ap.targetType),
            date: new Date(ap.createdAt).toLocaleDateString(),
            status: formatLabel(ap.state),
            tone: statusToTone(ap.state),
            projectId: ap.projectId,
          })),
        };
      }

      case 'meetings': {
        const scheduled = state.meetings.filter((m) => m.status === 'scheduled').length;
        const xrCalls = state.meetings.filter((m) => m.channel === 'WebXR Co-Walkthrough').length;
        return {
          kpis: [
            { label: 'Total Sessions', value: String(state.meetings.length), detail: 'Reviews & consultations' },
            { label: 'Scheduled', value: String(scheduled), detail: 'Upcoming calendar' },
            { label: 'WebXR Co-Walkthroughs', value: String(xrCalls), detail: 'Live spatial review' },
            { label: 'Public Intake', value: 'Connected', detail: '/book-consultation' },
          ],
          rows: state.meetings.map((m) => ({
            id: m.id,
            primary: m.title,
            secondary: `${m.clientName} · ${m.agenda}`,
            category: m.channel,
            metric: `${m.durationMinutes} min`,
            date: m.scheduledFor,
            status: formatLabel(m.status),
            tone: statusToTone(m.status),
            projectId: m.projectId,
          })),
        };
      }

      case 'analytics': {
        return {
          kpis: [
            { label: 'Divisions', value: '2', detail: 'Studio · XR World' },
            { label: 'Canonical Services', value: '7', detail: '2 Studio · 5 XR World' },
            { label: 'Experiences Built', value: String(state.experiences.length), detail: 'Three.js · IWSDK · SPHR · SparkJS 2.0' },
            { label: 'Active XR Sessions', value: String(state.vrSessions.filter((s) => s.status === 'active').length), detail: 'Live client views' },
          ],
          rows: ALL_SERVICES.map((svc) => {
            const count = state.projects.reduce(
              (acc, p) => acc + p.services.filter((ps) => ps.serviceKey === svc.id).length,
              0
            );
            return {
              id: svc.id,
              primary: svc.title,
              secondary: svc.engineOrTool,
              category: svc.division === 'studio' ? 'VizTR Studio' : 'VizTR XR World',
              metric: `${count} commission${count === 1 ? '' : 's'}`,
              date: svc.turnaround,
              status: 'Active',
              tone: 'success',
              href: svc.href,
            };
          }),
        };
      }

      case 'settings': {
        const enabledFlags = state.featureFlags.filter((f) => f.enabled).length;
        return {
          kpis: [
            { label: 'Feature Flags', value: `${enabledFlags}/${state.featureFlags.length}`, detail: 'Currently enabled' },
            { label: 'Data Mode', value: 'Frontend-First', detail: 'Typed mock service' },
            { label: 'RBAC Roles', value: '7', detail: 'Strict hierarchy' },
            { label: 'Audit Events', value: String(state.auditEvents.length), detail: 'Session tracked' },
          ],
          rows: state.featureFlags.map((flag) => ({
            id: flag.key,
            primary: flag.label,
            secondary: flag.description,
            category: formatLabel(flag.category),
            metric: flag.key,
            date: new Date(flag.updatedAt).toLocaleDateString(),
            status: flag.enabled ? 'Enabled' : 'Disabled',
            tone: flag.enabled ? 'success' : 'neutral',
          })),
        };
      }

      case 'support':
      default: {
        const supportRows: SectionRow[] = [
          {
            id: 'SUP-204',
            primary: 'Meta Quest 3 WebXR bookmark setup for sales gallery',
            secondary: 'Atelier Nord Development · OBS-2026',
            category: 'WebXR Hardware',
            metric: 'Normal',
            date: '2026-11-26',
            status: 'In Progress',
            tone: 'info',
            projectId: state.projects[0]?.id,
          },
          {
            id: 'SUP-201',
            primary: 'Extend 8K press render download window for PR agency',
            secondary: 'Solarium Group · SOL-2026',
            category: 'Deliverables',
            metric: 'High',
            date: '2026-11-24',
            status: 'Completed',
            tone: 'success',
            projectId: state.projects[1]?.id,
          },
        ];
        return {
          kpis: [
            { label: 'Open Tickets', value: '1', detail: 'Assigned to XR team' },
            { label: 'Resolved This Cycle', value: '1', detail: '100% SLA' },
            { label: 'Portal Access Keys', value: String(state.projects.length), detail: 'Active' },
            { label: 'Escalations', value: '0', detail: 'Clear' },
          ],
          rows: supportRows,
        };
      }
    }
  }, [section, state]);

  const uniqueStatuses = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.status));
    return Array.from(set);
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return rows.filter((row) => {
      let statusOk = true;
      if (statusFilter === 'qualified_proposal') {
        statusOk = row.status === 'Qualified' || row.status === 'Proposal Sent';
      } else if (statusFilter !== 'all') {
        statusOk = row.status === statusFilter;
      }
      const searchOk =
        !q ||
        row.primary.toLowerCase().includes(q) ||
        row.secondary.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.metric.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        (row.leadRef?.notes.toLowerCase().includes(q) ?? false) ||
        (row.leadRef?.projectTypology.toLowerCase().includes(q) ?? false);
      return statusOk && searchOk;
    });
  }, [rows, debouncedSearch, statusFilter]);

  const handleLogHoursSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Number(hourAmount);
    if (!hourProjectId || !hrs || hrs <= 0 || !hourSummary.trim()) {
      showToast('Select a project, enter valid hours, and add a summary.', 'error');
      return;
    }
    logHours({
      projectId: hourProjectId,
      memberName: hourMember.trim() || activeProfile.name,
      role: hourRole.trim() || 'Production Specialist',
      hours: hrs,
      date: new Date().toISOString().slice(0, 10),
      summary: hourSummary.trim(),
    });
    setHourSummary('');
    setLogHoursOpen(false);
    showToast(`Logged ${hrs}h for ${hourMember}.`, 'success');
  };

  const columns: Array<DataTableColumn<SectionRow>> = [
    {
      key: 'primary',
      header: copy.primaryCol,
      render: (row) => (
        <div className="min-w-0">
          <div className="font-semibold text-[var(--vz-text-primary)]">{row.primary}</div>
          <div className="text-xs text-[var(--vz-text-secondary)] truncate max-w-md">
            {row.secondary}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: copy.categoryCol,
      render: (row) => {
        if ((section === 'leads' || section === 'quotes') && row.leadRef) {
          return <ServiceChipRow services={row.leadRef.requestedServices} maxVisible={3} />;
        }
        if (section === 'quotes' && row.services && row.services.length > 0) {
          return <ServiceChipRow services={row.services} maxVisible={3} />;
        }
        return (
          <span className="text-xs font-mono text-[var(--vz-text-secondary)]">{row.category}</span>
        );
      },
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
      header: copy.dateCol,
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
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (row) => {
        if (section === 'projects' && row.projectId) {
          return (
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProjectId(row.projectId!);
              }}
            >
              Inspect
            </Button>
          );
        }

        if (section === 'quotes' && !row.leadRef && row.projectId) {
          return (
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProjectId(row.projectId!);
              }}
            >
              Inspect Project
            </Button>
          );
        }

        if ((section === 'leads' || section === 'quotes') && row.leadRef) {
          const lead = row.leadRef;
          return (
            <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <Button
                size="sm"
                variant="ghost"
                title="Quick-view lead brief"
                aria-label={`Quick view ${lead.company}`}
                onClick={() => setSelectedLeadId(lead.id)}
              >
                <Eye className="w-3.5 h-3.5 text-[#63D7E8]" />
                <span className="hidden xl:inline">View</span>
              </Button>
              {lead.status === 'new' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    updateLeadStatus(lead.id, 'qualified');
                    showToast(`Qualified ${lead.company}.`, 'success');
                  }}
                >
                  Qualify
                </Button>
              )}
              {lead.status === 'qualified' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    updateLeadStatus(lead.id, 'proposal_sent');
                    showToast(`Proposal marked sent for ${lead.company}.`, 'success');
                  }}
                >
                  Send Quote
                </Button>
              )}
              {lead.status !== 'converted' ? (
                <Button
                  size="sm"
                  onClick={() => setConvertLead(lead)}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Convert
                </Button>
              ) : (
                <Link href="/app/admin/projects">
                  <Button size="sm" variant="secondary">
                    Project
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          );
        }

        if (section === 'approvals') {
          return (
            <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  submitApprovalDecision(
                    row.id,
                    'approved',
                    'Approved from Admin Approvals queue.',
                    activeProfile.name
                  );
                  showToast(`Approved "${row.primary}".`, 'success');
                }}
              >
                <Check className="w-3.5 h-3.5" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  submitApprovalDecision(
                    row.id,
                    'changes_requested',
                    'Revision requested by Admin Director.',
                    activeProfile.name
                  );
                  showToast(`Requested revisions for "${row.primary}".`, 'info');
                }}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
          );
        }

        if (section === 'settings') {
          return (
            <Button
              size="sm"
              variant={row.status === 'Enabled' ? 'primary' : 'secondary'}
              onClick={() => {
                toggleFeatureFlag(row.id);
                showToast(`Toggled ${row.primary}.`, 'success');
              }}
            >
              {row.status === 'Enabled' ? 'Disable' : 'Enable'}
            </Button>
          );
        }

        if (row.projectId) {
          return (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedProjectId(row.projectId!)}
            >
              Project
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          );
        }

        if (row.href) {
          return (
            <Link
              href={row.href}
              className="inline-flex items-center gap-1 text-xs font-mono text-[var(--vz-accent)] hover:underline"
            >
              <span>Inspect</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          );
        }

        return <span className="font-mono text-xs text-[var(--vz-text-tertiary)]">{row.id}</span>;
      },
    },
  ];

  const primaryAction = (() => {
    if (section === 'projects') {
      return (
        <Button size="sm" onClick={() => setCreateProjectOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          New Project
        </Button>
      );
    }
    if (section === 'meetings') {
      return (
        <Button size="sm" onClick={() => setScheduleMeetingOpen(true)}>
          <Calendar className="w-3.5 h-3.5" />
          Schedule Meeting
        </Button>
      );
    }
    if (section === 'team') {
      return (
        <Button size="sm" onClick={() => setLogHoursOpen(true)}>
          <Clock className="w-3.5 h-3.5" />
          Log Hours
        </Button>
      );
    }
    if (section === 'leads' || section === 'quotes') {
      return (
        <Link href="/request-quote">
          <Button variant="secondary" size="sm">
            Public Quote Form
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      );
    }
    return (
      <Link href="/app/super-admin">
        <Button variant="secondary" size="sm">
          Super Admin Core
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Button>
      </Link>
    );
  })();

  return (
    <RoleLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
          actions={primaryAction}
        />

        {/* KPI STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const clickable = Boolean(kpi.filterKey);
            const active = clickable && statusFilter === kpi.filterKey;
            if (clickable) {
              return (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => setStatusFilter(kpi.filterKey!)}
                  aria-pressed={active}
                  className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8] rounded-[var(--vz-radius-md)]"
                >
                  <Surface
                    padding="sm"
                    className={`space-y-1 transition-all ${
                      active
                        ? 'border-[#63D7E8] bg-[#0d141c] ring-1 ring-[#63D7E8]/40'
                        : 'hover:border-cyan-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-mono ${
                          active ? 'text-[#63D7E8] font-semibold' : 'text-[var(--vz-text-tertiary)]'
                        }`}
                      >
                        {kpi.label}
                      </span>
                      {active && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#63D7E8]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
                      {kpi.value}
                    </div>
                    <div className="text-xs text-[var(--vz-text-secondary)]">{kpi.detail}</div>
                  </Surface>
                </button>
              );
            }
            return (
              <Surface key={kpi.label} padding="sm" className="space-y-1">
                <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">{kpi.label}</div>
                <div className="text-2xl font-display font-semibold font-mono tabular-nums text-[var(--vz-text-primary)]">
                  {kpi.value}
                </div>
                <div className="text-xs text-[var(--vz-text-secondary)]">{kpi.detail}</div>
              </Surface>
            );
          })}
        </div>

        {section === 'analytics' && <DashboardPerformanceSection />}

        {/* SEARCH & STATUS FILTER */}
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
            {section === 'leads' && (
              <button
                type="button"
                onClick={() => setStatusFilter('qualified_proposal')}
                className={`px-3 h-9 rounded-[var(--vz-radius-sm)] text-xs font-medium border transition-colors cursor-pointer ${
                  statusFilter === 'qualified_proposal'
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] border-[var(--vz-accent)]'
                    : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
                }`}
              >
                Qualified / Proposal
              </button>
            )}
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
            description="A simulated preview error is active. Retry to restore the table."
            onRetry={() => setUiMode('ready')}
          />
        ) : (
          <DataTable
            loading={uiMode === 'loading'}
            columns={columns}
            rows={filteredRows}
            rowKey={(row) => row.id}
            onRowClick={
              section === 'projects'
                ? (row) => {
                    if (row.projectId) setSelectedProjectId(row.projectId);
                  }
                : section === 'leads' || section === 'quotes'
                ? (row) => {
                    if (row.leadRef) setSelectedLeadId(row.leadRef.id);
                    else if (row.projectId) setSelectedProjectId(row.projectId);
                  }
                : undefined
            }
            emptyTitle={`No ${copy.title.toLowerCase()} match`}
            emptyDescription="Clear search filters or add a new record to populate this view."
          />
        )}
      </div>

      {/* NEW PROJECT DIALOG */}
      <CreateProjectDialog
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onCreated={(proj) => setSelectedProjectId(proj.id)}
      />

      {/* LEAD DETAIL SLIDE-OVER DRAWER */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLeadId(null)}
        onRequestConvert={(lead) => setConvertLead(lead)}
        onStatusChange={(leadId, status) => {
          updateLeadStatus(leadId, status);
          showToast(`Updated lead status to ${formatLabel(status)}.`, 'success');
        }}
        onInspectProject={(projectId) => setSelectedProjectId(projectId)}
      />

      {/* CONVERT LEAD -> PROJECT + LINKED DRAFT QUOTE CONFIRMATION MODAL */}
      <LeadConversionModal
        lead={convertLead}
        onClose={() => setConvertLead(null)}
        onConverted={({ project }) => {
          setConvertLead(null);
          setSelectedProjectId(project.id);
        }}
      />

      {/* PROJECT INSPECTOR DRAWER */}
      <ProjectInspectorDrawer
        projectId={selectedProjectId}
        onClose={() => setSelectedProjectId(null)}
      />

      {/* SCHEDULE MEETING DIALOG */}
      <ScheduleMeetingDialog
        open={scheduleMeetingOpen}
        onClose={() => setScheduleMeetingOpen(false)}
      />

      {/* LOG HOURS DIALOG */}
      <Dialog
        open={logHoursOpen}
        onClose={() => setLogHoursOpen(false)}
        title="Log Production Hours"
        description="Record specialist hours against an active VizTR Studio or XR World commission."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setLogHoursOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="admin-log-hours-form">
              Save Time Entry
            </Button>
          </>
        }
      >
        <form id="admin-log-hours-form" onSubmit={handleLogHoursSubmit} className="space-y-4">
          <Select
            id="log-project"
            label="Commission"
            value={hourProjectId}
            onChange={(e) => setHourProjectId(e.target.value)}
            options={state.projects.map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.title}`,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="log-member"
              label="Specialist Name"
              required
              value={hourMember}
              onChange={(e) => setHourMember(e.target.value)}
            />
            <Input
              id="log-role"
              label="Production Role"
              value={hourRole}
              onChange={(e) => setHourRole(e.target.value)}
            />
          </div>
          <Input
            id="log-hours"
            type="number"
            min={0.5}
            step={0.5}
            label="Hours Worked"
            required
            value={hourAmount}
            onChange={(e) => setHourAmount(e.target.value)}
          />
          <Input
            id="log-summary"
            label="Work Summary"
            required
            placeholder="e.g. Exterior dusk lighting calibration & clay revisions"
            value={hourSummary}
            onChange={(e) => setHourSummary(e.target.value)}
          />
        </form>
      </Dialog>
    </RoleLayout>
  );
}
