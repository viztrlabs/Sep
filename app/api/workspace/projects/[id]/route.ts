export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync, requireAuth, sanitizeString } from '@/lib/api-guard';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/workspace/projects/[id]
 * Strictly enforces tenant isolation: Client A attempting to access Client B's
 * project receives HTTP 403 Forbidden.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  const rateLimited = await enforceRateLimitAsync(req, 'workspace:project:get', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const { id } = await context.params;
  const projectId = sanitizeString(id, 128);
  if (!projectId) {
    return NextResponse.json({ success: false, error: 'Project ID required' }, { status: 400 });
  }

  const access = await verifyProjectAccess(guard.user.id, projectId, guard.role, 'read');
  if (!access.allowed) {
    return NextResponse.json(
      { success: false, error: 'Forbidden: you do not have access to this project' },
      { status: 403 }
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      success: true,
      configured: false,
      project: { id: projectId, name: 'Project Workspace', status: 'in_progress' },
      experiences: [],
      assets: [],
      tours: [],
    });
  }

  const admin = getSupabaseAdmin();
  const [projectRes, experiencesRes, assetsRes, toursRes] = await Promise.all([
    admin.from('projects').select('*').eq('id', projectId).maybeSingle(),
    admin.from('experiences').select('*').eq('project_id', projectId).order('updated_at', { ascending: false }),
    admin
      .from('assets')
      .select('id, file_name, mime_type, size_bytes, asset_type, visibility, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false }),
    admin.from('tours').select('id, title, slug, status, updated_at').eq('project_id', projectId),
  ]);

  if (!projectRes.data) {
    return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    configured: true,
    project: projectRes.data,
    experiences: experiencesRes.data || [],
    assets: assetsRes.data || [],
    tours: toursRes.data || [],
  });
}

/**
 * POST /api/workspace/projects/[id]
 * Submit client milestone approval or review feedback on an authorized project.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  const rateLimited = await enforceRateLimitAsync(req, 'workspace:project:action', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const { id } = await context.params;
  const projectId = sanitizeString(id, 128);

  try {
    const body = await req.json();
    const ALLOWED_CLIENT_ACTIONS = ['feedback', 'approval', 'revision_request'];
    const actionType = sanitizeString(body?.action, 60) || 'feedback';
    const requiredAction = ALLOWED_CLIENT_ACTIONS.includes(actionType) ? 'read' : 'write';

    const access = await verifyProjectAccess(guard.user.id, projectId, guard.role, requiredAction);
    if (!access.allowed) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: you do not have permission for this project action' },
        { status: 403 }
      );
    }

    const note = sanitizeString(body?.note || body?.comment, 2000);

    if (!note && actionType === 'feedback') {
      return NextResponse.json({ success: false, error: 'Feedback note is required' }, { status: 400 });
    }

    if (isSupabaseAdminConfigured()) {
      await getSupabaseAdmin()
        .from('audit_logs')
        .insert({
          actor_id: guard.user.id,
          action: `project.${actionType}`,
          entity_type: 'project',
          entity_id: projectId,
          metadata: { note, role: guard.role },
        });
    }

    return NextResponse.json({
      success: true,
      projectId,
      action: actionType,
      recordedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}
