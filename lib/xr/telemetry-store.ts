import fs from 'node:fs/promises';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  IMMUTABLE_CACHE_CONTROL_HTTP,
  R2_BUCKET_CORS_POLICY,
  SUPABASE_ASSETS_BUCKET,
} from '@/lib/storage/cdn-headers';

export type TelemetryServiceType = 'WEBXR' | 'AR' | 'VR' | 'TOUR' | 'SPLAT';
export type TelemetryEventKind = 'VIEW' | 'QR_SCAN' | 'SESSION_HEARTBEAT';
export type TelemetryQrFormat = 'WEBAR' | 'VR';

export interface TelemetryEventEntry {
  id: string;
  event: TelemetryEventKind;
  slug: string;
  serviceType: TelemetryServiceType;
  sessionId: string;
  referrer?: string;
  route?: string;
  format?: TelemetryQrFormat;
  durationSeconds?: number;
  timestamp: string;
}

export interface TelemetrySessionEntry {
  sessionId: string;
  slug: string;
  serviceType: TelemetryServiceType;
  route?: string;
  startedAt: string;
  lastSeenAt: string;
  durationSeconds: number;
  qrScans: number;
}

export interface TelemetryShowcaseSummary {
  slug: string;
  serviceType: TelemetryServiceType;
  views: number;
  uniqueSessions: number;
  qrScansWebAr: number;
  qrScansVr: number;
  totalQrScans: number;
  avgDurationSeconds: number;
  lastSeenAt: string;
}

export interface TelemetrySummaryResponse {
  totalViews: number;
  uniqueSessions: number;
  avgSessionSeconds: number;
  avgSessionMinutes: string;
  qrScansTotal: number;
  qrScansWebAr: number;
  qrScansVr: number;
  activeSessionsCount: number;
  byShowcase: TelemetryShowcaseSummary[];
  byService: Array<{
    serviceType: TelemetryServiceType;
    views: number;
    qrScans: number;
    avgDurationSeconds: number;
  }>;
  recentEvents: TelemetryEventEntry[];
  supabaseSync: {
    configured: boolean;
    analyticsEventsRows: number;
    editorProjectViewsTotal: number;
  };
  cdnPolicy: {
    bucket: string;
    cacheControl: string;
    corsAllowedOrigins: readonly string[];
    corsExposeHeaders: readonly string[];
  };
}

interface TelemetryLedgerFile {
  viewsBySlug: Record<string, { views: number; serviceType: TelemetryServiceType; lastSeenAt: string }>;
  qrBySlug: Record<string, { webar: number; vr: number }>;
  sessions: Record<string, TelemetrySessionEntry>;
  recentEvents: TelemetryEventEntry[];
}

const TELEMETRY_LEDGER_PATH = path.join(process.cwd(), '.data', 'telemetry-events.json');
const MAX_RECENT_EVENTS = 200;
const MAX_SESSIONS = 1000;

let writeQueue: Promise<void> = Promise.resolve();

function createEmptyLedger(): TelemetryLedgerFile {
  return {
    viewsBySlug: {},
    qrBySlug: {},
    sessions: {},
    recentEvents: [],
  };
}

async function readLedger(): Promise<TelemetryLedgerFile> {
  try {
    const raw = await fs.readFile(TELEMETRY_LEDGER_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TelemetryLedgerFile>;
    return {
      viewsBySlug: parsed.viewsBySlug && typeof parsed.viewsBySlug === 'object' ? parsed.viewsBySlug : {},
      qrBySlug: parsed.qrBySlug && typeof parsed.qrBySlug === 'object' ? parsed.qrBySlug : {},
      sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
      recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents : [],
    };
  } catch {
    return createEmptyLedger();
  }
}

async function mutateLedger(mutator: (ledger: TelemetryLedgerFile) => void): Promise<TelemetryLedgerFile> {
  let result = createEmptyLedger();
  writeQueue = writeQueue.then(async () => {
    const ledger = await readLedger();
    mutator(ledger);

    if (ledger.recentEvents.length > MAX_RECENT_EVENTS) {
      ledger.recentEvents = ledger.recentEvents.slice(0, MAX_RECENT_EVENTS);
    }
    const sessionKeys = Object.keys(ledger.sessions);
    if (sessionKeys.length > MAX_SESSIONS) {
      const sorted = sessionKeys.sort((a, b) =>
        ledger.sessions[b].lastSeenAt.localeCompare(ledger.sessions[a].lastSeenAt)
      );
      const keep = new Set(sorted.slice(0, MAX_SESSIONS));
      for (const k of sessionKeys) {
        if (!keep.has(k)) delete ledger.sessions[k];
      }
    }

    await fs.mkdir(path.dirname(TELEMETRY_LEDGER_PATH), { recursive: true });
    await fs.writeFile(TELEMETRY_LEDGER_PATH, JSON.stringify(ledger, null, 2), 'utf8');
    result = ledger;
  });
  await writeQueue;
  return result;
}

async function syncViewToSupabase(entry: TelemetryEventEntry): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;
  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    await admin.from('analytics_events').insert({
      event_type: entry.event,
      slug: entry.slug,
      service_type: entry.serviceType,
      session_id: entry.sessionId,
      referrer: entry.referrer || null,
      route: entry.route || null,
      metadata: entry.format ? { format: entry.format } : {},
      created_at: entry.timestamp,
    });
  } catch {
    // Non-fatal if analytics_events table is not yet provisioned
  }

  if (entry.event === 'VIEW') {
    try {
      const { data: proj } = await admin
        .from('editor_projects')
        .select('id, view_count')
        .eq('slug', entry.slug)
        .maybeSingle();

      if (proj && proj.id) {
        const nextCount = Number(proj.view_count ?? 0) + 1;
        await admin
          .from('editor_projects')
          .update({ view_count: nextCount })
          .eq('id', proj.id);
      }
    } catch {
      // Non-fatal if editor_projects lacks slug/view_count columns
    }
  }

  try {
    await admin.from('audit_logs').insert({
      action: entry.event === 'QR_SCAN' ? 'xr.showcase.qr_scan' : 'xr.showcase.view',
      entity_type: 'xr_showcase',
      entity_id: entry.slug,
      metadata: {
        serviceType: entry.serviceType,
        sessionId: entry.sessionId,
        format: entry.format,
        route: entry.route,
      },
    });
  } catch {
    // Non-blocking audit log write
  }
}

async function syncHeartbeatToSupabase(input: {
  sessionId: string;
  slug: string;
  serviceType: TelemetryServiceType;
  durationSeconds: number;
  route?: string;
  timestamp: string;
}): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;
  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    await admin.from('analytics_events').insert({
      event_type: 'SESSION_HEARTBEAT',
      slug: input.slug,
      service_type: input.serviceType,
      session_id: input.sessionId,
      route: input.route || null,
      duration_seconds: input.durationSeconds,
      created_at: input.timestamp,
    });
  } catch {
    // Non-fatal when analytics_events table is absent
  }
}

export async function recordShowcaseEvent(input: {
  event: 'VIEW' | 'QR_SCAN';
  slug: string;
  serviceType: TelemetryServiceType;
  sessionId: string;
  referrer?: string;
  route?: string;
  format?: TelemetryQrFormat;
}): Promise<{ entry: TelemetryEventEntry; viewsForSlug: number }> {
  const now = new Date().toISOString();
  const entry: TelemetryEventEntry = {
    id: `tel_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    event: input.event,
    slug: input.slug,
    serviceType: input.serviceType,
    sessionId: input.sessionId,
    referrer: input.referrer,
    route: input.route,
    format: input.format,
    timestamp: now,
  };

  let viewsForSlug = 0;

  await mutateLedger((ledger) => {
    ledger.recentEvents.unshift(entry);

    if (input.event === 'VIEW') {
      const prev = ledger.viewsBySlug[input.slug] ?? {
        views: 0,
        serviceType: input.serviceType,
        lastSeenAt: now,
      };
      viewsForSlug = prev.views + 1;
      ledger.viewsBySlug[input.slug] = {
        views: viewsForSlug,
        serviceType: input.serviceType,
        lastSeenAt: now,
      };
    } else if (input.event === 'QR_SCAN') {
      const prevQr = ledger.qrBySlug[input.slug] ?? { webar: 0, vr: 0 };
      if (input.format === 'VR') {
        prevQr.vr += 1;
      } else {
        prevQr.webar += 1;
      }
      ledger.qrBySlug[input.slug] = prevQr;
      viewsForSlug = ledger.viewsBySlug[input.slug]?.views ?? 0;
    }

    const existingSession = ledger.sessions[input.sessionId];
    if (existingSession) {
      existingSession.lastSeenAt = now;
      existingSession.slug = input.slug;
      existingSession.serviceType = input.serviceType;
      if (input.route) existingSession.route = input.route;
      if (input.event === 'QR_SCAN') existingSession.qrScans += 1;
    } else {
      ledger.sessions[input.sessionId] = {
        sessionId: input.sessionId,
        slug: input.slug,
        serviceType: input.serviceType,
        route: input.route,
        startedAt: now,
        lastSeenAt: now,
        durationSeconds: 0,
        qrScans: input.event === 'QR_SCAN' ? 1 : 0,
      };
    }
  });

  await syncViewToSupabase(entry);
  return { entry, viewsForSlug };
}

export async function recordSessionHeartbeat(input: {
  sessionId: string;
  slug: string;
  serviceType: TelemetryServiceType;
  durationSeconds: number;
  deltaSeconds?: number;
  route?: string;
}): Promise<{ session: TelemetrySessionEntry }> {
  const now = new Date().toISOString();
  const clampedDuration = Math.max(0, Math.min(86_400, Math.round(input.durationSeconds)));
  let updatedSession: TelemetrySessionEntry = {
    sessionId: input.sessionId,
    slug: input.slug,
    serviceType: input.serviceType,
    route: input.route,
    startedAt: now,
    lastSeenAt: now,
    durationSeconds: clampedDuration,
    qrScans: 0,
  };

  await mutateLedger((ledger) => {
    const existing = ledger.sessions[input.sessionId];
    if (existing) {
      existing.lastSeenAt = now;
      existing.slug = input.slug;
      existing.serviceType = input.serviceType;
      if (input.route) existing.route = input.route;
      existing.durationSeconds = Math.max(existing.durationSeconds, clampedDuration);
      updatedSession = { ...existing };
    } else {
      ledger.sessions[input.sessionId] = updatedSession;
    }

    ledger.recentEvents.unshift({
      id: `hb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      event: 'SESSION_HEARTBEAT',
      slug: input.slug,
      serviceType: input.serviceType,
      sessionId: input.sessionId,
      route: input.route,
      durationSeconds: updatedSession.durationSeconds,
      timestamp: now,
    });
  });

  await syncHeartbeatToSupabase({
    sessionId: input.sessionId,
    slug: input.slug,
    serviceType: input.serviceType,
    durationSeconds: updatedSession.durationSeconds,
    route: input.route,
    timestamp: now,
  });

  return { session: updatedSession };
}

export async function getSuperAdminTelemetrySummary(): Promise<TelemetrySummaryResponse> {
  const ledger = await readLedger();

  let analyticsEventsRows = 0;
  let editorProjectViewsTotal = 0;

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    try {
      const { count } = await admin
        .from('analytics_events')
        .select('id', { count: 'exact', head: true });
      analyticsEventsRows = count ?? 0;
    } catch {
      analyticsEventsRows = 0;
    }
    try {
      const { data: epRows } = await admin
        .from('editor_projects')
        .select('view_count')
        .limit(200);
      if (Array.isArray(epRows)) {
        editorProjectViewsTotal = epRows.reduce(
          (sum, row: { view_count?: number }) => sum + Number(row.view_count ?? 0),
          0
        );
      }
    } catch {
      editorProjectViewsTotal = 0;
    }
  }

  const sessions = Object.values(ledger.sessions);
  const nowMs = Date.now();
  const activeSessionsCount = sessions.filter((s) => {
    const t = Date.parse(s.lastSeenAt);
    return Number.isFinite(t) && nowMs - t <= 90_000;
  }).length;

  const durationSamples = sessions.filter((s) => s.durationSeconds > 0);
  const avgSessionSeconds =
    durationSamples.length > 0
      ? Math.round(
          durationSamples.reduce((sum, s) => sum + s.durationSeconds, 0) / durationSamples.length
        )
      : 0;
  const avgSessionMinutes = (avgSessionSeconds / 60).toFixed(1);

  const slugs = new Set<string>([
    ...Object.keys(ledger.viewsBySlug),
    ...Object.keys(ledger.qrBySlug),
  ]);

  let totalViews = 0;
  let qrScansWebAr = 0;
  let qrScansVr = 0;

  const byShowcase: TelemetryShowcaseSummary[] = [];
  for (const slug of slugs) {
    const vInfo = ledger.viewsBySlug[slug];
    const qInfo = ledger.qrBySlug[slug];
    const views = vInfo?.views ?? 0;
    const webar = qInfo?.webar ?? 0;
    const vr = qInfo?.vr ?? 0;
    totalViews += views;
    qrScansWebAr += webar;
    qrScansVr += vr;

    const slugSessions = sessions.filter((s) => s.slug === slug);
    const slugWithDur = slugSessions.filter((s) => s.durationSeconds > 0);
    const avgDur =
      slugWithDur.length > 0
        ? Math.round(
            slugWithDur.reduce((acc, s) => acc + s.durationSeconds, 0) / slugWithDur.length
          )
        : 0;

    byShowcase.push({
      slug,
      serviceType: vInfo?.serviceType ?? slugSessions[0]?.serviceType ?? 'WEBXR',
      views,
      uniqueSessions: slugSessions.length,
      qrScansWebAr: webar,
      qrScansVr: vr,
      totalQrScans: webar + vr,
      avgDurationSeconds: avgDur,
      lastSeenAt: vInfo?.lastSeenAt ?? slugSessions[0]?.lastSeenAt ?? new Date(0).toISOString(),
    });
  }

  byShowcase.sort((a, b) => b.views - a.views || b.totalQrScans - a.totalQrScans);

  const services: TelemetryServiceType[] = ['WEBXR', 'AR', 'VR', 'TOUR', 'SPLAT'];
  const byService = services.map((serviceType) => {
    const svcShowcases = byShowcase.filter((s) => s.serviceType === serviceType);
    const svcSessions = sessions.filter(
      (s) => s.serviceType === serviceType && s.durationSeconds > 0
    );
    const views = svcShowcases.reduce((acc, s) => acc + s.views, 0);
    const qrScans = svcShowcases.reduce((acc, s) => acc + s.totalQrScans, 0);
    const avgDurationSeconds =
      svcSessions.length > 0
        ? Math.round(
            svcSessions.reduce((acc, s) => acc + s.durationSeconds, 0) / svcSessions.length
          )
        : 0;
    return { serviceType, views, qrScans, avgDurationSeconds };
  });

  return {
    totalViews: Math.max(totalViews, editorProjectViewsTotal),
    uniqueSessions: sessions.length,
    avgSessionSeconds,
    avgSessionMinutes,
    qrScansTotal: qrScansWebAr + qrScansVr,
    qrScansWebAr,
    qrScansVr,
    activeSessionsCount,
    byShowcase: byShowcase.slice(0, 20),
    byService,
    recentEvents: ledger.recentEvents.slice(0, 25),
    supabaseSync: {
      configured: isSupabaseAdminConfigured(),
      analyticsEventsRows,
      editorProjectViewsTotal,
    },
    cdnPolicy: {
      bucket: SUPABASE_ASSETS_BUCKET,
      cacheControl: IMMUTABLE_CACHE_CONTROL_HTTP,
      corsAllowedOrigins: [...R2_BUCKET_CORS_POLICY[0].AllowedOrigins],
      corsExposeHeaders: [...R2_BUCKET_CORS_POLICY[0].ExposeHeaders],
    },
  };
}
