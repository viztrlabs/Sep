export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth } from '@/lib/api-guard';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

/**
 * GET /api/backend/status
 * Authenticated backend readiness probe. Reports boolean integration flags
 * without leaking URLs, keys, project IDs, or raw database error strings.
 */
export async function GET(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'backend:status', 60, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const supabasePublicConfigured = isSupabaseConfigured();
  const supabaseAdminConfigured = isSupabaseAdminConfigured();
  const supabaseAuthConfigured =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
    );

  let databaseReachable = false;
  if (supabaseAdminConfigured) {
    try {
      const admin = getSupabaseAdmin();
      const { error } = await admin.from('service_catalog').select('id').limit(1);
      databaseReachable = !error;
    } catch {
      databaseReachable = false;
    }
  }

  return NextResponse.json({
    success: true,
    mode: supabaseAdminConfigured && databaseReachable ? 'supabase' : 'local_preview',
    checks: {
      supabasePublicConfigured,
      supabaseAdminConfigured,
      supabaseAuthConfigured,
      databaseReachable,
    },
  });
}
