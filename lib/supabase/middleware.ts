import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export interface SupabaseMiddlewareSession {
  response: NextResponse;
  userId: string | null;
  email: string | null;
  appRole: string | null;
}

/**
 * Refreshes @supabase/ssr auth cookies on incoming requests and extracts verified JWT claims
 * via `getClaims()` without touching NextResponse cookies on redirects unless copied cleanly.
 */
export async function updateSupabaseSession(
  request: NextRequest,
  baseResponse?: NextResponse
): Promise<SupabaseMiddlewareSession> {
  let supabaseResponse = baseResponse ?? NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key || !/^https?:\/\/.+/.test(url)) {
    return { response: supabaseResponse, userId: null, email: null, appRole: null };
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        if (headers) {
          Object.entries(headers).forEach(([k, v]) => {
            supabaseResponse.headers.set(k, v);
          });
        }
      },
    },
  });

  // Verify token signature / refresh expired sessions
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, any> | undefined;

  if (!claims?.sub) {
    return { response: supabaseResponse, userId: null, email: null, appRole: null };
  }

  const appMeta = (claims.app_metadata ?? {}) as Record<string, unknown>;
  const rawRole = typeof appMeta.role === 'string' ? appMeta.role : null;

  return {
    response: supabaseResponse,
    userId: String(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : null,
    appRole: rawRole,
  };
}
