import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { normalizeUserRole, type CanonicalRole } from '@/lib/rbac';
import {
  isFrontendPreviewEnabled,
  isValidPreviewRole,
  mapPreviewRoleToRbac,
  PREVIEW_ROLE_COOKIE,
} from '@/lib/frontend/preview-session';

const JWT_THREE_SEGMENT_RE = /^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/;

function buildCspHeader(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://code.playcanvas.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://code.playcanvas.com";
  const frameAncestors = isProd
    ? "frame-ancestors 'self'"
    : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog https://localhost.corp.google.com:26001";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://picsum.photos",
    "media-src 'self' data: blob: https://*.supabase.co",
    "connect-src 'self' blob: data: ws: wss: https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://code.playcanvas.com",
    "worker-src 'self' blob:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    frameAncestors,
  ].join('; ');
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('Content-Security-Policy', buildCspHeader());
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  return response;
}

function redirectTo(req: NextRequest, targetPath: string, params?: Record<string, string>): NextResponse {
  const url = new URL(req.url);
  url.pathname = targetPath;
  url.search = '';
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }
  return applySecurityHeaders(NextResponse.redirect(url));
}

function roleRedirectTarget(role: CanonicalRole): string {
  if (role === 'super_admin') return '/app/super-admin';
  if (role === 'admin') return '/app/admin';
  if (role === 'client' || role === 'viewer') return '/app/client';
  if (role === 'editor' || role === 'team') return '/app/user';
  return '/login';
}

async function readSessionToken(req: NextRequest): Promise<{ id: string; role: CanonicalRole } | null> {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });
    if (!token) return null;
    if ((token as any).authError === 'RefreshAccessTokenError') return null;
    const id = String(token.sub || (token as any).id || '');
    if (!id) return null;
    return {
      id,
      role: normalizeUserRole((token as any).role),
    };
  } catch {
    return null;
  }
}

/**
 * Non-production Frontend Preview session fallback for UI page routes ONLY.
 * Strictly disabled in production and NEVER used on /api/admin/* endpoints.
 */
async function readPageSession(req: NextRequest): Promise<{ id: string; role: CanonicalRole } | null> {
  const session = await readSessionToken(req);
  if (session) return session;
  if (!isFrontendPreviewEnabled()) return null;

  const previewCookie = req.cookies?.get?.(PREVIEW_ROLE_COOKIE)?.value;
  if (!isValidPreviewRole(previewCookie)) return null;

  return {
    id: `preview-${previewCookie}`,
    role: mapPreviewRoleToRbac(previewCookie),
  };
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // 1. Decommissioned Pixel Streaming & legacy Studio routes redirect permanently (HTTP 308)
  if (pathname === '/xr-world/pixel-streaming' || pathname.startsWith('/xr-world/pixel-streaming/')) {
    const url = new URL(req.url);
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
    const url = new URL(req.url);
    url.pathname = legacyStudioTarget.path;
    url.search = `?tab=${legacyStudioTarget.tab}`;
    return applySecurityHeaders(NextResponse.redirect(url, 308));
  }

  // 2. Fail-closed edge guard for privileged /api/admin/* endpoints
  // Removes the legacy unverified 28-char Bearer passthrough.
  if (pathname.startsWith('/api/admin/')) {
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const rawJwt = authHeader.slice(7).trim();
      if (!JWT_THREE_SEGMENT_RE.test(rawJwt)) {
        return applySecurityHeaders(
          NextResponse.json(
            { success: false, error: 'Invalid Bearer token format' },
            { status: 401 }
          )
        );
      }
      // Valid 3-segment JWT proceeds to route handler for cryptographic Supabase & DB role verification
      return applySecurityHeaders(NextResponse.next());
    }

    const session = await readSessionToken(req);
    if (!session) {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: 'Authentication required' },
          { status: 401 }
        )
      );
    }

    if (session.role !== 'super_admin' && session.role !== 'admin') {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: 'Admin privileges required' },
          { status: 403 }
        )
      );
    }

    return applySecurityHeaders(NextResponse.next());
  }

  // 3. Super Admin routes (/super-admin/* and /app/super-admin/*) — fail closed
  if (pathname.startsWith('/super-admin') || pathname.startsWith('/app/super-admin')) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    if (session.role !== 'super_admin') {
      const target = roleRedirectTarget(session.role);
      return redirectTo(req, target, target === '/login' ? { error: 'admin_only' } : undefined);
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 4. Role-based redirect entrypoint (/app/dashboard)
  if (pathname === '/app/dashboard') {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    return redirectTo(req, roleRedirectTarget(session.role));
  }

  // 4b. Unified User Account & Profile workspace (/app/account/*) — any authenticated role
  if (pathname === '/app/account' || pathname.startsWith('/app/account/')) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 5. Project editor dashboards under /admin/projects/[id]/editor-dashboard/* (staff: editor/team+)
  if (/^\/admin\/projects\/[^/]+\/editor-dashboard(\/|$)/.test(pathname)) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    if (
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'editor' &&
      session.role !== 'team'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 6. Admin routes (/admin, /admin/*, /app/admin, /app/admin/*) — fail closed
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/app/admin' ||
    pathname.startsWith('/app/admin/')
  ) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    if (session.role !== 'super_admin' && session.role !== 'admin') {
      return redirectTo(req, roleRedirectTarget(session.role));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 7. Staff / Editor / Builder / Creator workspaces — fail closed
  if (
    pathname === '/app/user' ||
    pathname.startsWith('/app/user/') ||
    pathname === '/app/builder' ||
    pathname.startsWith('/app/builder/') ||
    pathname === '/editor' ||
    pathname.startsWith('/editor/') ||
    pathname === '/builder' ||
    pathname.startsWith('/builder/') ||
    pathname === '/creator' ||
    pathname.startsWith('/creator/')
  ) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    if (
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'editor' &&
      session.role !== 'team'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 8. Client SaaS dashboard (/app/client/*) — fail closed
  if (pathname === '/app/client' || pathname.startsWith('/app/client/')) {
    const session = await readPageSession(req);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname });
    }
    if (
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'client' &&
      session.role !== 'viewer'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  // 9. Client portal (/client-dashboard/*) — allows authenticated client/admin OR signed portal cookie
  if (pathname === '/client-dashboard' || pathname.startsWith('/client-dashboard/')) {
    const session = await readPageSession(req);
    const hasClientCookie = Boolean(req.cookies?.get?.('viztr-client-token')?.value);

    if (!session && !hasClientCookie) {
      return redirectTo(req, '/client-access', { callbackUrl: pathname });
    }

    if (
      session &&
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'client' &&
      session.role !== 'viewer'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|_aistudio-iframe\\.js|favicon\\.ico|images/|assets/|models/|robots\\.txt|sitemap\\.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
