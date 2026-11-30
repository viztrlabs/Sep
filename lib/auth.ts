import { createClient as createServerSupabaseClient } from '@/lib/supabase/server';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { normalizeUserRole, type CanonicalRole } from '@/lib/rbac';

export type ViztrRole = CanonicalRole;

export interface SupabaseServerSession {
  user: {
    id: string;
    email: string;
    name?: string;
    role: ViztrRole;
  };
  supabaseAccessToken: string | null;
}

export async function getServerSession(): Promise<SupabaseServerSession | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData?.user) return null;

  const user = userData.user;
  let role = normalizeUserRole(
    typeof user.app_metadata?.role === 'string' ? user.app_metadata.role : 'client'
  );
  if (role === 'public') role = 'client';

  let name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0];

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data: profile } = await admin
      .from('profiles')
      .select('role, full_name, status')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.status && profile.status !== 'active') return null;
    if (profile?.role) role = normalizeUserRole(profile.role);
    if (profile?.full_name) name = profile.full_name;
  }

  const { data: sessionData } = await supabase.auth.getSession();

  return {
    user: {
      id: user.id,
      email: user.email || '',
      name,
      role,
    },
    supabaseAccessToken: sessionData?.session?.access_token || null,
  };
}
