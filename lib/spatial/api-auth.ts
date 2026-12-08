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

/**
 * Enforces staff/admin RBAC on all spatial project & release mutations.
 * In production or whenever Supabase Auth is configured, requires a verified
 * session with one of `super_admin | admin | editor | team`.
 * In unconfigured local development sandboxes, permits same-origin studio testing.
 */
export async function requireSpatialOperator(req: NextRequest): Promise<SpatialOperatorContext> {
  if (!verifyOriginHeader(req)) {
    return {
      authorized: false,
      actorName: '',
      actorId: '',
      error: NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 }),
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

  // Allow local sandbox studio workflow ONLY when non-production and Supabase Auth isn't configured
  if (process.env.NODE_ENV !== 'production' && !isSupabaseAdminConfigured()) {
    return {
      authorized: true,
      actorName: 'SuperAdmin Master (Local Studio)',
      actorId: 'local-studio-admin',
    };
  }

  return {
    authorized: false,
    actorName: '',
    actorId: '',
    error:
      guard.error ||
      NextResponse.json({ success: false, error: 'Studio operator authentication required' }, { status: 401 }),
  };
}
