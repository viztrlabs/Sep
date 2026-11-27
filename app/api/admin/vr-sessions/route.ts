import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { requireSuperAdmin, sanitizeString, validateEnum } from '@/lib/api-guard';

const ALLOWED_STATUSES = ['active', 'idle', 'disconnected', 'ended'] as const;
type VRSessionStatus = (typeof ALLOWED_STATUSES)[number];

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.authorized) {
    return auth.response ?? NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      success: true,
      configured: false,
      sessions: [],
    });
  }

  try {
    const statusParam = req.nextUrl.searchParams.get('status');
    const validatedStatus = statusParam ? validateEnum<VRSessionStatus>(statusParam, ALLOWED_STATUSES) : null;

    if (statusParam && !validatedStatus) {
      return NextResponse.json({ success: false, error: 'Invalid status filter' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    let query = admin
      .from('vr_sessions')
      .select('id, user_id, status, started_at, ended_at, duration_seconds, experience_id, device_label, updated_at')
      .order('started_at', { ascending: false })
      .limit(200);

    if (validatedStatus) {
      query = query.eq('status', validatedStatus);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json(
        { success: false, configured: true, error: 'Unable to query VR sessions table' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      configured: true,
      sessions: Array.isArray(data) ? data : [],
    });
  } catch {
    return NextResponse.json(
      { success: false, configured: true, error: 'Failed to load VR sessions' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.authorized) {
    return auth.response ?? NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, configured: false, error: 'Supabase is not configured on the server' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const sessionId = sanitizeString(body?.id, 128);
    const nextStatus = validateEnum<VRSessionStatus>(body?.status ?? 'ended', ALLOWED_STATUSES);

    if (!sessionId || !SESSION_ID_REGEX.test(sessionId)) {
      return NextResponse.json({ success: false, error: 'Invalid session ID' }, { status: 400 });
    }

    if (!nextStatus) {
      return NextResponse.json({ success: false, error: 'Invalid session status' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await admin
      .from('vr_sessions')
      .select('id, started_at, duration_seconds')
      .eq('id', sessionId)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json({ success: false, error: 'VR session not found' }, { status: 404 });
    }

    const now = new Date();
    const startedMs = existing.started_at ? Date.parse(existing.started_at) : NaN;
    const computedDuration = Number.isFinite(startedMs)
      ? Math.max(0, Math.floor((now.getTime() - startedMs) / 1000))
      : existing.duration_seconds ?? 0;

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      updated_at: now.toISOString(),
    };

    if (nextStatus === 'ended' || nextStatus === 'disconnected') {
      updatePayload.ended_at = now.toISOString();
      updatePayload.duration_seconds = computedDuration;
    }

    const { data: updated, error: updateError } = await admin
      .from('vr_sessions')
      .update(updatePayload)
      .eq('id', sessionId)
      .select('id, user_id, status, started_at, ended_at, duration_seconds, experience_id, device_label, updated_at')
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ success: false, error: 'Failed to update VR session' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      session: updated,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}
