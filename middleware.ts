import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getDefaultDashboard, hasRouteAccess, normalizeUserRole } from '@/lib/rbac';

function getSafeRelativePath(pathname: string, search: string): string {
  const combined = `${pathname}${search}`;
  if (!combined.startsWith('/') || combined.startsWith('//')) {
    return '/';
  }
  return combined;
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.search = '';
  const callbackUrl = getSafeRelativePath(
    request.nextUrl.pathname,
    request.nextUrl.search
  );
  loginUrl.searchParams.set('callbackUrl', callbackUrl);
  return NextResponse.redirect(loginUrl);
}

function isAdminWorkspacePath(pathname: string): boolean {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/app/admin' ||
    pathname.startsWith('/app/admin/') ||
    pathname === '/app/super-admin' ||
    pathname.startsWith('/app/super-admin/')
  );
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const hasSupabaseConfig = Boolean(
    supabaseUrl && supabaseKey && /^https?:\/\/.+/.test(supabaseUrl)
  );

  if (!hasSupabaseConfig) {
    // Preview fallback for admin/workspace routes when Supabase credentials are absent in sandbox;
    // strict fail-closed remains active for discovery and virtual-tour studio consoles.
    if (isAdminWorkspacePath(pathname)) {
      const previewRes = NextResponse.next({
        request: {
          headers: request.headers,
        },
      });
      previewRes.headers.set('x-viztr-auth-mode', 'preview-fallback');
      if (process.env.NODE_ENV !== 'production' && !request.cookies.get('viztr-preview-role')) {
        const isHttps =
          request.nextUrl.protocol === 'https:' ||
          request.headers.get('x-forwarded-proto') === 'https';
        previewRes.cookies.set('viztr-preview-role', 'super_admin', {
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
          sameSite: isHttps ? 'none' : 'lax',
          secure: isHttps,
          ...(isHttps ? { partitioned: true } : {}),
        });
      }
      return previewRes;
    }
    return redirectToLogin(request);
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  try {
    const supabase = createServerClient(supabaseUrl!, supabaseKey!, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    });

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return redirectToLogin(request);
    }

    if (isAdminWorkspacePath(pathname)) {
      let resolvedRole =
        (user.app_metadata?.role as string | undefined) ||
        (user.user_metadata?.role as string | undefined);

      if (!resolvedRole) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        resolvedRole = typeof profile?.role === 'string' ? profile.role : undefined;
      }

      const normalized = normalizeUserRole(resolvedRole);
      if (!hasRouteAccess(normalized, pathname)) {
        const fallbackUrl = request.nextUrl.clone();
        fallbackUrl.pathname = getDefaultDashboard(normalized);
        fallbackUrl.search = '';
        return NextResponse.redirect(fallbackUrl);
      }
    }

    return response;
  } catch {
    return redirectToLogin(request);
  }
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/app/admin',
    '/app/admin/:path*',
    '/app/super-admin',
    '/app/super-admin/:path*',
    '/discovery',
    '/discovery/:path*',
    '/xr-world/virtual-tour/dashboard',
    '/xr-world/virtual-tour/dashboard/:path*',
  ],
};
