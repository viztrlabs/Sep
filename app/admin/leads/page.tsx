'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import type { LeadRecord } from '@/app/api/admin/leads/route';
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  FolderPlus,
  Mail,
  RefreshCw,
} from 'lucide-react';

const STATUS_OPTIONS: LeadRecord['status'][] = [
  'New',
  'Under Review',
  'Qualified',
  'Proposal Sent',
  'Converted',
  'Active Project',
];

export default function AdminLeadsPage() {
  const { showToast } = useAppStore();
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/leads');
      const json = await res.json();
      if (res.ok && Array.isArray(json.leads)) {
        setLeads(json.leads);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeads();
  }, []);

  const handleStatusChange = async (id: string, status: LeadRecord['status']) => {
    const res = await fetch('/api/admin/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    const json = await res.json();
    if (res.ok && Array.isArray(json.leads)) {
      setLeads(json.leads);
      showToast(`Updated lead status to ${status}.`, 'success');
    }
  };

  const handleConvert = async (id: string) => {
    setConvertingId(id);
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setLeads(json.leads);
        showToast(
          `Provisioned ${json.project.id} (Access Key: ${json.project.clientAccessCode}).`,
          'success'
        );
      }
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-[#F3F0E9] pt-20 pb-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[#929BA4] hover:text-cyan-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Admin Dashboard</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Leads, Quote Inquiries &amp; Project Provisioning
            </h1>
            <p className="text-sm text-[#929BA4]">
              Track intake submissions, advance contract stages, and convert approved briefs into
              active client portal workspaces.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/forms"
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-semibold text-white"
            >
              Email &amp; Form Settings
            </Link>
            <button
              type="button"
              onClick={() => void loadLeads()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-400 text-[#090d16] text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 rounded-2xl border border-white/10 bg-[#0d1424]/60 text-sm text-[#929BA4]">
            Loading leads…
          </div>
        ) : (
          <div className="space-y-4">
            {leads.map((lead) => (
              <div
                key={lead.id}
                className="rounded-2xl border border-white/10 bg-[#0d1424]/85 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-950/60 border border-cyan-400/40 text-cyan-300 uppercase">
                      {lead.formType}
                    </span>
                    <span className="text-[#929BA4]">{lead.id}</span>
                    {lead.budget && <span className="text-emerald-300">· {lead.budget}</span>}
                    {lead.timeline && <span className="text-[#929BA4]">· {lead.timeline}</span>}
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {lead.projectTitle || lead.company || lead.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#D6DADF]">
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5 text-cyan-400" />
                      {lead.name} {lead.company ? `(${lead.company})` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[#929BA4]">
                      <Mail className="w-3.5 h-3.5 text-cyan-400" />
                      {lead.email}
                    </span>
                  </div>
                  {lead.message && (
                    <p className="text-xs text-[#929BA4] leading-relaxed">{lead.message}</p>
                  )}
                  {lead.convertedProjectId && (
                    <div className="inline-flex flex-wrap items-center gap-2 pt-1 text-xs font-mono text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        Provisioned: {lead.convertedProjectId} · Access Key: {lead.clientAccessCode}
                      </span>
                      <Link
                        href={`/app/client/projects/${encodeURIComponent(lead.convertedProjectId)}`}
                        className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                      >
                        <span>Open Client Workspace</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <select
                    value={lead.status}
                    onChange={(e) =>
                      void handleStatusChange(lead.id, e.target.value as LeadRecord['status'])
                    }
                    aria-label={`Status for ${lead.name}`}
                    className="px-3 py-2 rounded-xl border border-white/15 bg-[#101829] text-xs font-semibold text-white"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={convertingId === lead.id}
                    onClick={() => void handleConvert(lead.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#090d16] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>
                      {convertingId === lead.id
                        ? 'Provisioning…'
                        : lead.convertedProjectId
                        ? 'Re-Sync Project'
                        : 'Convert Lead to Client Project'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
