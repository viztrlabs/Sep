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

function mapProjectStatus(raw: unknown): string {
  const s = String(raw || '').toUpperCase();
  if (s === 'COMPLETE' || s === 'COMPLETED') return 'Complete';
  if (s === 'IN_PRODUCTION' || s === 'WIP' || s === 'WORK IN PROGRESS') return 'Work in Progress';
  if (s === 'CLIENT_REVIEW' || s === 'CLIENT REVIEW') return 'Client Review';
  if (s === 'ON_HOLD' || s === 'HOLD') return 'Hold';
  if (s === 'BRIEF_RECEIVED' || s === 'AWAITED') return 'Awaited';
  return typeof raw === 'string' && raw ? raw : 'Work in Progress';
}

function mapProjectCategoryToType(raw: unknown): string {
  const s = String(raw || '').toLowerCase();
  if (s.includes('webar')) return 'WebAR';
  if (s.includes('virtual reality') || s === 'vr') return 'Virtual Reality';
  if (s.includes('tour') || s.includes('360')) return 'Virtual Tour 360';
  if (s.includes('anim')) return 'Animation';
  if (s.includes('arch') || s.includes('still')) return 'Still Renders';
  return 'WebXR';
}

function mapSupabaseProject(row: any): ManagedProject {
  const estimated = Number(row.estimated_hours ?? row.metadata?.estimatedHours ?? 0);
  const spent = Number(row.hours_spent ?? row.metadata?.hoursSpent ?? 0);
  const rawType = row.project_type || row.service_slug || row.serviceCategory;
  return {
    id: row.id,
    name: row.name,
    clientName: row.client_name || row.clientName || row.metadata?.clientName || '',
    projectType: ProjectTypeSchema.safeParse(rawType).success
      ? rawType
      : mapProjectCategoryToType(rawType),
    status: mapProjectStatus(row.status),
    startDate: row.start_date || row.startDate || row.created_at || row.createdAt || '',
    endDate: row.end_date || row.endDate || row.due_date || '',
    estimatedHours: estimated,
    assignedTeam: Array.isArray(row.assigned_team) ? row.assigned_team : [],
    hoursMonitoring: {
      estimatedHours: estimated,
      hoursSpent: spent,
      hoursRemaining: Math.max(0, estimated - spent),
      timesheetEntries: Array.isArray(row.metadata?.timesheetEntries) ? row.metadata.timesheetEntries : [],
    },
    bookingAmount: Number(row.booking_amount ?? row.budget_amount ?? row.metadata?.bookingAmount ?? 0),
    paymentStatus: row.payment_status || row.metadata?.paymentStatus || 'Pending',
    notes: row.notes || row.description || '',
  };
}

function buildPipelineSummary(projects: ManagedProject[]) {
  return {
    total: projects.length,
    complete: projects.filter((p) => p.status === 'Complete').length,
    wip: projects.filter((p) => p.status === 'Work in Progress').length,
    clientReview: projects.filter((p) => p.status === 'Client Review').length,
    awaited: projects.filter((p) => p.status === 'Awaited').length,
    hold: projects.filter((p) => p.status === 'Hold').length,
    totalHoursLogged: projects.reduce((acc, p) => acc + (p.hoursMonitoring?.hoursSpent ?? 0), 0),
    totalEstimatedHours: projects.reduce((acc, p) => acc + (p.hoursMonitoring?.estimatedHours ?? 0), 0),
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
      if (!error && data && data.length > 0) {
        const projects = data.map(mapSupabaseProject);
        return addRequestIdHeaders(
          successResponse(
            {
              data: projects,
              total: count ?? projects.length,
              page,
              pageSize,
              totalPages: Math.max(1, Math.ceil((count ?? projects.length) / pageSize)),
              summary: buildPipelineSummary(projects),
            },
            200
          ) as NextResponse,
          requestId
        );
      }

      // Fallback to Prisma-managed `Project` table when `projects` is empty
      let prismaQb = getSupabaseAdmin().from('Project').select('*', { count: 'exact' });
      if (search) {
        prismaQb = prismaQb.ilike('name', `%${search}%`);
      }
      const startPrisma = (page - 1) * pageSize;
      const { data: prismaData, error: prismaError, count: prismaCount } = await prismaQb
        .range(startPrisma, startPrisma + pageSize - 1)
        .order('createdAt', { ascending: false });

      if (!prismaError && prismaData) {
        const projects = prismaData.map(mapSupabaseProject);
        return addRequestIdHeaders(
          successResponse(
            {
              data: projects,
              total: prismaCount ?? projects.length,
              page,
              pageSize,
              totalPages: Math.max(1, Math.ceil((prismaCount ?? projects.length) / pageSize)),
              summary: buildPipelineSummary(projects),
            },
            200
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
          200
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