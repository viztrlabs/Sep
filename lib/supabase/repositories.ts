import { createClient as createSupabaseClient } from '@supabase/supabase-js';

export function isSupabaseAdminReady(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  return /^https?:\/\/.+/.test(url) && serviceKey.length > 0;
}

export async function listProjectsSupabase(filters?: {
  clientEmail?: string;
  limit?: number;
}): Promise<any[]> {
  if (!isSupabaseAdminReady()) return [];
  try {
    const admin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      { auth: { persistSession: false } }
    );
    let query = admin.from('Project').select('*');
    if (filters?.clientEmail) {
      query = query.eq('client_email', filters.clientEmail);
    }
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    const { data, error } = await query;
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}
