export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  handleApiError,
  successResponse,
  noContentResponse,
  applyRateLimit,
  generateRequestId,
  addRequestIdHeaders,
} from '@/lib/api/validation';
import { requireAdmin } from '@/lib/api-guard';
import { getSupabaseRepository } from '@/lib/repositories';
import { UpdateProjectSchema } from '@/lib/api/contracts/schemas';

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/admin/projects/[id]
export async function GET(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 100, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { id } = await context.params;
    const project = await getSupabaseRepository().projects.findById(id);
    if (!project) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Project ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    return addRequestIdHeaders(successResponse(project, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// PATCH /api/admin/projects/[id]
export async function PATCH(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 50, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const data = UpdateProjectSchema.parse(body);

    const repo = getSupabaseRepository();
    const existing = await repo.projects.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Project ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    const updated = await repo.projects.update(id, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.notes !== undefined ? { description: data.notes } : {}),
      ...(data.bookingAmount !== undefined ? { budget_amount: data.bookingAmount } : {}),
      metadata: {
        ...(existing.metadata || {}),
        ...data,
      },
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// DELETE /api/admin/projects/[id] (super_admin only)
export async function DELETE(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 10, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  if (guard.user.role !== 'super_admin') {
    return addRequestIdHeaders(
      NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only super_admin can delete projects' } },
        { status: 403 }
      ),
      requestId
    );
  }

  try {
    const { id } = await context.params;
    const repo = getSupabaseRepository();
    const existing = await repo.projects.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Project ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    await repo.projects.delete(id);
    return addRequestIdHeaders(noContentResponse(), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// POST /api/admin/projects/[id] - Log hours on project
export async function POST(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 50, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const data = z
      .object({
        date: z.string().datetime(),
        hours: z.number().positive(),
        description: z.string().min(1),
        billable: z.boolean(),
      })
      .parse(body);

    const repo = getSupabaseRepository();
    const existing = await repo.projects.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Project ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    const meta = existing.metadata || {};
    const prevSpent = Number(meta.hoursSpent ?? 0);
    const prevEntries = Array.isArray(meta.timesheetEntries) ? meta.timesheetEntries : [];
    const newEntry = { id: `ts-${Date.now()}`, loggedBy: guard.user.id, ...data };

    const updated = await repo.projects.update(id, {
      metadata: {
        ...meta,
        hoursSpent: prevSpent + data.hours,
        timesheetEntries: [newEntry, ...prevEntries],
      },
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}