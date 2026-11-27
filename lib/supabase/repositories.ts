import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export function isSupabaseAdminReady(): boolean {
  return isSupabaseAdminConfigured();
}

export async function listProjectsSupabase() {
  return [];
}
