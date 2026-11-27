import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

/**
 * Returns the server-side Supabase service-role client when configured,
 * or null when Supabase environment variables have not been set yet.
 */
export function getServiceClient(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) return null;
  return getSupabaseAdmin() as SupabaseClient;
}

/**
 * Returns a user-scoped Supabase client using the caller's Bearer JWT
 * (preserving PostgreSQL RLS enforcement), or falls back to the service
 * client when authenticated via server-side NextAuth session.
 */
export function getRouteClient(supabaseAccessToken?: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

  if (supabaseAccessToken && /^https?:\/\/.+/.test(url) && anonKey.length > 0) {
    return createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        headers: {
          Authorization: `Bearer ${supabaseAccessToken}`,
        },
      },
    });
  }

  return getServiceClient();
}

export function isServiceClientReady(): boolean {
  return isSupabaseAdminConfigured();
}
