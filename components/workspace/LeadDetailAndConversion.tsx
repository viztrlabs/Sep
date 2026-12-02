'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileCode,
  FileText,
  FolderPlus,
  Layers,
  Mail,
  MapPin,
  Paperclip,
  Phone,
  Sparkles,
  User,
} from 'lucide-react';
import {
  Button,
  Dialog,
  Drawer,
  Input,
  StatusLabel,
  Surface,
  Textarea,
  type StatusTone,
} from '@/components/ui';
import { CANONICAL_SERVICES_CATALOG } from '@/lib/frontend/mock-seed';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import type {
  CanonicalServiceKey,
  InvoiceRecord,
  LeadAttachment,
  LeadEnquiry,
  Project,
} from '@/lib/frontend/types';
import { formatLabel } from '@/components/dashboard/AdminProjectModals';

const SERVICE_LABEL_MAP: Record<string, string> = {
  'still-renders': 'Still Renders',
  'walkthrough-animation': 'Walkthrough Film',
  webxr: 'WebXR',
  webar: 'WebAR',
  'virtual-reality': 'Virtual Reality',
  'virtual-tour': '360° Tour',
  vizsplat: 'VizSplat',
};

export function formatServiceLabel(serviceKey: string): string {
  return (
    SERVICE_LABEL_MAP[serviceKey] ||
    CANONICAL_SERVICES_CATALOG.find((s) => s.key === serviceKey)?.title ||
    formatLabel(serviceKey)
  );
}

export function ServiceChipRow({
  services,
  maxVisible = 4,
}: {
  services: string[];
  maxVisible?: number;
}) {
  if (!services || services.length === 0) {
    return <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">—</span>;
  }
  const visible = services.slice(0, maxVisible);
  const remaining = services.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visible.map((svc) => (
        <span
          key={svc}
          className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#0d141c] text-[#63D7E8] border border-cyan-400/30 text-[11px] font-mono font-medium whitespace-nowrap"
        >
          {formatServiceLabel(svc)}
        </span>
      ))}
      {remaining > 0 && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#0d141c]/80 text-[#929BA4] border border-white/10 text-[10px] font-mono">
          +{remaining}
        </span>
      )}
    </div>
  );
}

function parseBudgetMidpoint(budgetRange: string): number {
  const matches = budgetRange.match(/(\d+(?:\.\d+)?)\s*([kKmM]?)/g);
  if (!matches || matches.length === 0) return 55000;
  const values = matches
    .map((token) => {
      const m = token.match(/(\d+(?:\.\d+)?)\s*([kKmM]?)/);
      if (!m) return 0;
      const num = parseFloat(m[1]);
      const suffix = (m[2] || '').toLowerCase();
      if (suffix === 'm') return num * 1_000_000;
      if (suffix === 'k') return num * 1_000;
      return num;
    })
    .filter((v) => v > 0);
  if (values.length === 0) return 55000;
  if (values.length === 1) return Math.round(values[0]);
  return Math.round((values[0] + values[1]) / 2);
}

function leadStatusTone(status: LeadEnquiry['status']): StatusTone {
  switch (status) {
    case 'converted':
      return 'success';
    case 'qualified':
    case 'proposal_sent':
      return 'warning';
    case 'new':
      return 'info';
    case 'archived':
    default:
      return 'neutral';
  }
}

function attachmentIcon(type: LeadAttachment['type']) {
  switch (type) {
    case 'cad':
      return <FileCode className="w-4 h-4 text-[#63D7E8] shrink-0" />;
    case 'floorplan':
      return <Layers className="w-4 h-4 text-[#63D7E8] shrink-0" />;
    default:
      return <FileText className="w-4 h-4 text-[#63D7E8] shrink-0" />;
  }
}

/* -------------------------------------------------------------------------- */
/*                              LeadDetailDrawer                              */
/* -------------------------------------------------------------------------- */

export function LeadDetailDrawer({
  lead,
  onClose,
  onRequestConvert,
  onStatusChange,
  onInspectProject,
}: {
  lead: LeadEnquiry | null;
  onClose: () => void;
  onRequestConvert: (lead: LeadEnquiry) => void;
  onStatusChange: (leadId: string, status: LeadEnquiry['status']) => void;
  onInspectProject?: (projectId: string) => void;
}) {
  return (
    <Drawer
      open={Boolean(lead)}
      onClose={onClose}
      title={lead ? lead.company : 'Lead Brief'}
      description={
        lead
          ? `${lead.projectTypology} · Received ${new Date(lead.createdAt).toLocaleDateString()}`
          : undefined
      }
      widthClass="max-w-xl"
      footer={
        lead ? (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              {lead.status === 'new' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onStatusChange(lead.id, 'qualified')}
                >
                  Mark Qualified
                </Button>
              )}
              {lead.status === 'qualified' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onStatusChange(lead.id, 'proposal_sent')}
                >
                  Mark Proposal Sent
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={onClose}>
                Close
              </Button>
              {lead.status !== 'converted' ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onRequestConvert(lead);
                  }}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Convert to Project
                </Button>
              ) : (
                <Link href="/app/admin/projects">
                  <Button size="sm" variant="secondary">
                    Open Projects Pipeline
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        ) : undefined
      }
    >
      {lead && (
        <div className="space-y-5">
          {/* Status + Key Financial & Timeline Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--vz-border)]">
            <div className="flex items-center gap-2.5">
              <StatusLabel tone={leadStatusTone(lead.status)} label={formatLabel(lead.status)} />
              <span className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                ID: {lead.id}
              </span>
            </div>
            {lead.draftQuoteNumber && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Draft Quote {lead.draftQuoteNumber}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--vz-text-tertiary)] uppercase tracking-wider">
                <DollarSign className="w-3.5 h-3.5 text-[#63D7E8]" />
                Budget Band
              </div>
              <div className="text-base font-display font-semibold font-mono text-[var(--vz-text-primary)]">
                {lead.budgetRange}
              </div>
            </Surface>

            <Surface padding="sm" className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--vz-text-tertiary)] uppercase tracking-wider">
                <Calendar className="w-3.5 h-3.5 text-[#63D7E8]" />
                Target Timeline
              </div>
              <div className="text-base font-display font-semibold font-mono text-[var(--vz-text-primary)]">
                {lead.targetTimeline}
              </div>
            </Surface>
          </div>

          {/* Contact Information */}
          <Surface padding="sm" className="space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
              Primary Contact
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2 text-[var(--vz-text-primary)]">
                <User className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
                <span className="font-semibold">{lead.fullName}</span>
              </div>
              <div className="flex items-center gap-2 text-[var(--vz-text-secondary)]">
                <Building2 className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
                <span className="truncate">{lead.company}</span>
              </div>
              <a
                href={`mailto:${lead.email}`}
                className="flex items-center gap-2 text-[#63D7E8] hover:underline truncate"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lead.email}</span>
              </a>
              <div className="flex items-center gap-2 text-[var(--vz-text-secondary)]">
                <Phone className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
                <span>{lead.phone || 'Not provided'}</span>
              </div>
            </div>
          </Surface>

          {/* Project Scope & Requested Services */}
          <Surface padding="sm" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                Project Scope &amp; Requested Services
              </div>
              <span className="text-[11px] font-mono text-[var(--vz-text-secondary)]">
                {lead.projectTypology}
              </span>
            </div>
            <ServiceChipRow services={lead.requestedServices} maxVisible={7} />
            <div className="pt-2 border-t border-[var(--vz-border)]">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)] mb-1.5">
                Architectural Brief Notes
              </div>
              <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed whitespace-pre-wrap">
                {lead.notes || 'No additional notes submitted with this brief.'}
              </p>
            </div>
          </Surface>

          {/* Uploaded Floorplan & Asset Links */}
          <Surface padding="sm" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--vz-text-tertiary)]">
                <Paperclip className="w-3.5 h-3.5 text-[#63D7E8]" />
                Uploaded Floorplans &amp; Asset Links
              </div>
              <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                {lead.attachments?.length || 0} file{(lead.attachments?.length || 0) === 1 ? '' : 's'}
              </span>
            </div>

            {lead.attachments && lead.attachments.length > 0 ? (
              <div className="space-y-2">
                {lead.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0d141c] border border-cyan-400/20 hover:border-cyan-400/50 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {attachmentIcon(att.type)}
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--vz-text-primary)] group-hover:text-[#63D7E8] truncate transition-colors">
                          {att.name}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                          {formatLabel(att.type)}
                          {att.sizeLabel ? ` · ${att.sizeLabel}` : ''}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#63D7E8] shrink-0" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--vz-text-tertiary)]">
                No CAD or floorplan files attached yet. Request drawings during qualification.
              </p>
            )}
          </Surface>

          {/* Linked Converted Project Banner */}
          {lead.convertedProjectId && (
            <Surface
              padding="sm"
              className="border-emerald-500/30 bg-emerald-950/20 flex items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-emerald-300">
                  Converted to Active Commission
                </div>
                <div className="text-[11px] font-mono text-[var(--vz-text-secondary)]">
                  Project ID: {lead.convertedProjectId}
                  {lead.draftQuoteNumber ? ` · Draft Quote: ${lead.draftQuoteNumber}` : ''}
                </div>
              </div>
              {onInspectProject && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onInspectProject(lead.convertedProjectId!);
                  }}
                >
                  Inspect Project
                </Button>
              )}
            </Surface>
          )}
        </div>
      )}
    </Drawer>
  );
}

/* -------------------------------------------------------------------------- */
/*                             LeadConversionModal                            */
/* -------------------------------------------------------------------------- */

export function LeadConversionModal({
  lead,
  onClose,
  onConverted,
}: {
  lead: LeadEnquiry | null;
  onClose: () => void;
  onConverted?: (result: { project: Project; draftQuote: InvoiceRecord }) => void;
}) {
  const { convertLeadToProject } = useFrontendData();
  const { showToast } = useAppStore();

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('London, UK');
  const [budgetUsd, setBudgetUsd] = useState('55000');
  const [allocatedHours, setAllocatedHours] = useState('180');
  const [targetLaunchDate, setTargetLaunchDate] = useState('2027-03-15');
  const [summary, setSummary] = useState('');
  const [selectedServices, setSelectedServices] = useState<CanonicalServiceKey[]>(['still-renders']);

  useEffect(() => {
    if (!lead) return;
    setTitle(`${lead.company} — ${lead.projectTypology}`);
    setBudgetUsd(String(parseBudgetMidpoint(lead.budgetRange)));
    setAllocatedHours(String(Math.max(80, lead.requestedServices.length * 60)));
    setTargetLaunchDate('2027-03-15');
    setSummary(lead.notes || '');
    setSelectedServices(
      lead.requestedServices.length > 0
        ? (lead.requestedServices as CanonicalServiceKey[])
        : ['still-renders', 'webxr']
    );
  }, [lead]);

  const toggleService = (key: CanonicalServiceKey) => {
    setSelectedServices((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    if (!title.trim()) {
      showToast('Enter a commission title to convert this lead.', 'error');
      return;
    }

    const result = convertLeadToProject(lead.id, {
      title: title.trim(),
      clientOrganization: lead.company,
      clientContactName: lead.fullName,
      clientContactEmail: lead.email,
      location: location.trim() || 'Global',
      typology: lead.projectTypology,
      budgetUsd: Math.max(1000, Number(budgetUsd) || 50000),
      allocatedHours: Math.max(10, Number(allocatedHours) || 120),
      targetLaunchDate: targetLaunchDate || '2027-03-15',
      summary:
        summary.trim() ||
        `Converted from brief ${lead.id} (${lead.company}) with ${selectedServices.length} scoped services.`,
      initialServices: selectedServices,
    });

    showToast(
      `Created active project ${result.project.code} in /app/admin/projects and linked draft quote ${result.draftQuote.invoiceNumber}.`,
      'success'
    );
    onConverted?.({ project: result.project, draftQuote: result.draftQuote });
    onClose();
  };

  return (
    <Dialog
      open={Boolean(lead)}
      onClose={onClose}
      title="Confirm Lead Conversion"
      description={
        lead
          ? `Convert ${lead.company} (${lead.fullName}) into an active commission in /app/admin/projects and auto-generate a linked draft quote.`
          : undefined
      }
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" form="lead-conversion-confirm-form">
            <FolderPlus className="w-3.5 h-3.5" />
            Confirm &amp; Create Project + Draft Quote
          </Button>
        </>
      }
    >
      {lead && (
        <form id="lead-conversion-confirm-form" onSubmit={handleConfirm} className="space-y-4">
          {/* Conversion Actions Summary Banner */}
          <div className="p-3.5 rounded-xl bg-[#0d141c] border border-cyan-400/25 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#63D7E8]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Conversion Automation Preview</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono text-[#D6DADF]">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Create active project in /app/admin/projects</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Generate linked Draft Quote (VZT-QTE-…)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Provision Client Portal access code</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Mark lead status as Converted</span>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="conv-title"
              label="Active Project Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              id="conv-location"
              label="Project Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <Input
              id="conv-budget"
              type="number"
              min={1000}
              step={500}
              label={`Draft Quote Amount (USD · Band ${lead.budgetRange})`}
              value={budgetUsd}
              onChange={(e) => setBudgetUsd(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                id="conv-hours"
                type="number"
                min={10}
                label="Budget Hours"
                value={allocatedHours}
                onChange={(e) => setAllocatedHours(e.target.value)}
              />
              <Input
                id="conv-launch"
                type="date"
                label="Target Launch"
                value={targetLaunchDate}
                onChange={(e) => setTargetLaunchDate(e.target.value)}
              />
            </div>
          </div>

          {/* Scoped Services Picker */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--vz-text-secondary)]">
              Scoped Services ({selectedServices.length} selected)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CANONICAL_SERVICES_CATALOG.map((svc) => {
                const active = selectedServices.includes(svc.key);
                return (
                  <button
                    key={svc.key}
                    type="button"
                    onClick={() => toggleService(svc.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-mono border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0d141c] text-[#63D7E8] border-cyan-400/50 font-semibold'
                        : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-[var(--vz-border)] hover:text-[var(--vz-text-primary)]'
                    }`}
                  >
                    {formatServiceLabel(svc.key)}
                  </button>
                );
              })}
            </div>
          </div>

          <Textarea
            id="conv-summary"
            label="Commission Scope & Quote Notes"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />

          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--vz-text-tertiary)]">
            <MapPin className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>
              Client: {lead.company} ({lead.fullName} · {lead.email})
            </span>
          </div>
        </form>
      )}
    </Dialog>
  );
}
