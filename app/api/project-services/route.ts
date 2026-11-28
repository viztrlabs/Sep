export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server';
import { listProjectServices, getProjectService } from '@/lib/services/projectServices';
import { requireAuth } from '@/lib/api-guard';
import { verifyProjectAccess } from '@/lib/auth/project-access';

export async function GET(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const serviceId = searchParams.get('serviceId');

    if (!projectId) {
      return NextResponse.json({ success: false, error: 'projectId required' }, { status: 400 });
    }

    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'read');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const rows = await listProjectServices(projectId);
    let filtered = rows;
    if (serviceId) {
      filtered = rows.filter((r) => r.service_id === serviceId);
    }

    return NextResponse.json({ success: true, count: filtered.length, projectServices: filtered });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;
  try {
    const body = await req.json();
    const projectId = body.projectId;
    const serviceId = body.serviceId;

    if (!projectId || !serviceId) {
      return NextResponse.json({ success: false, error: 'projectId and serviceId required' }, { status: 400 });
    }

    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'read');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const row = await getProjectService(projectId, serviceId);
    if (!row) {
      return NextResponse.json({ success: false, error: 'project service not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, projectService: row });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}
