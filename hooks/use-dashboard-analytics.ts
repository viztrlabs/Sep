'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export type DashboardRoleScope = 'super_admin' | 'admin' | 'user' | 'client';

export type DashboardEventKind = 'navigation' | 'interaction';

export interface DashboardAnalyticsEvent {
  id: string;
  kind: DashboardEventKind;
  role: DashboardRoleScope;
  route: string;
  section?: string;
  label: string;
  actionType: 'route_view' | 'section_switch' | 'click' | 'filter' | 'tab_switch' | 'action';
  durationMs?: number;
  transitionMs?: number;
  timestamp: number;
}

export interface RoutePerformanceRow {
  route: string;
  role: DashboardRoleScope;
  visits: number;
  interactions: number;
  avgDwellMs: number;
  avgTransitionMs: number;
  lastVisitedAt: number;
}

export interface TopInteractionRow {
  label: string;
  route: string;
  actionType: string;
  count: number;
  lastTriggeredAt: number;
}

export interface DashboardPerformanceSnapshot {
  totalNavigations: number;
  totalInteractions: number;
  uniqueRoutes: number;
  avgDwellMs: number;
  avgTransitionMs: number;
  routes: RoutePerformanceRow[];
  topInteractions: TopInteractionRow[];
  recentEvents: DashboardAnalyticsEvent[];
  updatedAt: number;
}

const STORAGE_KEY = 'viztr_dashboard_perf_v1';
const SESSION_KEY = 'viztr_dashboard_session_id';
const UPDATE_EVENT = 'viztr:dashboard-analytics-updated';
const MAX_STORED_EVENTS = 300;

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = `dash_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return 'dash_ephemeral';
  }
}

function sanitizeLabel(raw: string | null | undefined, maxLen = 64): string {
  if (!raw) return '';
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function readStoredDashboardEvents(): DashboardAnalyticsEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DashboardAnalyticsEvent =>
        Boolean(item && typeof item.id === 'string' && typeof item.route === 'string' && typeof item.timestamp === 'number')
    );
  } catch {
    return [];
  }
}

function writeStoredDashboardEvents(events: DashboardAnalyticsEvent[]) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = events.slice(-MAX_STORED_EVENTS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function appendDashboardEvents(newEvents: DashboardAnalyticsEvent[]) {
  if (!newEvents.length) return;
  const existing = readStoredDashboardEvents();
  writeStoredDashboardEvents([...existing, ...newEvents]);
}

export function clearStoredDashboardEvents() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function computeDashboardPerformanceSnapshot(
  events: DashboardAnalyticsEvent[],
  roleFilter?: DashboardRoleScope | 'all'
): DashboardPerformanceSnapshot {
  const scoped =
    roleFilter && roleFilter !== 'all' ? events.filter((e) => e.role === roleFilter) : events;

  const navEvents = scoped.filter((e) => e.kind === 'navigation');
  const interactionEvents = scoped.filter((e) => e.kind === 'interaction');

  const routeMap = new Map<
    string,
    {
      route: string;
      role: DashboardRoleScope;
      visits: number;
      interactions: number;
      dwellSum: number;
      dwellCount: number;
      transitionSum: number;
      transitionCount: number;
      lastVisitedAt: number;
    }
  >();

  let totalDwellSum = 0;
  let totalDwellCount = 0;
  let totalTransitionSum = 0;
  let totalTransitionCount = 0;

  for (const ev of scoped) {
    const key = ev.section ? `${ev.route}#${ev.section}` : ev.route;
    let bucket = routeMap.get(key);
    if (!bucket) {
      bucket = {
        route: key,
        role: ev.role,
        visits: 0,
        interactions: 0,
        dwellSum: 0,
        dwellCount: 0,
        transitionSum: 0,
        transitionCount: 0,
        lastVisitedAt: ev.timestamp,
      };
      routeMap.set(key, bucket);
    }

    if (ev.timestamp > bucket.lastVisitedAt) {
      bucket.lastVisitedAt = ev.timestamp;
    }

    if (ev.kind === 'navigation') {
      bucket.visits += 1;
      if (typeof ev.durationMs === 'number' && ev.durationMs > 0) {
        bucket.dwellSum += ev.durationMs;
        bucket.dwellCount += 1;
        totalDwellSum += ev.durationMs;
        totalDwellCount += 1;
      }
      if (typeof ev.transitionMs === 'number' && ev.transitionMs >= 0) {
        bucket.transitionSum += ev.transitionMs;
        bucket.transitionCount += 1;
        totalTransitionSum += ev.transitionMs;
        totalTransitionCount += 1;
      }
    } else {
      bucket.interactions += 1;
    }
  }

  const routes: RoutePerformanceRow[] = Array.from(routeMap.values())
    .map((b) => ({
      route: b.route,
      role: b.role,
      visits: b.visits,
      interactions: b.interactions,
      avgDwellMs: b.dwellCount > 0 ? Math.round(b.dwellSum / b.dwellCount) : 0,
      avgTransitionMs: b.transitionCount > 0 ? Math.round(b.transitionSum / b.transitionCount) : 0,
      lastVisitedAt: b.lastVisitedAt,
    }))
    .sort((a, b) => b.visits + b.interactions - (a.visits + a.interactions));

  const interactionMap = new Map<string, TopInteractionRow>();
  for (const ev of interactionEvents) {
    const key = `${ev.label}::${ev.route}`;
    const existing = interactionMap.get(key);
    if (existing) {
      existing.count += 1;
      if (ev.timestamp > existing.lastTriggeredAt) {
        existing.lastTriggeredAt = ev.timestamp;
      }
    } else {
      interactionMap.set(key, {
        label: ev.label,
        route: ev.route,
        actionType: ev.actionType,
        count: 1,
        lastTriggeredAt: ev.timestamp,
      });
    }
  }

  const topInteractions = Array.from(interactionMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  return {
    totalNavigations: navEvents.length,
    totalInteractions: interactionEvents.length,
    uniqueRoutes: routes.length,
    avgDwellMs: totalDwellCount > 0 ? Math.round(totalDwellSum / totalDwellCount) : 0,
    avgTransitionMs: totalTransitionCount > 0 ? Math.round(totalTransitionSum / totalTransitionCount) : 0,
    routes,
    topInteractions,
    recentEvents: scoped.slice(-25).reverse(),
    updatedAt: Date.now(),
  };
}

function normalizeRoleScope(role?: string): DashboardRoleScope {
  const raw = String(role || '').toLowerCase();
  if (raw === 'super_admin' || raw === 'superadmin') return 'super_admin';
  if (raw === 'admin' || raw === 'manager') return 'admin';
  if (raw === 'client' || raw === 'viewer') return 'client';
  return 'user';
}

interface UseDashboardAnalyticsOptions {
  role?: string;
  activeSection?: string;
  enabled?: boolean;
}

/**
 * Tracks dashboard route/section navigations (dwell time + render transition latency)
 * and semantic UI interactions across the dashboard, persisting locally for real-time
 * UI updates and syncing sanitized telemetry batches to /api/analytics/performance.
 */
export function useDashboardAnalytics(options: UseDashboardAnalyticsOptions = {}) {
  const pathname = usePathname() || '/';
  const role = normalizeRoleScope(options.role);
  const activeSection = options.activeSection;
  const enabled = options.enabled ?? true;

  const pendingQueueRef = useRef<DashboardAnalyticsEvent[]>([]);
  const lastViewRef = useRef<{ route: string; section?: string; enteredAt: number } | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushToServer = useCallback((useKeepalive = false) => {
    if (typeof window === 'undefined') return;
    const batch = pendingQueueRef.current.splice(0, 40);
    if (batch.length === 0) return;

    const payload = JSON.stringify({
      sessionId: getOrCreateSessionId(),
      timestamp: Date.now(),
      events: batch.map((ev) => ({
        kind: ev.kind,
        role: ev.role,
        route: ev.route,
        section: ev.section,
        label: ev.label,
        actionType: ev.actionType,
        durationMs: ev.durationMs,
        transitionMs: ev.transitionMs,
        timestamp: ev.timestamp,
      })),
    });

    try {
      fetch('/api/analytics/performance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: useKeepalive,
      }).catch(() => {
        // Non-blocking telemetry
      });
    } catch {
      // Ignore network errors
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      flushToServer(false);
    }, 3500);
  }, [flushToServer]);

  const recordEvent = useCallback(
    (event: Omit<DashboardAnalyticsEvent, 'id' | 'timestamp'>) => {
      const fullEvent: DashboardAnalyticsEvent = {
        ...event,
        id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      appendDashboardEvents([fullEvent]);
      pendingQueueRef.current.push(fullEvent);
      if (pendingQueueRef.current.length >= 12) {
        flushToServer(false);
      } else {
        scheduleFlush();
      }
    },
    [flushToServer, scheduleFlush]
  );

  // Track route & section navigation with dwell time and paint transition latency
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const nowPerf = performance.now();
    const prev = lastViewRef.current;

    if (prev && (prev.route !== pathname || prev.section !== activeSection)) {
      const dwellMs = Math.max(50, Math.round(nowPerf - prev.enteredAt));
      // Record dwell duration on previous route before entering new one
      const existing = readStoredDashboardEvents();
      for (let i = existing.length - 1; i >= 0; i--) {
        if (
          existing[i].kind === 'navigation' &&
          existing[i].route === prev.route &&
          existing[i].section === prev.section &&
          !existing[i].durationMs
        ) {
          existing[i] = { ...existing[i], durationMs: Math.min(dwellMs, 3_600_000) };
          writeStoredDashboardEvents(existing);
          break;
        }
      }
    }

    lastViewRef.current = { route: pathname, section: activeSection, enteredAt: nowPerf };

    let rafId = 0;
    rafId = window.requestAnimationFrame(() => {
      const transitionMs = Math.max(1, Math.round(performance.now() - nowPerf));
      const label = activeSection
        ? `${pathname} · ${activeSection.replace(/-/g, ' ')}`
        : pathname;

      recordEvent({
        kind: 'navigation',
        role,
        route: pathname,
        section: activeSection,
        label: sanitizeLabel(label, 80),
        actionType: activeSection ? 'section_switch' : 'route_view',
        transitionMs,
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [pathname, activeSection, role, enabled, recordEvent]);

  // Delegated semantic click/interaction tracking (zero PII / never captures input values)
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const interactive = target.closest('button, a, [role="tab"], [data-track]') as HTMLElement | null;
      if (!interactive) return;

      // Skip inputs/passwords entirely
      const tag = interactive.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const explicitTrack = interactive.getAttribute('data-track');
      const ariaLabel = interactive.getAttribute('aria-label') || interactive.getAttribute('title');
      const textContent = interactive.textContent;
      const label = sanitizeLabel(explicitTrack || ariaLabel || textContent, 56);
      if (!label) return;

      const roleAttr = interactive.getAttribute('role');
      const actionType: DashboardAnalyticsEvent['actionType'] =
        roleAttr === 'tab'
          ? 'tab_switch'
          : explicitTrack?.startsWith('filter')
            ? 'filter'
            : tag === 'a'
              ? 'click'
              : 'action';

      recordEvent({
        kind: 'interaction',
        role,
        route: pathname,
        section: activeSection,
        label,
        actionType,
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (lastViewRef.current) {
          const dwellMs = Math.max(50, Math.round(performance.now() - lastViewRef.current.enteredAt));
          const existing = readStoredDashboardEvents();
          for (let i = existing.length - 1; i >= 0; i--) {
            if (existing[i].kind === 'navigation' && existing[i].route === lastViewRef.current.route) {
              existing[i] = { ...existing[i], durationMs: Math.min(dwellMs, 3_600_000) };
              writeStoredDashboardEvents(existing);
              break;
            }
          }
        }
        flushToServer(true);
      }
    };

    document.addEventListener('click', handleClick, { passive: true, capture: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibility);
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      flushToServer(true);
    };
  }, [enabled, pathname, activeSection, role, recordEvent, flushToServer]);

  const trackInteraction = useCallback(
    (label: string, actionType: DashboardAnalyticsEvent['actionType'] = 'action') => {
      const clean = sanitizeLabel(label, 64);
      if (!clean) return;
      recordEvent({
        kind: 'interaction',
        role,
        route: pathname,
        section: activeSection,
        label: clean,
        actionType,
      });
    },
    [role, pathname, activeSection, recordEvent]
  );

  return { trackInteraction, flushNow: () => flushToServer(false) };
}

/**
 * Reactive reader hook that subscribes to live dashboard navigation & interaction updates
 * and optionally merges persisted server events for Admin / Super Admin sessions.
 */
export function useDashboardPerformanceSnapshot(roleFilter: DashboardRoleScope | 'all' = 'all') {
  const [events, setEvents] = useState<DashboardAnalyticsEvent[]>([]);
  const [serverSynced, setServerSynced] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const refreshLocal = useCallback(() => {
    setEvents(readStoredDashboardEvents());
  }, []);

  const syncWithServer = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/analytics/performance', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const serverEvents: DashboardAnalyticsEvent[] = Array.isArray(json?.dashboardEvents)
          ? json.dashboardEvents
          : [];
        if (serverEvents.length > 0) {
          const local = readStoredDashboardEvents();
          const seen = new Set(local.map((e) => `${e.timestamp}:${e.route}:${e.label}`));
          const merged = [...local];
          for (const sev of serverEvents) {
            const key = `${sev.timestamp}:${sev.route}:${sev.label}`;
            if (!seen.has(key)) {
              merged.push(sev);
              seen.add(key);
            }
          }
          merged.sort((a, b) => a.timestamp - b.timestamp);
          writeStoredDashboardEvents(merged);
          setEvents(merged.slice(-MAX_STORED_EVENTS));
        }
        setServerSynced(true);
      }
    } catch {
      // Keep local snapshot
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    refreshLocal();
    const onUpdate = () => refreshLocal();
    window.addEventListener(UPDATE_EVENT, onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener(UPDATE_EVENT, onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, [refreshLocal]);

  const snapshot = computeDashboardPerformanceSnapshot(events, roleFilter);

  return {
    snapshot,
    serverSynced,
    syncing,
    syncWithServer,
    resetLocal: () => {
      clearStoredDashboardEvents();
      setEvents([]);
    },
  };
}
