import { createClient } from '@supabase/supabase-js';
import { createMockSupabase } from '@/lib/supabase';

export function isSupabaseAdminConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return /^https?:\/\/.+/.test(url) && key.length > 0;
}

let cachedAdmin: any = null;

export function getSupabaseAdmin(): any {
  if (cachedAdmin) return cachedAdmin;
  try {
    if (isSupabaseAdminConfigured()) {
      cachedAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );
      return cachedAdmin;
    }
  } catch {}
  cachedAdmin = createMockSupabase();
  return cachedAdmin;
}

export const TEMPLATES: any[] = [];

export async function getProject(id: string) {
  return { id, name: 'Demo Project', status: 'active', scenes: [] };
}

export async function getScenes(_projectId?: string) {
  return [];
}
