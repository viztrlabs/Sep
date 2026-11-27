export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { canAccessRoleArea } from '@/lib/rbac';

/**
 * GET /api/workspace?scope=admin|user|client
 * Returns strictly role-scoped and tenant-isolated operational data
 * for the Unified RBAC Dashboard Ecosystem.
 */
export async function GET(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'workspace:summary', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const { searchParams } = new URL(req.url);
  const rawScope = searchParams.get('scope') || 'client';
  const scope = (['super_admin', 'admin', 'user', 'client'].includes(rawScope)
    ? rawScope
    : 'client') as 'super_admin' | 'admin' | 'user' | 'client';

  // Enforce RBAC boundary: e.g., clients cannot query admin or super_admin scope
  if (!canAccessRoleArea(guard.role, scope)) {
    return NextResponse.json(
      { success: false, error: 'Forbidden: insufficient role permissions for this workspace scope' },
      { status: 403 }
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      success: true,
      configured: false,
      scope,
      user: {
        id: guard.user.id,
        email: guard.user.email,
        name: guard.user.name,
        role: guard.user.role,
      },
      summary: {
        projectsCount: 0,
        experiencesCount: 0,
        enquiriesCount: 0,
        bookingsCount: 0,
        assetsCount: 0,
      },
      projects: [],
      enquiries: [],
      bookings: [],
      assets: [],
      experiences: [],
      notifications: [],
    });
  }

  const admin = getSupabaseAdmin();
  const isAdmin = guard.role === 'super_admin' || guard.role === 'admin';

  try {
    let projectIds: string[] | null = null;
    if (!isAdmin) {
      const { data: memberships } = await admin
        .from('project_memberships')
        .select('project_id')
        .eq('user_id', guard.user.id);
      projectIds = (memberships || []).map((m: any) => m.project_id);
    }

    let projectsQuery = admin
      .from('projects')
      .select('id, code, name, slug, service_slug, status, progress, due_date, budget_amount, updated_at, client_id')
      .order('updated_at', { ascending: false })
      .limit(50);

    if (!isAdmin) {
      if (projectIds && projectIds.length > 0) {
        projectsQuery = projectsQuery.or(
          `client_id.eq.${guard.user.id},lead_owner_id.eq.${guard.user.id},id.in.(${projectIds.join(',')})`
        );
      } else {
        projectsQuery = projectsQuery.or(
          `client_id.eq.${guard.user.id},lead_owner_id.eq.${guard.user.id}`
        );
      }
    }

    const { data: projects } = await projectsQuery;
    const scopedProjectIds = (projects || []).map((p: any) => p.id);

    const [experiencesRes, assetsRes, notificationsRes, enquiriesRes, bookingsRes] = await Promise.all([
      scopedProjectIds.length > 0 || isAdmin
        ? (isAdmin
            ? admin.from('experiences').select('*').order('updated_at', { ascending: false }).limit(50)
            : admin.from('experiences').select('*').in('project_id', scopedProjectIds).order('updated_at', { ascending: false }).limit(50))
        : Promise.resolve({ data: [] }),
      scopedProjectIds.length > 0 || isAdmin
        ? (isAdmin
            ? admin.from('assets').select('id, project_id, file_name, mime_type, size_bytes, asset_type, visibility, created_at').order('created_at', { ascending: false }).limit(50)
            : admin.from('assets').select('id, project_id, file_name, mime_type, size_bytes, asset_type, visibility, created_at').in('project_id', scopedProjectIds).order('created_at', { ascending: false }).limit(50))
        : Promise.resolve({ data: [] }),
      admin
        .from('notifications')
        .select('*')
        .eq('user_id', guard.user.id)
        .order('created_at', { ascending: false })
        .limit(25),
      isAdmin
        ? admin.from('enquiries').select('*').order('created_at', { ascending: false }).limit(50)
        : Promise.resolve({ data: [] }),
      isAdmin
        ? admin.from('bookings').select('*').order('scheduled_at', { ascending: false }).limit(50)
        : admin.from('bookings').select('*').eq('client_email', guard.user.email).order('scheduled_at', { ascending: false }).limit(25),
    ]);

    return NextResponse.json({
      success: true,
      configured: true,
      scope,
      user: {
        id: guard.user.id,
        email: guard.user.email,
        name: guard.user.name,
        role: guard.user.role,
      },
      summary: {
        projectsCount: (projects || []).length,
        experiencesCount: (experiencesRes.data || []).length,
        enquiriesCount: (enquiriesRes.data || []).length,
        bookingsCount: (bookingsRes.data || []).length,
        assetsCount: (assetsRes.data || []).length,
      },
      projects: projects || [],
      experiences: experiencesRes.data || [],
      assets: assetsRes.data || [],
      notifications: notificationsRes.data || [],
      enquiries: enquiriesRes.data || [],
      bookings: bookingsRes.data || [],
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to load workspace summary' }, { status: 500 });
  }
}
