import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getDefaultDashboard, normalizeUserRole } from '@/lib/rbac';

function isSafeRedirectPath(path: string | null): path is string {
  if (!path) return false;
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/auth/');
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const requestedNext = searchParams.get('next');

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.user) {
        let resolvedRole = normalizeUserRole(
          typeof data.user.app_metadata?.role === 'string' ? data.user.app_metadata.role : 'client'
        );

        if (isSupabaseAdminConfigured()) {
          const admin = getSupabaseAdmin();
          const { data: profile } = await admin
            .from('profiles')
            .select('role, status')
            .eq('id', data.user.id)
            .maybeSingle();

          if (profile?.status && profile.status !== 'active') {
            await supabase.auth.signOut();
            return NextResponse.redirect(`${origin}/login?error=unauthorized_access`);
          }

          if (profile?.role) {
            resolvedRole = normalizeUserRole(profile.role);
          } else {
            await admin.from('profiles').upsert(
              {
                id: data.user.id,
                email: data.user.email ?? '',
                full_name:
                  data.user.user_metadata?.full_name ||
                  data.user.user_metadata?.name ||
                  data.user.email?.split('@')[0] ||
                  'VizTR User',
                avatar_url: data.user.user_metadata?.avatar_url || null,
                role: resolvedRole === 'public' ? 'client' : resolvedRole,
                status: 'active',
                last_login_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            );
          }
        }

        const safeTarget = isSafeRedirectPath(requestedNext)
          ? requestedNext
          : getDefaultDashboard(resolvedRole);

        const forwardedHost = request.headers.get('x-forwarded-host');
        const isLocalEnv = process.env.NODE_ENV === 'development';
        if (!isLocalEnv && forwardedHost) {
          return NextResponse.redirect(`https://${forwardedHost}${safeTarget}`);
        }
        return NextResponse.redirect(`${origin}${safeTarget}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
