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
import { getSupabaseRepository } from '@/lib/repositories';
import { UpdateFeatureToggleSchema } from '@/lib/api/contracts/schemas';

type RouteContext = { params: Promise<{ key: string }> };

// GET /api/admin/features/[key]
export async function GET(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 100, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { key } = await context.params;
    const toggle = await getSupabaseRepository().featureFlags.findById(key);
    if (!toggle) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Feature toggle ${key} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    return addRequestIdHeaders(successResponse(toggle, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// PATCH /api/admin/features/[key]
export async function PATCH(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 50, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { key } = await context.params;
    const body = await request.json().catch(() => ({}));
    const data = UpdateFeatureToggleSchema.parse(body);

    const repo = getSupabaseRepository();
    const existing = await repo.featureFlags.findById(key);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Feature toggle ${key} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    const updated = await repo.featureFlags.update(key, {
      ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      updated_by: guard.user.id,
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// POST /api/admin/features/[key] - Toggle feature flag
export async function POST(request: NextRequest, context: RouteContext) {
  const requestId = generateRequestId();
  const guard = await requireAdmin(request);
  if (!guard.authorized || !guard.user) {
    return addRequestIdHeaders(guard.error!, requestId);
  }

  const rateLimitResponse = await applyRateLimit(request, { limit: 50, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const { key } = await context.params;
    const repo = getSupabaseRepository();
    const existing = await repo.featureFlags.findById(key);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Feature toggle ${key} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    const updated = await repo.featureFlags.update(key, {
      enabled: !existing.enabled,
      updated_by: guard.user.id,
    });

    return addRequestIdHeaders(successResponse(updated, { requestId }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// DELETE /api/admin/features/[key] (super_admin only)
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
        { success: false, error: { code: 'FORBIDDEN', message: 'Only super_admin can delete feature toggles' } },
        { status: 403 }
      ),
      requestId
    );
  }

  try {
    const { key } = await context.params;
    const repo = getSupabaseRepository();
    const existing = await repo.featureFlags.findById(key);
    if (!existing) {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Feature toggle ${key} not found` } },
          { status: 404 }
        ),
        requestId
      );
    }

    await repo.featureFlags.delete(key);
    return addRequestIdHeaders(new NextResponse(null, { status: 204 }), requestId);
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}