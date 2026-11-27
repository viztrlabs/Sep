export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  handleApiError,
  successResponse,
  applyRateLimit,
  generateRequestId,
  addRequestIdHeaders,
} from '@/lib/api/validation';
import { requireAdmin } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getSupabaseRepository } from '@/lib/repositories';
import { CreateProjectSchema, ProjectTypeSchema, type ManagedProject } from '@/lib/api/contracts/schemas';

function mapSupabaseProject(row: any): ManagedProject {
  return {
    id: row.id,
    name: row.name,
    clientName: row.client_name || row.metadata?.clientName || '',
    projectType: ProjectTypeSchema.safeParse(row.project_type || row.service_slug).success
      ? (row.project_type || row.service_slug)
      : 'Other',
    status: row.status || 'Work in Progress',
    startDate: row.start_date || row.created_at || '',
    endDate: row.end_date || row.due_date || '',
    estimatedHours: Number(row.estimated_hours ?? row.metadata?.estimatedHours ?? 0),
    assignedTeam: Array.isArray(row.assigned_team) ? row.assigned_team : [],
    hoursMonitoring: {
      estimatedHours: Number(row.estimated_hours ?? row.metadata?.estimatedHours ?? 0),
      hoursSpent: Number(row.hours_spent ?? row.metadata?.hoursSpent ?? 0),
      hoursRemaining: Math.max(
        0,
        Number(row.estimated_hours ?? row.metadata?.estimatedHours ?? 0) -
          Number(row.hours_spent ?? row.metadata?.hoursSpent ?? 0)
      ),
      timesheetEntries: Array.isArray(row.metadata?.timesheetEntries) ? row.metadata.timesheetEntries : [],
    },
    bookingAmount: Number(row.booking_amount ?? row.budget_amount ?? 0),
    paymentStatus: row.payment_status || 'Pending',
    notes: row.notes || row.description || '',
  };
}

// GET /api/admin/projects - List projects with filtering and pagination
export async function GET(request: NextRequest) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 100, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { searchParams } = request.nextUrl;
    const search = searchParams.get('search')?.trim() || undefined;
    const status = searchParams.get('status') || undefined;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20', 10)));

    if (isSupabaseAdminConfigured()) {
      let qb = getSupabaseAdmin().from('projects').select('*', { count: 'exact' });
      if (search) {
        qb = qb.ilike('name', `%${search}%`);
      }
      if (status) qb = qb.eq('status', status);

      const start = (page - 1) * pageSize;
      qb = qb.range(start, start + pageSize - 1).order('created_at', { ascending: false });

      const { data, error, count } = await qb;
      if (!error && data) {
        const projects = data.map(mapSupabaseProject);
        return addRequestIdHeaders(
          successResponse(
            {
              data: projects,
              total: count ?? projects.length,
              page,
              pageSize,
              totalPages: Math.max(1, Math.ceil((count ?? projects.length) / pageSize)),
            },
            { requestId }
          ) as NextResponse,
          requestId
        );
      }
    }

    const repo = getSupabaseRepository();
    const list = await repo.projects.list({ page, limit: pageSize });
    return addRequestIdHeaders(
      successResponse(
        {
          data: list.items || [],
          total: list.total || 0,
          page,
          pageSize,
          totalPages: Math.max(1, Math.ceil((list.total || 0) / pageSize)),
        },
        { requestId }
      ) as NextResponse,
      requestId
    );
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// POST /api/admin/projects - Create project
export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 20, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const body = await request.json().catch(() => ({}));
    const data = CreateProjectSchema.parse(body);
    const code = `VIZTR-${Date.now().toString().slice(-5)}`;
    const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`;

    const repo = getSupabaseRepository();
    const created = await repo.projects.create({
      code,
      slug,
      name: data.name,
      description: data.notes || '',
      status: 'in_progress',
      budget_amount: data.bookingAmount || 0,
      metadata: {
        clientName: data.clientName || '',
        projectType: data.projectType || 'Architectural',
        estimatedHours: data.estimatedHours || 0,
        hoursSpent: 0,
        assignedTeam: data.assignedTeam || [],
        paymentStatus: data.paymentStatus || 'Pending',
      },
    });

    return addRequestIdHeaders(
      NextResponse.json(
        {
          success: true,
          data: mapSupabaseProject(created),
          meta: { timestamp: new Date().toISOString(), requestId },
        },
        { status: 201 }
      ),
      requestId
    );
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}