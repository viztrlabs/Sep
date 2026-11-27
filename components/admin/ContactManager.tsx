'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  Search,
  Filter,
  RefreshCw,
  X,
  CheckCircle2,
  Send,
  Archive,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  service_interest?: string;
  message?: string;
  status: 'new' | 'read' | 'responded' | 'archived';
  created_at: string;
  updated_at: string;
}

const CONTACT_STATUSES = ['new', 'read', 'responded', 'archived'] as const;
const SERVICE_INTERESTS = [
  'Still Renders',
  'Architectural Walkthrough & Animation',
  'WebXR',
  'WebAR',
  'Virtual Reality',
  'Virtual Tour',
  'VizSplat',
  'Other',
] as const;

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  new: { bg: 'bg-sky-950/40', text: 'text-sky-400', border: 'border-sky-800/40' },
  read: { bg: 'bg-amber-950/40', text: 'text-amber-400', border: 'border-amber-800/40' },
  responded: { bg: 'bg-emerald-950/40', text: 'text-emerald-400', border: 'border-emerald-800/40' },
  archived: { bg: 'bg-zinc-800/40', text: 'text-zinc-400', border: 'border-zinc-700/40' },
};

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ContactManager() {
  const { showToast } = useAppStore();
  const [contacts, setContacts] = useState<ContactSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedContact, setSelectedContact] = useState<ContactSubmission | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDetail, setShowDetail] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [notifyClientEmail, setNotifyClientEmail] = useState(true);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchContacts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchContacts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchInput) params.set('search', searchInput);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (serviceFilter !== 'all') params.set('service_interest', serviceFilter);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);

      const res = await fetch(`/api/contact?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setContacts(data.data || []);
      }
    } catch {
      showToast('Failed to load contact submissions', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id: string, status: ContactSubmission['status']) => {
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const updatedAt = new Date().toISOString();
        setContacts((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status, updated_at: updatedAt } : c))
        );
        if (selectedContact?.id === id) {
          setSelectedContact({ ...selectedContact, status, updated_at: updatedAt });
        }
        showToast('Status updated', 'success');
      }
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  const handleWorkflowAction = async (action: 'approve' | 'respond' | 'archive') => {
    if (!selectedContact) return;
    if (action === 'respond' && !replyDraft.trim()) {
      showToast('Enter a reply message before sending.', 'error');
      return;
    }
    setSubmittingAction(action);
    try {
      const res = await fetch(`/api/contact/${selectedContact.id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          replyMessage: replyDraft.trim() || undefined,
          notifyUser: action === 'archive' ? false : notifyClientEmail,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const updated = json.data as ContactSubmission;
        setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setSelectedContact(updated);
        setReplyDraft('');
        showToast(
          action === 'approve'
            ? `Inquiry approved${json.emailDispatched ? ' & client notified by email' : ''}.`
            : action === 'archive'
            ? 'Inquiry archived.'
            : `Reply recorded${json.emailDispatched ? ' & dispatched to client' : ''}.`,
          'success'
        );
      } else {
        showToast(json.error || 'Workflow action failed', 'error');
      }
    } catch {
      showToast('Unable to complete workflow action', 'error');
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/contact/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setContacts((prev) => prev.filter((c) => c.id !== id));
        if (selectedContact?.id === id) {
          setSelectedContact(null);
          setShowDetail(false);
        }
        setConfirmDeleteId(null);
        showToast('Submission deleted', 'success');
      }
    } catch {
      showToast('Failed to delete', 'error');
    }
  };

  const stats = useMemo(() => {
    const total = contacts.length;
    const byStatus: Record<string, number> = {};
    contacts.forEach((c) => {
      byStatus[c.status] = (byStatus[c.status] || 0) + 1;
    });
    return { total, byStatus };
  }, [contacts]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-xl bg-[#161A1E] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8] font-bold uppercase">
            <Mail className="w-4 h-4" />
            <span>INBOX & APPROVAL WORKFLOW</span>
          </div>
          <h2 className="text-2xl font-bold font-display text-white">Contact & Package Inquiries</h2>
          <p className="text-xs text-[#9BA6B2]">
            Review client briefs, approve scope inquiries, and dispatch client email notifications directly.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchContacts}
          className="px-4 py-2.5 rounded-lg bg-[#101316] hover:bg-white/5 border border-white/10 text-xs font-mono text-white flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: stats.total, color: 'text-white' },
          { label: 'New', value: stats.byStatus.new || 0, color: 'text-sky-400' },
          { label: 'Read', value: stats.byStatus.read || 0, color: 'text-amber-400' },
          { label: 'Approved / Replied', value: stats.byStatus.responded || 0, color: 'text-emerald-400' },
          { label: 'Archived', value: stats.byStatus.archived || 0, color: 'text-zinc-400' },
        ].map((stat) => (
          <div key={stat.label} className="p-4 rounded-xl bg-[#161A1E] border border-white/10 space-y-1">
            <div className="text-[10px] font-mono uppercase text-zinc-400 font-bold">{stat.label}</div>
            <div className={`text-xl font-bold font-mono tabular-nums ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl bg-[#161A1E] border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchContacts()}
              placeholder="Search by name, email, company, message..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-[#63D7E8]"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
            >
              <option value="all">All Statuses</option>
              {CONTACT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
            >
              <option value="all">All 7 Services</option>
              {SERVICE_INTERESTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
            />
            <button
              type="button"
              onClick={fetchContacts}
              className="px-3 py-2 rounded-lg bg-[#63D7E8] hover:opacity-90 text-[#091114] font-bold text-xs flex items-center gap-1.5 transition-opacity cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Apply</span>
            </button>
          </div>
        </div>
      </div>

      {/* Contacts List & Workflow Drawer */}
      {loading && contacts.length === 0 ? (
        <div className="flex items-center justify-center min-h-[260px]">
          <p className="text-xs font-mono text-zinc-400">Loading submissions...</p>
        </div>
      ) : contacts.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#161A1E] border border-white/10 text-center">
          <Mail className="w-8 h-8 text-zinc-500 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-white">No contact submissions found</h4>
          <p className="text-xs text-zinc-400 mt-1">Adjust your filters or wait for new client inquiries.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`space-y-3 ${selectedContact && showDetail ? 'lg:col-span-1' : 'lg:col-span-3'}`}>
            {contacts.map((contact) => {
              const isSelected = selectedContact?.id === contact.id;
              const statusStyle = STATUS_STYLES[contact.status] || STATUS_STYLES.new;
              return (
                <div
                  key={contact.id}
                  onClick={() => {
                    setSelectedContact(contact);
                    setShowDetail(true);
                    setConfirmDeleteId(null);
                  }}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#1D2329] border-[#63D7E8]'
                      : 'bg-[#161A1E] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-[#63D7E8] font-bold">{contact.id}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                      >
                        {contact.status}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500">{formatDate(contact.created_at)}</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">{contact.name}</h4>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{contact.company || 'Independent'}</div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{contact.email}</div>
                  </div>
                  {contact.service_interest && (
                    <div className="text-[10px] font-mono text-zinc-400">
                      Service: {contact.service_interest}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {selectedContact && showDetail && (
            <div className="lg:col-span-2">
              <div className="p-6 rounded-xl bg-[#161A1E] border border-white/10 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[#63D7E8]">{selectedContact.id}</span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {formatDateTime(selectedContact.created_at)}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white mt-1">{selectedContact.name}</h3>
                    <p className="text-xs text-zinc-400">
                      {selectedContact.company || 'Independent'} · {selectedContact.email}
                      {selectedContact.phone && ` · ${selectedContact.phone}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <select
                      value={selectedContact.status}
                      onChange={(e) =>
                        handleStatusChange(
                          selectedContact.id,
                          e.target.value as ContactSubmission['status']
                        )
                      }
                      className="px-3 py-2 rounded-lg bg-[#101316] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
                    >
                      {CONTACT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!!submittingAction}
                      onClick={() => handleWorkflowAction('approve')}
                      className="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{submittingAction === 'approve' ? 'Approving...' : 'Approve & Notify'}</span>
                    </button>
                    {confirmDeleteId === selectedContact.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(selectedContact.id)}
                        className="px-2.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedContact.id)}
                        className="p-2 rounded-lg bg-[#101316] hover:bg-rose-950/40 border border-white/10 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Delete submission"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4 text-xs">
                  {selectedContact.service_interest && (
                    <div className="p-4 rounded-xl bg-[#101316] border border-white/10 space-y-1.5">
                      <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">
                        Service / Package Interest
                      </div>
                      <div className="text-white font-medium">{selectedContact.service_interest}</div>
                    </div>
                  )}

                  {selectedContact.message && (
                    <div className="p-4 rounded-xl bg-[#101316] border border-white/10 space-y-1.5">
                      <div className="text-[10px] font-mono uppercase text-zinc-500 font-bold">
                        Project Brief
                      </div>
                      <div className="text-zinc-200 text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedContact.message}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-zinc-400 font-bold">
                        Admin Response & Client Email Notification
                      </span>
                      <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notifyClientEmail}
                          onChange={(e) => setNotifyClientEmail(e.target.checked)}
                        />
                        <span>Send email to client</span>
                      </label>
                    </div>
                    <textarea
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Write a tailored response, milestone quote summary, or follow-up schedule..."
                      rows={4}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#101316] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#63D7E8] resize-none"
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={!!submittingAction}
                        onClick={() => handleWorkflowAction('respond')}
                        className="px-4 py-2 rounded-lg bg-[#63D7E8] hover:opacity-90 text-[#091114] font-bold text-xs flex items-center gap-1.5 transition-opacity cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{submittingAction === 'respond' ? 'Sending...' : 'Send Reply & Mark Responded'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!!submittingAction}
                        onClick={() => handleWorkflowAction('archive')}
                        className="px-3.5 py-2 rounded-lg bg-[#101316] border border-white/10 hover:border-white/25 text-zinc-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archive</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>Updated: {formatDateTime(selectedContact.updated_at)}</span>
                    <span>ID: {selectedContact.id}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
