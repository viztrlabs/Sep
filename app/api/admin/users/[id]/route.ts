export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  handleApiError,
  successResponse,
  noContentResponse,
  applyRateLimit,
  generateRequestId,
  addRequestIdHeaders,
  type RateLimitConfig,
} from '@/lib/api/validation';
import { requireAdmin } from '@/lib/api-guard';
import { getSupabaseRepository } from '@/lib/repositories';
import { UpdateAdminUserSchema } from '@/lib/api/contracts/schemas';

type RouteContext = { params: Promise<{ id: string }> };

const RATE_LIMIT_CONFIG: RateLimitConfig = { limit: 100, window: '60 s' };

// GET /api/admin/users/[id]
export async function GET(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, RATE_LIMIT_CONFIG);
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { id } = await context.params;
    const targetUser = await getSupabaseRepository().profiles.findById(id);
    if (!targetUser) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `User ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    return addRequestIdHeaders(successResponse(targetUser, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// PATCH /api/admin/users/[id]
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
    const rawBody = await request.json().catch(() => ({}));
    const data = UpdateAdminUserSchema.parse(rawBody);

    const repo = getSupabaseRepository();
    const existing = await repo.profiles.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `User ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    if (data.role && guard.user.role !== 'super_admin') {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Only super_admin can change roles' } },
          { status: 403 }
        ),
        requestId
      );
    }

    const updated = await repo.profiles.update(id, {
      ...(data.name !== undefined ? { full_name: data.name } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.company !== undefined ? { company: data.company } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// DELETE /api/admin/users/[id] (super_admin only)
export async function DELETE(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 20, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  if (guard.user.role !== 'super_admin') {
    return addRequestIdHeaders(
      NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only super_admin can delete users' } },
        { status: 403 }
      ),
      requestId
    );
  }

  try {
    const { id } = await context.params;
    const repo = getSupabaseRepository();
    const existing = await repo.profiles.findById(id);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `User ${id} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    if (existing.email === guard.user.email || existing.id === guard.user.id) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Cannot delete your own account' } },
          { status: 403 }
        ),
        requestId
      );
    }

    await repo.profiles.delete(id);
    return addRequestIdHeaders(noContentResponse(), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}