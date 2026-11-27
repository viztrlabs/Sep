import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  return response;
}

function normalizeMiddlewareRole(role: unknown): 'super_admin' | 'admin' | 'user' | 'client' {
  const raw = String(role || '').toLowerCase();
  if (raw === 'super_admin' || raw === 'superadmin') return 'super_admin';
  if (raw === 'admin' || raw === 'manager') return 'admin';
  if (raw === 'client' || raw === 'viewer') return 'client';
  return 'user';
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Decommissioned Pixel Streaming & legacy Studio routes redirect permanently (HTTP 308)
  if (pathname === '/xr-world/pixel-streaming' || pathname.startsWith('/xr-world/pixel-streaming/')) {
    const url = req.nextUrl.clone();
    url.pathname = '/xr-world';
    url.search = '';
    return applySecurityHeaders(NextResponse.redirect(url, 308));
  }

  const LEGACY_STUDIO_REDIRECTS: Record<string, { path: string; tab: string }> = {
    '/studio/interior': { path: '/studio/still-renders', tab: 'interior' },
    '/studio/exterior': { path: '/studio/still-renders', tab: 'exterior' },
    '/studio/walkthrough': { path: '/studio/walkthrough-animation', tab: 'walkthrough' },
    '/studio/animation': { path: '/studio/walkthrough-animation', tab: 'animation' },
  };
  const legacyStudioTarget = LEGACY_STUDIO_REDIRECTS[pathname];
  if (legacyStudioTarget) {
    const url = req.nextUrl.clone();
    url.pathname = legacyStudioTarget.path;
    url.search = `?tab=${legacyStudioTarget.tab}`;
    return applySecurityHeaders(NextResponse.redirect(url, 308));
  }

  // 2. Guard privileged /api/admin/* endpoints at the edge
  if (pathname.startsWith('/api/admin/')) {
    const authHeader = req.headers.get('authorization');
    const hasBearerToken = Boolean(authHeader?.startsWith('Bearer ') && authHeader.length > 27);

    let hasSessionToken = false;
    if (!hasBearerToken && process.env.NEXTAUTH_SECRET) {
      try {
        const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
        hasSessionToken = Boolean(token?.sub);
      } catch {
        hasSessionToken = false;
      }
    }

    if (!hasBearerToken && !hasSessionToken) {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        )
      );
    }
  }

  // 3. Guard /super-admin/* and /app/super-admin/* browser routes strictly
  if (pathname.startsWith('/super-admin') || pathname.startsWith('/app/super-admin')) {
    let token: any = null;
    if (process.env.NEXTAUTH_SECRET) {
      try {
        token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
      } catch {
        token = null;
      }
    }

    if (!token?.sub) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('callbackUrl', pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    if (normalizeMiddlewareRole(token.role) !== 'super_admin') {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('error', 'admin_only');
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }
  }

  // 4. Role-aware gating for /app/admin/*, /app/user/*, and /app/client/* when session auth is active
  if (
    process.env.NEXTAUTH_SECRET &&
    (pathname.startsWith('/app/admin') ||
      pathname.startsWith('/app/user') ||
      pathname.startsWith('/app/client'))
  ) {
    let token: any = null;
    try {
      token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    } catch {
      token = null;
    }

    if (token?.sub) {
      const role = normalizeMiddlewareRole(token.role);
      if (pathname.startsWith('/app/admin') && role !== 'super_admin' && role !== 'admin') {
        const loginUrl = req.nextUrl.clone();
        loginUrl.pathname = '/login';
        loginUrl.searchParams.set('error', 'admin_only');
        return applySecurityHeaders(NextResponse.redirect(loginUrl));
      }
      if (pathname.startsWith('/app/user') && role === 'client') {
        const loginUrl = req.nextUrl.clone();
        loginUrl.pathname = '/login';
        loginUrl.searchParams.set('error', 'unauthorized_access');
        return applySecurityHeaders(NextResponse.redirect(loginUrl));
      }
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|_aistudio-iframe\\.js|favicon\\.ico|images/|assets/|robots\\.txt|sitemap\\.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
