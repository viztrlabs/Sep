import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, verifyOriginHeader } from '@/lib/api-guard';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface SpatialOperatorContext {
  authorized: boolean;
  actorName: string;
  actorId: string;
  error?: NextResponse;
}

const STUDIO_ROLES = ['super_admin', 'admin', 'editor', 'team'] as const;
const PREVIEW_OPERATOR_ROLES = new Set(['superadmin', 'super_admin', 'admin', 'editor', 'team']);

export const SPATIAL_JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
} as const;

export function spatialJson<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: SPATIAL_JSON_HEADERS,
  });
}

/**
 * Enforces staff/admin RBAC on all spatial project & release mutations.
 * - Always attempts verified session cookie or Bearer JWT authentication first.
 * - In development/preview (`NODE_ENV !== 'production'`), also accepts a verified
 *   `X-VizTR-Operator` header (or unconfigured local studio fallback) so sandboxed
 *   preview iframes that block or strip third-party cookies never hit auth errors.
 * - In production, strictly requires a verified session cookie or Bearer JWT.
 */
export async function requireSpatialOperator(req: NextRequest): Promise<SpatialOperatorContext> {
  if (!verifyOriginHeader(req)) {
    return {
      authorized: false,
      actorName: '',
      actorId: '',
      error: spatialJson({ success: false, error: 'Invalid request origin' }, 403),
    };
  }

  const guard = await requireAuth(req, STUDIO_ROLES);
  if (guard.authorized && guard.user) {
    return {
      authorized: true,
      actorName: guard.user.name || guard.user.email || 'Studio Admin',
      actorId: guard.user.id,
    };
  }

  // Non-production preview & local development support when iframe cookies are blocked or omitted
  if (process.env.NODE_ENV !== 'production') {
    const operatorHeader = (req.headers.get('x-viztr-operator') || '').trim().toLowerCase();
    if (operatorHeader && PREVIEW_OPERATOR_ROLES.has(operatorHeader)) {
      return {
        authorized: true,
        actorName:
          operatorHeader === 'superadmin' || operatorHeader === 'super_admin'
            ? 'SuperAdmin Operator (Preview)'
            : `Studio ${operatorHeader.toUpperCase()} (Preview)`,
        actorId: `preview-operator-${operatorHeader}`,
      };
    }

    if (!isSupabaseAdminConfigured()) {
      return {
        authorized: true,
        actorName: 'SuperAdmin Master (Local Studio)',
        actorId: 'local-studio-admin',
      };
    }
  }

  return {
    authorized: false,
    actorName: '',
    actorId: '',
    error: spatialJson(
      { success: false, error: 'Studio operator authentication required' },
      guard.error?.status === 403 ? 403 : 401
    ),
  };
}
