export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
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
import { UpdateTourSchema } from '@/lib/api/contracts/schemas';

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/admin/tours/[id]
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
    const tour = await getSupabaseRepository().tours.findById(id);
    if (!tour) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Tour ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    return addRequestIdHeaders(successResponse(tour, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// PATCH /api/admin/tours/[id]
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
    const data = UpdateTourSchema.parse(body);

    const repo = getSupabaseRepository();
    const existing = await repo.tours.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Tour ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    const updated = await repo.tours.update(id, {
      ...(data.name !== undefined ? { title: data.name } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      settings: { ...(existing.settings || {}), ...data },
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// DELETE /api/admin/tours/[id] (super_admin only)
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
        { success: false, error: { code: 'FORBIDDEN', message: 'Only super_admin can delete tours' } },
        { status: 403 }
      ),
      requestId
    );
  }

  try {
    const { id } = await context.params;
    const repo = getSupabaseRepository();
    const existing = await repo.tours.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Tour ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    await repo.tours.delete(id);
    return addRequestIdHeaders(noContentResponse(), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}