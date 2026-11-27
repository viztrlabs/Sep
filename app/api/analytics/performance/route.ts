export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const metricItemSchema = z.object({
  name: z.string().min(1).max(80),
  value: z.number().finite(),
  unit: z.string().max(20).optional().default('ms'),
  timestamp: z.number().int().optional(),
  route: z.string().max(200).optional(),
});

const dashboardEventSchema = z.object({
  kind: z.enum(['navigation', 'interaction']),
  role: z.enum(['super_admin', 'admin', 'user', 'client']).default('user'),
  route: z.string().min(1).max(200),
  section: z.string().max(80).optional(),
  label: z.string().min(1).max(100),
  actionType: z.enum(['route_view', 'section_switch', 'click', 'filter', 'tab_switch', 'action']).default('action'),
  durationMs: z.number().min(0).max(3_600_000).optional(),
  transitionMs: z.number().min(0).max(60_000).optional(),
  timestamp: z.number().int().optional(),
});

const perfPayloadSchema = z.object({
  timestamp: z.number().int().optional(),
  sessionId: z.string().max(128).optional(),
  metrics: z.array(metricItemSchema).max(50).optional(),
  events: z.array(dashboardEventSchema).max(50).optional(),
  summary: z.record(z.any()).optional(),
});

interface StoredDashboardEvent {
  id: string;
  sessionId: string;
  kind: 'navigation' | 'interaction';
  role: 'super_admin' | 'admin' | 'user' | 'client';
  route: string;
  section?: string;
  label: string;
  actionType: 'route_view' | 'section_switch' | 'click' | 'filter' | 'tab_switch' | 'action';
  durationMs?: number;
  transitionMs?: number;
  timestamp: number;
}

const MAX_BUFFER_ITEMS = 400;
const recentPerfBuffer: Array<Record<string, unknown>> = [];
const recentDashboardEvents: StoredDashboardEvent[] = [];

function trimBuffer<T>(buf: T[], max: number) {
  if (buf.length > max) {
    buf.splice(0, buf.length - max);
  }
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'analytics:perf', 90, 60_000);
  if (rateLimited) return rateLimited;

  let rawBody: unknown = {};
  try {
    const raw = await req.text();
    if (!raw || raw.length > 65_536) {
      return NextResponse.json({ success: false, error: 'Payload empty or exceeds size limit' }, { status: 400 });
    }
    rawBody = JSON.parse(raw);
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = perfPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || 'Invalid performance telemetry payload' },
      { status: 400 }
    );
  }

  const body = parsed.data;
  const ts = new Date().toISOString();
  const sessionId = sanitizeString(body.sessionId, 128) || 'unknown';
  const entries: Array<Record<string, unknown>> = [];

  for (const m of body.metrics ?? []) {
    entries.push({
      kind: 'metric',
      sessionId,
      ts,
      name: sanitizeString(m.name, 80),
      value: m.value,
      unit: sanitizeString(m.unit, 20),
      route: sanitizeString(m.route, 200),
    });
  }

  const ingestedDashboardEvents: StoredDashboardEvent[] = [];
  for (const ev of body.events ?? []) {
    const stored: StoredDashboardEvent = {
      id: `srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      sessionId,
      kind: ev.kind,
      role: ev.role,
      route: sanitizeString(ev.route, 200),
      section: ev.section ? sanitizeString(ev.section, 80) : undefined,
      label: sanitizeString(ev.label, 100),
      actionType: ev.actionType,
      durationMs: ev.durationMs,
      transitionMs: ev.transitionMs,
      timestamp: ev.timestamp ?? Date.now(),
    };
    ingestedDashboardEvents.push(stored);
    recentDashboardEvents.push(stored);
    entries.push({ ...stored, ts });
  }
  trimBuffer(recentDashboardEvents, MAX_BUFFER_ITEMS);

  if (body.summary && typeof body.summary === 'object') {
    entries.push({ kind: 'summary', sessionId, ts, summary: body.summary });
  }

  for (const entry of entries) {
    recentPerfBuffer.push(entry);
  }
  trimBuffer(recentPerfBuffer, MAX_BUFFER_ITEMS);

  if (entries.length > 0 && isSupabaseAdminConfigured()) {
    try {
      await getSupabaseAdmin()
        .from('audit_logs')
        .insert({
          action: 'analytics.performance',
          entity_type: ingestedDashboardEvents.length > 0 ? 'dashboard_interaction' : 'web_vitals',
          entity_id: sessionId,
          metadata: {
            count: entries.length,
            dashboardEvents: ingestedDashboardEvents.slice(0, 20),
            sample: entries.slice(0, 10),
          },
        });
    } catch {
      // Non-blocking audit log write
    }
  }

  return NextResponse.json({
    success: true,
    ingested: entries.length,
    dashboardEvents: ingestedDashboardEvents.length,
  });
}

export async function GET(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  const dashboardEvents: StoredDashboardEvent[] = [...recentDashboardEvents];

  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('audit_logs')
      .select('id, entity_id, metadata, created_at')
      .eq('action', 'analytics.performance')
      .order('created_at', { ascending: false })
      .limit(30);

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const storedList = (row.metadata as any)?.dashboardEvents;
        if (Array.isArray(storedList)) {
          for (const ev of storedList) {
            if (ev && typeof ev.route === 'string' && typeof ev.label === 'string') {
              dashboardEvents.push(ev as StoredDashboardEvent);
            }
          }
        }
      }

      return NextResponse.json({
        success: true,
        source: 'supabase',
        count: data.length,
        recent: data,
        dashboardEvents: dashboardEvents.slice(-200),
      });
    }
  }

  const recent = recentPerfBuffer.slice(-25).reverse();
  return NextResponse.json({
    success: true,
    source: 'memory',
    count: recent.length,
    recent,
    dashboardEvents: dashboardEvents.slice(-200),
  });
}
