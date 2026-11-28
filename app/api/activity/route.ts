export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth, requireStaff, sanitizeString } from '@/lib/api-guard';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;

  const db = getSupabaseAdmin();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const limit = Math.min(Number(searchParams.get('limit') || '50'), 200);

  if (projectId) {
    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'read');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
  } else {
    const adminGuard = await requireAdmin(req);
    if (adminGuard.error) return adminGuard.error;
  }

  try {
    let query = db
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, logs: data || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;

  const db = getSupabaseAdmin();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const body = await req.json();

    const action = sanitizeString(body.action, 255);
    const entityType = sanitizeString(body.entity_type, 100);

    if (!action || !entityType) {
      return NextResponse.json(
        { success: false, error: 'action and entity_type are required' },
        { status: 422 }
      );
    }

    const projectId = sanitizeString(body.project_id, 100);
    if (projectId) {
      const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'write');
      if (!access.allowed) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
      }
    }
    const entityId = sanitizeString(body.entity_id, 255);
    const userName = sanitizeString(body.user_name, 255) || guard.email || guard.userId;
    const metadata = body.metadata && typeof body.metadata === 'object' ? body.metadata : {};

    const { data, error } = await db
      .from('activity_logs')
      .insert({
        project_id: projectId || null,
        user_id: guard.userId || null,
        user_name: userName,
        action,
        entity_type: entityType,
        entity_id: entityId || null,
        metadata,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, log: data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 400 });
  }
}
