'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Headset,
  Clock,
  Users,
  Activity,
  RefreshCw,
  Search,
  Copy,
  Check,
  Power,
  Wifi,
  WifiOff,
  AlertCircle,
  Download,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/lib/store';

export type VRSessionStatus = 'active' | 'idle' | 'disconnected' | 'ended';

export interface VRSessionRecord {
  id: string;
  user_id: string;
  status: VRSessionStatus;
  started_at: string;
  ended_at?: string | null;
  duration_seconds?: number | null;
  experience_id?: string | null;
  device_label?: string | null;
  updated_at?: string | null;
}

type RealtimeConnectionState = 'connecting' | 'connected' | 'disconnected' | 'unconfigured';

const VALID_STATUSES: ReadonlySet<string> = new Set(['active', 'idle', 'disconnected', 'ended']);

function normalizeSession(raw: Record<string, unknown>): VRSessionRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const userId = typeof raw.user_id === 'string' && raw.user_id.trim() ? raw.user_id.trim() : null;
  if (!id || !userId) return null;

  const rawStatus = typeof raw.status === 'string' ? raw.status.toLowerCase() : 'active';
  const status: VRSessionStatus = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as VRSessionStatus)
    : 'active';

  const startedAt =
    typeof raw.started_at === 'string' && !Number.isNaN(Date.parse(raw.started_at))
      ? raw.started_at
      : new Date().toISOString();

  const durationNum =
    typeof raw.duration_seconds === 'number' && Number.isFinite(raw.duration_seconds)
      ? Math.max(0, Math.floor(raw.duration_seconds))
      : null;

  return {
    id,
    user_id: userId,
    status,
    started_at: startedAt,
    ended_at: typeof raw.ended_at === 'string' ? raw.ended_at : null,
    duration_seconds: durationNum,
    experience_id: typeof raw.experience_id === 'string' ? raw.experience_id : null,
    device_label: typeof raw.device_label === 'string' ? raw.device_label : null,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : null,
  };
}

function getElapsedSeconds(session: VRSessionRecord, nowMs: number): number {
  if (session.status === 'active' || session.status === 'idle') {
    const startMs = Date.parse(session.started_at);
    if (Number.isFinite(startMs)) {
      return Math.max(0, Math.floor((nowMs - startMs) / 1000));
    }
  }
  if (typeof session.duration_seconds === 'number' && Number.isFinite(session.duration_seconds)) {
    return Math.max(0, Math.floor(session.duration_seconds));
  }
  const startMs = Date.parse(session.started_at);
  const endMs = session.ended_at ? Date.parse(session.ended_at) : nowMs;
  if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
    return Math.max(0, Math.floor((endMs - startMs) / 1000));
  }
  return 0;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildActiveSessionsCsv(activeSessions: VRSessionRecord[], nowMs: number): string {
  const exportedAt = new Date(nowMs).toISOString();
  const headers = [
    'Session ID',
    'User ID',
    'Status',
    'Duration (HH:MM:SS)',
    'Duration (Seconds)',
    'Started At (UTC)',
    'Device',
    'Experience ID',
    'Updated At (UTC)',
    'Exported At (UTC)',
  ];

  const rows = activeSessions.map((session) => {
    const elapsed = getElapsedSeconds(session, nowMs);
    return [
      session.id,
      session.user_id,
      session.status,
      formatDuration(elapsed),
      elapsed,
      session.started_at,
      session.device_label || 'WebXR Headset',
      session.experience_id || '',
      session.updated_at || '',
      exportedAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
}

const STATUS_STYLES: Record<
  VRSessionStatus,
  { label: string; dot: string; text: string; bg: string; border: string }
> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-400',
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
  },
  idle: {
    label: 'Idle',
    dot: 'bg-amber-400',
    text: 'text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
  },
  disconnected: {
    label: 'Disconnected',
    dot: 'bg-rose-400',
    text: 'text-rose-300',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
  },
  ended: {
    label: 'Ended',
    dot: 'bg-zinc-500',
    text: 'text-zinc-400',
    bg: 'bg-zinc-500/10',
    border: 'border-zinc-700',
  },
};

export default function VRSessionMonitor() {
  const { showToast } = useAppStore();
  const [sessions, setSessions] = useState<VRSessionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState<boolean>(true);
  const [realtimeState, setRealtimeState] = useState<RealtimeConnectionState>(
    isSupabaseConfigured() ? 'connecting' : 'unconfigured'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | VRSessionStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [terminatingId, setTerminatingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Sync authoritative session snapshot from server API
  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/vr-sessions', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to load VR sessions');
      }
      setServerConfigured(Boolean(data.configured));
      const normalized = Array.isArray(data.sessions)
        ? data.sessions
            .map((row: Record<string, unknown>) => normalizeSession(row))
            .filter((s: VRSessionRecord | null): s is VRSessionRecord => s !== null)
        : [];
      setSessions(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch VR sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial authoritative hydration
  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Real-time Supabase postgres_changes subscription on public.vr_sessions
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setRealtimeState('unconfigured');
      return;
    }

    setRealtimeState('connecting');
    let hasConnectedOnce = false;

    const channel = supabase
      .channel('admin-vr-sessions-monitor')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vr_sessions' },
        (payload: {
          eventType?: string;
          new?: Record<string, unknown>;
          old?: Record<string, unknown>;
        }) => {
          const eventType = payload?.eventType;

          if (eventType === 'DELETE') {
            const removedId = typeof payload?.old?.id === 'string' ? payload.old.id : null;
            if (!removedId) return;
            setSessions((prev) => prev.filter((item) => item.id !== removedId));
            return;
          }

          if (!payload?.new) return;
          const incoming = normalizeSession(payload.new);
          if (!incoming) return;

          // Idempotent upsert: prevents duplicates across reconnect races or duplicate broadcasts
          setSessions((prev) => {
            const existingIdx = prev.findIndex((item) => item.id === incoming.id);
            if (existingIdx >= 0) {
              const next = [...prev];
              next[existingIdx] = incoming;
              return next;
            }
            return [incoming, ...prev];
          });
        }
      )
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeState('connected');
          // Re-sync full authoritative snapshot after a reconnect
          if (hasConnectedOnce) {
            fetchSessions();
          }
          hasConnectedOnce = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeState('disconnected');
        }
      });

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Channel cleanup guard
      }
    };
  }, [fetchSessions]);

  // Display clock ticker strictly for rendering live elapsed duration from authoritative started_at
  const hasRunningSession = useMemo(
    () => sessions.some((s) => s.status === 'active' || s.status === 'idle'),
    [sessions]
  );

  useEffect(() => {
    if (!hasRunningSession) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasRunningSession]);

  const handleCopyUserId = async (userId: string) => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopiedId(userId);
      showToast('User ID copied to clipboard.', 'info');
      window.setTimeout(() => setCopiedId((curr) => (curr === userId ? null : curr)), 1800);
    } catch {
      showToast('Clipboard access unavailable.', 'error');
    }
  };

  const handleEndSession = async (session: VRSessionRecord) => {
    const previous = sessions;
    const endedAt = new Date().toISOString();
    const elapsed = getElapsedSeconds(session, Date.now());

    setTerminatingId(session.id);
    // Optimistic update with rollback on rejection
    setSessions((prev) =>
      prev.map((item) =>
        item.id === session.id
          ? { ...item, status: 'ended', ended_at: endedAt, duration_seconds: elapsed }
          : item
      )
    );

    try {
      const res = await fetch('/api/admin/vr-sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: session.id, status: 'ended' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not terminate VR session');
      }
      showToast(`VR session for ${session.user_id} ended.`, 'success');
    } catch (err) {
      setSessions(previous);
      showToast(err instanceof Error ? err.message : 'Failed to end session.', 'error');
    } finally {
      setTerminatingId(null);
    }
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      const statusOk = statusFilter === 'all' || s.status === statusFilter;
      const searchOk =
        !q ||
        s.user_id.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.experience_id && s.experience_id.toLowerCase().includes(q)) ||
        (s.device_label && s.device_label.toLowerCase().includes(q));
      return statusOk && searchOk;
    });
  }, [sessions, statusFilter, searchQuery]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => s.status === 'active'),
    [sessions]
  );

  const handleExportActiveCsv = () => {
    if (activeSessions.length === 0) {
      showToast('No active VR sessions available to export.', 'info');
      return;
    }

    try {
      const exportNow = Date.now();
      const csvContent = buildActiveSessionsCsv(activeSessions, exportNow);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const stamp = new Date(exportNow).toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const link = document.createElement('a');
      link.href = url;
      link.download = `viztr-active-vr-sessions-${stamp}Z.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(
        `Exported ${activeSessions.length} active VR ${activeSessions.length === 1 ? 'session' : 'sessions'} to CSV.`,
        'success'
      );
    } catch {
      showToast('Unable to export VR sessions right now.', 'error');
    }
  };

  const metrics = useMemo(() => {
    const active = activeSessions;
    const idle = sessions.filter((s) => s.status === 'idle');
    const uniqueUsers = new Set([...active, ...idle].map((s) => s.user_id)).size;
    const avgSec =
      active.length > 0
        ? Math.round(active.reduce((sum, s) => sum + getElapsedSeconds(s, nowMs), 0) / active.length)
        : 0;
    return {
      activeCount: active.length,
      idleCount: idle.length,
      uniqueUsers,
      avgDuration: formatDuration(avgSec),
    };
  }, [activeSessions, sessions, nowMs]);

  const connectionBadge =
    realtimeState === 'connected'
      ? {
          icon: Wifi,
          label: 'Supabase Realtime Connected',
          cls: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
        }
      : realtimeState === 'connecting'
      ? {
          icon: RefreshCw,
          label: 'Connecting Realtime...',
          cls: 'text-[#63D7E8] border-[#63D7E8]/30 bg-[#63D7E8]/10',
        }
      : realtimeState === 'unconfigured'
      ? {
          icon: WifiOff,
          label: 'Supabase Env Required',
          cls: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
        }
      : {
          icon: WifiOff,
          label: 'Realtime Disconnected',
          cls: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
        };

  const ConnectionIcon = connectionBadge.icon;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#63D7E8] font-bold uppercase tracking-wider">
            <Headset className="w-4 h-4" />
            <span>Super Admin Governance · Realtime Telemetry</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
            VR Session Monitor
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Live Supabase Realtime stream tracking active VR session status, elapsed duration, and participant user IDs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono ${connectionBadge.cls}`}
          >
            <ConnectionIcon
              className={`w-3.5 h-3.5 ${realtimeState === 'connecting' ? 'animate-spin' : ''}`}
            />
            <span>{connectionBadge.label}</span>
          </div>

          <button
            type="button"
            onClick={handleExportActiveCsv}
            disabled={activeSessions.length === 0}
            title={
              activeSessions.length > 0
                ? `Export ${activeSessions.length} active VR session(s) to CSV`
                : 'No active VR sessions to export'
            }
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#63D7E8]/10 hover:bg-[#63D7E8]/20 border border-[#63D7E8]/35 text-xs font-mono tabular-nums text-[#63D7E8] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              Export Active CSV{activeSessions.length > 0 ? ` (${activeSessions.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={fetchSessions}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#201f20] hover:bg-[#303941] border border-[#353436] text-xs font-mono text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* CONFIGURATION NOTICE IF SUPABASE ENV IS NOT SET */}
      {(!serverConfigured || realtimeState === 'unconfigured') && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-100">
              Supabase Realtime environment variables not configured
            </div>
            <p className="text-amber-200/80 leading-relaxed">
              Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
              <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, then apply{' '}
              <code className="font-mono">supabase/migrations/20261126_vr_sessions_realtime.sql</code> to stream live VR sessions.
            </p>
          </div>
        </div>
      )}

      {/* ERROR BANNER */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchSessions}
            className="px-3 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-mono cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* SUMMARY KPI ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#1B2025] border border-[#303941] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[#929BA4]">
            <span>Active VR Sessions</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-display font-bold text-white font-mono">
            {metrics.activeCount}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#1B2025] border border-[#303941] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[#929BA4]">
            <span>Idle / Standby</span>
            <Headset className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-display font-bold text-white font-mono">
            {metrics.idleCount}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#1B2025] border border-[#303941] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[#929BA4]">
            <span>Connected User IDs</span>
            <Users className="w-4 h-4 text-[#63D7E8]" />
          </div>
          <div className="text-2xl font-display font-bold text-white font-mono">
            {metrics.uniqueUsers}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#1B2025] border border-[#303941] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[#929BA4]">
            <span>Avg Active Duration</span>
            <Clock className="w-4 h-4 text-[#63D7E8]" />
          </div>
          <div className="text-2xl font-display font-bold text-white font-mono">
            {metrics.avgDuration}
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH CONTROLS */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'idle', 'disconnected', 'ended'] as const).map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono capitalize border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#63D7E8]/15 text-[#63D7E8] border-[#63D7E8]/40 font-bold'
                    : 'bg-[#1B2025] text-[#A1A1AA] border-[#303941] hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by User ID, session, or headset..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#1B2025] border border-[#303941] text-xs font-mono text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#63D7E8]"
          />
        </div>
      </div>

      {/* LIVE SESSIONS TABLE */}
      <div className="rounded-xl border border-[#303941] bg-[#1B2025] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#303941] bg-[#14181C] text-[11px] font-mono uppercase tracking-wider text-[#929BA4]">
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">User ID</th>
                <th className="py-3.5 px-4">Duration</th>
                <th className="py-3.5 px-4">Started</th>
                <th className="py-3.5 px-4">Device / Experience</th>
                <th className="py-3.5 px-4 text-right">Governance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#303941] text-xs">
              {loading && sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center font-mono text-[#929BA4]">
                    Syncing live VR sessions from Supabase...
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-4 text-center space-y-2">
                    <Headset className="w-8 h-8 text-[#71717A] mx-auto" />
                    <div className="text-sm font-medium text-white">No VR sessions matching filter</div>
                    <p className="text-xs text-[#929BA4] max-w-md mx-auto">
                      Incoming rows inserted into <code className="font-mono">public.vr_sessions</code> will appear here automatically via Supabase Realtime.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => {
                  const st = STATUS_STYLES[session.status];
                  const elapsed = getElapsedSeconds(session, nowMs);
                  const canEnd = session.status === 'active' || session.status === 'idle';

                  return (
                    <tr
                      key={session.id}
                      className="hover:bg-[#232A31]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-md border font-mono font-semibold text-[11px] ${st.bg} ${st.border} ${st.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-white">
                        <div className="flex items-center gap-2">
                          <span className="truncate max-w-[180px]" title={session.user_id}>
                            {session.user_id}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyUserId(session.user_id)}
                            title="Copy User ID"
                            className="p-1 rounded hover:bg-white/10 text-[#929BA4] hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedId === session.user_id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-[#63D7E8] whitespace-nowrap">
                        {formatDuration(elapsed)}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[#A1A1AA] whitespace-nowrap">
                        {formatTimestamp(session.started_at)}
                      </td>

                      <td className="py-3.5 px-4 text-[#D5DDE3]">
                        <div className="truncate max-w-[220px]">
                          {session.device_label || 'WebXR Headset'}
                        </div>
                        {session.experience_id && (
                          <div className="text-[11px] font-mono text-[#71717A] truncate max-w-[220px]">
                            {session.experience_id}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {canEnd ? (
                          <button
                            type="button"
                            disabled={terminatingId === session.id}
                            onClick={() => handleEndSession(session)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 font-mono text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{terminatingId === session.id ? 'Ending...' : 'End Session'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-[#71717A]">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
