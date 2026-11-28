export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { requireStaff } from '@/lib/api-guard';
import { isAdminRole } from '@/lib/rbac';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireStaff(_request);
  if (guard.error) return guard.error;
  const db = getSupabaseAdmin();
  if (!db) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
  }

  const { id } = await params;

  const { data: project, error: projError } = await db
    .from('editor_projects')
    .select('id, owner_id')
    .eq('id', id)
    .maybeSingle();

  if (projError || !project) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (project.owner_id !== guard.userId && !isAdminRole(guard.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data, error } = await db
    .from('editor_scenes')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data || []);
}
