'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  LifeBuoy,
  MessageSquare,
  Plus,
  Send,
  type LucideIcon,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';

export interface AdminTabDefinition {
  key: string;
  label: string;
  icon?: LucideIcon;
  badge?: string;
}

export interface AdminTabQuickAction {
  label: string;
  href?: string;
  onClick?: () => void;
  external?: boolean;
}

export function AdminTabbedContainer({
  eyebrow,
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  quickActions = [],
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  tabs: AdminTabDefinition[];
  activeTab: string;
  onTabChange: (tabKey: string) => void;
  quickActions?: AdminTabQuickAction[];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-lg bg-[#201f20] border border-[#353436] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#63D7E8] font-semibold">
              {eyebrow}
            </div>
            <h2 className="text-lg sm:text-xl font-display font-bold text-white">{title}</h2>
            <p className="text-xs text-[#A1A1AA] max-w-3xl">{subtitle}</p>
          </div>
          {quickActions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {quickActions.map((action) =>
                action.href ? (
                  <Link
                    key={action.label}
                    href={action.href}
                    target={action.external ? '_blank' : undefined}
                    rel={action.external ? 'noopener noreferrer' : undefined}
                    className="px-3 py-1.5 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8]/50 text-xs font-mono text-[#dbfcff] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>{action.label}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    className="px-3 py-1.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 hover:bg-[#63D7E8]/25 text-xs font-mono font-semibold text-[#dbfcff] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{action.label}</span>
                  </button>
                )
              )}
            </div>
          )}
        </div>

        <div
          role="tablist"
          aria-label={`${title} tabs`}
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-md bg-[#131314] border border-[#353436]"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#dbfcff] font-semibold'
                    : 'border border-transparent text-[#A1A1AA] hover:text-white hover:bg-[#201f20]'
                }`}
              >
                {Icon && (
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#63D7E8]' : 'text-[#71717A]'
                    }`}
                  />
                )}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="text-[10px] font-mono tabular-nums text-[#71717A]">
                    · {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>{children}</div>
    </div>
  );
}

interface SupportTicketItem {
  id: string;
  subject: string;
  client: string;
  category: string;
  priority: 'Low' | 'Normal' | 'High';
  status: 'Open' | 'In Progress' | 'Resolved';
  updatedAt: string;
}

const INITIAL_SUPPORT_TICKETS: SupportTicketItem[] = [
  {
    id: 'SUP-204',
    subject: 'Meta Quest 3 WebXR bookmark setup for sales gallery',
    client: 'Atelier Nord Development · OBS-2026',
    category: 'WebXR Hardware',
    priority: 'Normal',
    status: 'In Progress',
    updatedAt: '2026-11-26',
  },
  {
    id: 'SUP-201',
    subject: 'Extend 8K press render download window for PR agency',
    client: 'Solarium Group · SOL-2026',
    category: 'Deliverables',
    priority: 'High',
    status: 'Resolved',
    updatedAt: '2026-11-24',
  },
  {
    id: 'SUP-198',
    subject: 'Add bilingual English/Arabic hotspot labels in Pano2VR tour',
    client: 'Vance Luxury Developments · VNC-2026',
    category: 'Spatial Release',
    priority: 'Normal',
    status: 'Open',
    updatedAt: '2026-11-22',
  },
];

export function InlineSupportTicketsPanel() {
  const { state } = useFrontendData();
  const { showToast } = useAppStore();
  const [tickets, setTickets] = useState<SupportTicketItem[]>(INITIAL_SUPPORT_TICKETS);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'In Progress' | 'Resolved'>('All');
  const [creating, setCreating] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newCategory, setNewCategory] = useState('WebXR Hardware');
  const [newPriority, setNewPriority] = useState<'Low' | 'Normal' | 'High'>('Normal');

  const filteredTickets =
    statusFilter === 'All' ? tickets : tickets.filter((t) => t.status === statusFilter);

  const openCount = tickets.filter((t) => t.status !== 'Resolved').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;

  const handleToggleStatus = (id: string) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextStatus =
          t.status === 'Open'
            ? 'In Progress'
            : t.status === 'In Progress'
            ? 'Resolved'
            : 'Open';
        showToast(`Ticket ${id} updated to ${nextStatus}.`, 'info');
        return {
          ...t,
          status: nextStatus,
          updatedAt: new Date().toISOString().slice(0, 10),
        };
      })
    );
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;
    const nextId = `SUP-${205 + tickets.length}`;
    const created: SupportTicketItem = {
      id: nextId,
      subject: newSubject.trim(),
      client: newClient.trim() || 'Studio Client Portal',
      category: newCategory,
      priority: newPriority,
      status: 'Open',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setTickets((prev) => [created, ...prev]);
    setNewSubject('');
    setNewClient('');
    setCreating(false);
    showToast(`Support ticket ${nextId} logged.`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-lg bg-[#201f20] border border-[#353436] space-y-1">
          <div className="text-[11px] font-mono text-[#A1A1AA]">Active Tickets</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-white">{openCount}</div>
          <div className="text-[11px] font-mono text-[#71717A]">Assigned to XR &amp; Delivery Ops</div>
        </div>
        <div className="p-4 rounded-lg bg-[#201f20] border border-[#353436] space-y-1">
          <div className="text-[11px] font-mono text-[#A1A1AA]">Resolved This Cycle</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-400">
            {resolvedCount}
          </div>
          <div className="text-[11px] font-mono text-[#71717A]">100% SLA adherence</div>
        </div>
        <div className="p-4 rounded-lg bg-[#201f20] border border-[#353436] space-y-1">
          <div className="text-[11px] font-mono text-[#A1A1AA]">Active Client Portals</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-[#63D7E8]">
            {state.projects.length}
          </div>
          <div className="text-[11px] font-mono text-[#71717A]">Linked access codes</div>
        </div>
      </div>

      <div className="rounded-lg bg-[#201f20] border border-[#353436] overflow-hidden">
        <div className="px-4 py-3 bg-[#131314] border-b border-[#353436] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-[#63D7E8]" />
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
              Client Support Queue
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#201f20] border border-[#353436]">
              {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                    statusFilter === status
                      ? 'bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#dbfcff] font-semibold'
                      : 'border border-transparent text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="px-3 py-1.5 rounded-md bg-[#63D7E8]/15 border border-[#63D7E8]/40 text-[#dbfcff] text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#63D7E8]/25 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Ticket</span>
            </button>
            <Link
              href="/app/admin/support"
              className="px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] hover:border-[#63D7E8]/40 text-xs font-mono text-[#A1A1AA] hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Full Support Console</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {creating && (
          <form
            onSubmit={handleCreateTicket}
            className="p-4 bg-[#131314]/80 border-b border-[#353436] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] block">Subject</label>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Describe client portal or XR issue..."
                className="w-full px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
                required
              />
            </div>
            <div className="md:col-span-3 space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] block">Client / Commission</label>
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="e.g. Nordic Monolith"
                className="w-full px-3 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white placeholder-[#71717A] focus:outline-none focus:border-[#63D7E8]"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] block">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
              >
                <option value="WebXR Hardware">WebXR Hardware</option>
                <option value="Spatial Release">Spatial Release</option>
                <option value="Deliverables">Deliverables</option>
                <option value="Client Portal">Client Portal</option>
              </select>
            </div>
            <div className="md:col-span-1 space-y-1">
              <label className="text-[11px] font-mono text-[#A1A1AA] block">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'Low' | 'Normal' | 'High')}
                className="w-full px-2 py-1.5 rounded-md bg-[#201f20] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#63D7E8]"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
              </select>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="w-full px-3 py-1.5 rounded-md bg-[#63D7E8] hover:bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Create</span>
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#353436] bg-[#131314]/60 text-[11px] text-[#71717A]">
                <th className="py-2.5 px-4 font-semibold">Ticket</th>
                <th className="py-2.5 px-4 font-semibold">Subject &amp; Client</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Priority</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#353436]/70">
              {filteredTickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4 text-[#63D7E8] font-semibold whitespace-nowrap">
                    {ticket.id}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-sans font-semibold text-white">{ticket.subject}</div>
                    <div className="text-[11px] text-[#71717A]">{ticket.client}</div>
                  </td>
                  <td className="py-3 px-4 text-[#A1A1AA] whitespace-nowrap">{ticket.category}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={
                        ticket.priority === 'High'
                          ? 'text-rose-400'
                          : ticket.priority === 'Normal'
                          ? 'text-[#dbfcff]'
                          : 'text-[#71717A]'
                      }
                    >
                      {ticket.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-[#e5e2e3]">
                      {ticket.status === 'Resolved' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : ticket.status === 'In Progress' ? (
                        <Clock className="w-3.5 h-3.5 text-[#63D7E8]" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      )}
                      <span>{ticket.status}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(ticket.id)}
                      className="px-2.5 py-1 rounded-md bg-[#131314] border border-[#353436] hover:border-[#63D7E8]/40 text-[11px] text-[#dbfcff] cursor-pointer transition-colors"
                    >
                      Cycle Status
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
