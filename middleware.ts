import { NextRequest, NextResponse } from 'next/server';
import { normalizeUserRole, type CanonicalRole } from '@/lib/rbac';
import { updateSupabaseSession, type SupabaseMiddlewareSession } from '@/lib/supabase/middleware';
import {
  isFrontendPreviewEnabled,
  isValidPreviewRole,
  mapPreviewRoleToRbac,
  PREVIEW_ROLE_COOKIE,
} from '@/lib/frontend/preview-session';
import type { PreviewRole } from '@/lib/frontend/types';

const JWT_THREE_SEGMENT_RE = /^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/;

function buildCspHeader(allowEmbed = false): string {
  const isProd = process.env.NODE_ENV === 'production';
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://www.googletagmanager.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://www.googletagmanager.com";
  const frameAncestors = allowEmbed
    ? 'frame-ancestors *'
    : isProd
      ? "frame-ancestors 'self'"
      : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog https://localhost.corp.google.com:26001";
  const frameSrc = "frame-src 'self' http://localhost:3002 https://localhost:3002 https: blob: data:";

  return [
    "default-src 'self'",
    scriptSrc,
    frameSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://picsum.photos",
    "media-src 'self' data: blob: https://*.supabase.co",
    "connect-src 'self' blob: data: ws: wss: https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https:",
    "worker-src 'self' blob:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    frameAncestors,
  ].join('; ');
}

function applySecurityHeaders(response: NextResponse, allowEmbed = false): NextResponse {
  response.headers.set('Content-Security-Policy', buildCspHeader(allowEmbed));
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    allowEmbed
      ? 'camera=(self), xr-spatial-tracking=*, accelerometer=*, gyroscope=*, fullscreen=*, microphone=(), geolocation=()'
      : 'camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()'
  );
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  return response;
}

function mergeSupabaseCookies(from: NextResponse | undefined, to: NextResponse): NextResponse {
  if (!from) return to;
  for (const cookie of from.cookies.getAll()) {
    to.cookies.set(cookie);
  }
  return to;
}

function redirectTo(
  req: NextRequest,
  targetPath: string,
  params?: Record<string, string>,
  sbResponse?: NextResponse
): NextResponse {
  const url = new URL(req.url);
  url.pathname = targetPath;
  url.search = '';
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }
  return applySecurityHeaders(mergeSupabaseCookies(sbResponse, NextResponse.redirect(url)));
}

function roleRedirectTarget(role: CanonicalRole): string {
  if (role === 'super_admin') return '/app/super-admin';
  if (role === 'admin') return '/app/admin';
  if (role === 'client' || role === 'viewer') return '/app/client';
  if (role === 'editor' || role === 'team') return '/app/user';
  return '/login';
}

async function resolveSupabaseProfileRole(userId: string, fallbackAppRole: string | null): Promise<{ role: CanonicalRole; active: boolean }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey) {
    try {
      const res = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=role,status&limit=1`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ role?: string; status?: string }>;
        if (Array.isArray(rows) && rows.length > 0) {
          const row = rows[0];
          if (row.status && row.status !== 'active') {
            return { role: 'public', active: false };
          }
          if (row.role) {
            return { role: normalizeUserRole(row.role), active: true };
          }
        }
      }
    } catch {
      // Fall back to verified JWT app_metadata role below
    }
  }

  const normalized = fallbackAppRole ? normalizeUserRole(fallbackAppRole) : 'client';
  return { role: normalized === 'public' ? 'client' : normalized, active: true };
}

async function readSessionToken(
  req: NextRequest,
  sbSession?: SupabaseMiddlewareSession
): Promise<{ id: string; role: CanonicalRole } | null> {
  if (sbSession?.userId) {
    const resolved = await resolveSupabaseProfileRole(sbSession.userId, sbSession.appRole);
    if (!resolved.active) return null;
    return {
      id: sbSession.userId,
      role: resolved.role,
    };
  }

  if (process.env.NODE_ENV !== 'production' && isFrontendPreviewEnabled()) {
    const previewCookie = req.cookies?.get?.(PREVIEW_ROLE_COOKIE)?.value;
    if (!isValidPreviewRole(previewCookie)) {
      return null;
    }
    return {
      id: `preview-${previewCookie}`,
      role: mapPreviewRoleToRbac(previewCookie as PreviewRole),
    };
  }

  return null;
}

/**
 * Non-production Frontend Preview session fallback for UI page routes ONLY.
 * Strictly disabled in production and NEVER used on /api/admin/* endpoints.
 */
async function readPageSession(
  req: NextRequest,
  sbSession?: SupabaseMiddlewareSession
): Promise<{ id: string; role: CanonicalRole } | null> {
  const session = await readSessionToken(req, sbSession);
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

  // Allow unauthenticated access to the editor during development
  if (process.env.NODE_ENV !== 'production' && pathname.startsWith('/editor')) {
    return NextResponse.next();
  }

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

  // Refresh any @supabase/ssr session cookie and inspect verified claims
  const sbSession = await updateSupabaseSession(req);
  const allowPublicEmbed = pathname.startsWith('/experience/');
  const nextWithSupabase = () => applySecurityHeaders(sbSession.response, allowPublicEmbed);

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
      return nextWithSupabase();
    }

    const session = await readSessionToken(req, sbSession);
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

    return nextWithSupabase();
  }

  // 3. Super Admin routes (/super-admin/* and /app/super-admin/*) — fail closed
  if (pathname.startsWith('/super-admin') || pathname.startsWith('/app/super-admin')) {
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    if (session.role !== 'super_admin') {
      const target = roleRedirectTarget(session.role);
      return redirectTo(
        req,
        target,
        target === '/login' ? { error: 'admin_only' } : undefined,
        sbSession.response
      );
    }
    return nextWithSupabase();
  }

  // 4. Role-based redirect entrypoint (/app/dashboard)
  if (pathname === '/app/dashboard') {
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
  }

  // 4b. Unified User Account & Profile workspace (/app/account/*) — any authenticated role
  if (pathname === '/app/account' || pathname.startsWith('/app/account/')) {
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    return nextWithSupabase();
  }

  // 5. Project editor dashboards under /admin/projects/[id]/editor-dashboard/* (staff: editor/team+)
  if (/^\/admin\/projects\/[^/]+\/editor-dashboard(\/|$)/.test(pathname)) {
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    if (
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'editor' &&
      session.role !== 'team'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
    }
    return nextWithSupabase();
  }

  // 6. Admin routes (/admin, /admin/*, /app/admin, /app/admin/*) — fail closed
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/app/admin' ||
    pathname.startsWith('/app/admin/')
  ) {
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    if (session.role !== 'super_admin' && session.role !== 'admin') {
      return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
    }
    return nextWithSupabase();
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
    const session = await readPageSession(req, sbSession);
    if (!session) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    if (
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'editor' &&
      session.role !== 'team'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
    }
    return nextWithSupabase();
  }

  // 8. Client SaaS dashboard (/app/client/*) — fail closed
  if (pathname === '/app/client' || pathname.startsWith('/app/client/')) {
    const session = await readPageSession(req, sbSession);
    const hasClientCookie = Boolean(req.cookies?.get?.('viztr-client-token')?.value);
    if (!session && !hasClientCookie) {
      return redirectTo(req, '/login', { callbackUrl: pathname }, sbSession.response);
    }
    if (
      session &&
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'client' &&
      session.role !== 'viewer'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
    }
    return nextWithSupabase();
  }

  // 9. Client portal (/client-dashboard/*) — allows authenticated client/admin OR signed portal cookie
  if (pathname === '/client-dashboard' || pathname.startsWith('/client-dashboard/')) {
    const session = await readPageSession(req, sbSession);
    const hasClientCookie = Boolean(req.cookies?.get?.('viztr-client-token')?.value);

    if (!session && !hasClientCookie) {
      return redirectTo(req, '/client-access', { callbackUrl: pathname }, sbSession.response);
    }

    if (
      session &&
      session.role !== 'super_admin' &&
      session.role !== 'admin' &&
      session.role !== 'client' &&
      session.role !== 'viewer'
    ) {
      return redirectTo(req, roleRedirectTarget(session.role), undefined, sbSession.response);
    }
    return nextWithSupabase();
  }

  return nextWithSupabase();
}

export const config = {
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|_aistudio-iframe\\.js|splat-sw\\.js|sw\\.js|favicon\\.ico|images/|assets/|models/|splats/|robots\\.txt|sitemap\\.xml|.*\\.(?:spz|ply|splat|ksplat|sog|rad|SPZ|PLY|SPLAT|KSPLAT|SOG|RAD)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
