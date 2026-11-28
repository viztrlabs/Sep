import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

/**
 * Returns an explicitly audited server-side Supabase service-role client.
 * MUST ONLY be used for verified system operations, webhooks, or strictly
 * filtered public-published reads documented in the Phase 02 authorization ledger.
 * NEVER use for user-scoped queries where RLS must be enforced.
 */
export function getAdminServiceClient(auditReason: string): SupabaseClient | null {
  if (!auditReason || auditReason.trim().length < 3) {
    throw new Error('[Security] getAdminServiceClient requires a non-empty auditReason.');
  }
  if (!isSupabaseAdminConfigured()) return null;
  return getSupabaseAdmin() as SupabaseClient;
}

/**
 * Explicit system/admin service-role client (never invoked automatically by getRouteClient).
 */
export function getServiceClient(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) return null;
  return getSupabaseAdmin() as SupabaseClient;
}

/**
 * Returns a strictly user-scoped Supabase client authenticated with the caller's
 * Supabase JWT so PostgreSQL Row Level Security (RLS) is always enforced.
 *
 * Phase 02 Security Rule: NEVER silently falls back to the service-role client.
 * Returns `null` when no valid user JWT or Supabase anon config is present.
 */
export function getUserClient(supabaseAccessToken?: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

  if (!supabaseAccessToken || supabaseAccessToken.trim().length < 20) {
    return null;
  }

  if (!/^https?:\/\/.+/.test(url) || anonKey.length === 0) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: {
        Authorization: `Bearer ${supabaseAccessToken}`,
      },
    },
  });
}

/**
 * Route-handler alias for `getUserClient()`. Enforces RLS strictly with zero
 * silent fallback to service-role credentials.
 */
export function getRouteClient(supabaseAccessToken?: string): SupabaseClient | null {
  return getUserClient(supabaseAccessToken);
}

export function isServiceClientReady(): boolean {
  return isSupabaseAdminConfigured();
}
