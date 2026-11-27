import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export { isSupabaseConfigured };

export function createClient() {
  return supabase;
}
