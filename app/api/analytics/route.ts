export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

interface IngestBody {
  events?: Array<Record<string, unknown>>;
  perf?: Array<Record<string, unknown>>;
  recommendations?: Array<Record<string, unknown>>;
  sessionId?: string;
}

const MAX_BUFFER_ITEMS = 250;
const recentEventsBuffer: Array<Record<string, unknown>> = [];

function pushToBuffer(entry: Record<string, unknown>) {
  recentEventsBuffer.push(entry);
  if (recentEventsBuffer.length > MAX_BUFFER_ITEMS) {
    recentEventsBuffer.splice(0, recentEventsBuffer.length - MAX_BUFFER_ITEMS);
  }
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'analytics:ingest', 60, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error) return guard.error;

  try {
    const body = (await req.json()) as IngestBody;
    const ts = new Date().toISOString();
    const sessionId = sanitizeString(body?.sessionId, 128) || 'unknown';

    const entries: Array<Record<string, unknown>> = [];
    for (const e of (body.events ?? []).slice(0, 50)) entries.push({ kind: 'event', sessionId, ts, ...e });
    for (const p of (body.perf ?? []).slice(0, 50)) entries.push({ kind: 'perf', sessionId, ts, ...p });
    for (const r of (body.recommendations ?? []).slice(0, 20)) entries.push({ kind: 'rec', sessionId, ts, ...r });

    entries.forEach(pushToBuffer);

    if (entries.length > 0 && isSupabaseAdminConfigured()) {
      await getSupabaseAdmin()
        .from('audit_logs')
        .insert({
          actor_id: guard.userId || null,
          action: 'analytics.batch_ingest',
          entity_type: 'xr_session',
          entity_id: sessionId,
          metadata: { count: entries.length, sample: entries.slice(0, 10) },
        });
    }

    return NextResponse.json({ success: true, ingested: entries.length });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid analytics payload' }, { status: 400 });
  }
}

export async function GET(req: NextRequest) {
  const guard = await requireAuth(req, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('audit_logs')
      .select('id, actor_id, entity_id, metadata, created_at')
      .eq('action', 'analytics.batch_ingest')
      .order('created_at', { ascending: false })
      .limit(25);

    if (!error && Array.isArray(data)) {
      return NextResponse.json({ success: true, source: 'supabase', count: data.length, recent: data });
    }
  }

  const recent = recentEventsBuffer.slice(-25).reverse();
  return NextResponse.json({ success: true, source: 'memory', count: recent.length, recent });
}
