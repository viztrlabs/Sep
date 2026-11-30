import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { createClient as createServerSupabaseClient } from '@/lib/supabase/server';
import { getNextAuthSecret } from '@/lib/security/crypto';
import {
  checkRateLimit,
  checkRateLimitDistributed,
  getClientIp,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import { normalizeUserRole, ROLE_WEIGHT, type CanonicalRole } from '@/lib/rbac';
import type { ViztrRole } from '@/lib/auth';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  role: ViztrRole;
}

export interface GuardResult {
  authorized: boolean;
  user?: AuthenticatedUser;
  userId?: string;
  role?: ViztrRole;
  supabaseAccessToken?: string;
  error?: NextResponse;
  response?: NextResponse;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function sanitizeString(value: unknown, maxLength = 2000): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

export function validateEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback?: T
): T | null {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  return fallback ?? null;
}

export function enforceRateLimit(
  req: NextRequest | Request,
  scope: string,
  limit = 60,
  windowMs = 60_000
): NextResponse | null {
  const ip = getClientIp(req);
  const result = checkRateLimit(`${scope}:${ip}`, limit, windowMs);
  return result.allowed ? null : rateLimitExceededResponse(result);
}

export async function enforceRateLimitAsync(
  req: NextRequest | Request,
  scope: string,
  limit = 60,
  windowMs = 60_000
): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const result = await checkRateLimitDistributed(`${scope}:${ip}`, limit, windowMs);
  return result.allowed ? null : rateLimitExceededResponse(result);
}

export function verifyOriginHeader(req: NextRequest | Request): boolean {
  const method = req.method?.toUpperCase() || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers.get('authorization')?.startsWith('Bearer ')) return true;
  if (req.headers.get('x-requested-with')) return true;

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin || !host) return true;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function buildDenied(status: 401 | 403, message: string): GuardResult {
  const res = NextResponse.json({ success: false, error: message }, { status });
  return {
    authorized: false,
    error: res,
    response: res,
  };
}

interface ResolvedSession {
  user: AuthenticatedUser;
  supabaseAccessToken?: string;
}

async function resolveSessionFromRequest(
  req?: NextRequest | Request | any
): Promise<ResolvedSession | null> {
  if (!req) return null;

  // 1. Check Authorization: Bearer <Supabase JWT>
  const authHeader =
    typeof req.headers?.get === 'function' ? req.headers.get('authorization') : null;
  if (authHeader?.startsWith('Bearer ') && isSupabaseAdminConfigured()) {
    const jwt = authHeader.slice(7).trim();
    if (jwt.split('.').length === 3 && jwt.length >= 20) {
      try {
        const admin = getSupabaseAdmin();
        const { data, error } = await admin.auth.getUser(jwt);
        if (!error && data?.user) {
          const { data: profile } = await admin
            .from('profiles')
            .select('role, full_name, status')
            .eq('id', data.user.id)
            .maybeSingle();

          if (profile?.status && profile.status !== 'active') {
            return null;
          }

          const role = normalizeUserRole(profile?.role || 'viewer');
          return {
            user: {
              id: data.user.id,
              email: data.user.email || '',
              name: profile?.full_name || data.user.email?.split('@')[0],
              role,
            },
            supabaseAccessToken: jwt,
          };
        }
      } catch {
        return null;
      }
    }
  }

  // 2. Check encrypted HttpOnly NextAuth JWT cookie (tokens decrypted server-side only)
  try {
    const token = await getToken({
      req: req as NextRequest,
      secret: getNextAuthSecret(),
    });
    if (token?.sub) {
      // Fail closed if server-side Supabase refresh failed
      if ((token as any).authError === 'RefreshAccessTokenError') {
        return null;
      }

      let role: CanonicalRole = normalizeUserRole((token as any).role);
      let name = typeof token.name === 'string' ? token.name : undefined;

      // Re-verify active profile status & authoritative role from DB when Supabase is configured
      if (isSupabaseAdminConfigured() && UUID_RE.test(token.sub)) {
        try {
          const admin = getSupabaseAdmin();
          const { data: profile } = await admin
            .from('profiles')
            .select('role, full_name, status')
            .eq('id', token.sub)
            .maybeSingle();

          if (profile) {
            if (profile.status && profile.status !== 'active') {
              return null;
            }
            if (profile.role) {
              role = normalizeUserRole(profile.role);
            }
            if (profile.full_name) {
              name = profile.full_name;
            }
          }
        } catch {
          // If DB lookup fails transiently, fail closed for privileged roles
          if (role === 'super_admin' || role === 'admin') {
            return null;
          }
        }
      }

      const supabaseAccessToken =
        typeof (token as any).supabaseAccessToken === 'string'
          ? ((token as any).supabaseAccessToken as string)
          : undefined;

      return {
        user: {
          id: token.sub,
          email: typeof token.email === 'string' ? token.email : '',
          name,
          role,
        },
        supabaseAccessToken,
      };
    }
  } catch {
    return null;
  }

  // 3. Check @supabase/ssr cookie session (e.g., OAuth / Magic Link / PKCE callback)
  try {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (!userErr && userData?.user) {
        let role: CanonicalRole =
          typeof userData.user.app_metadata?.role === 'string'
            ? normalizeUserRole(userData.user.app_metadata.role)
            : 'client';
        if (role === 'public') role = 'client';
        let name =
          userData.user.user_metadata?.full_name ||
          userData.user.user_metadata?.name ||
          userData.user.email?.split('@')[0];

        if (isSupabaseAdminConfigured()) {
          const admin = getSupabaseAdmin();
          const { data: profile } = await admin
            .from('profiles')
            .select('role, full_name, status')
            .eq('id', userData.user.id)
            .maybeSingle();

          if (profile?.status && profile.status !== 'active') {
            return null;
          }
          if (profile?.role) {
            role = normalizeUserRole(profile.role);
          }
          if (profile?.full_name) {
            name = profile.full_name;
          }
        }

        const { data: sessionData } = await supabase.auth.getSession();
        return {
          user: {
            id: userData.user.id,
            email: userData.user.email || '',
            name,
            role,
          },
          supabaseAccessToken: sessionData?.session?.access_token,
        };
      }
    }
  } catch {
    // Request may run outside Next.js cookies() context (e.g., unit tests); fail closed.
  }

  return null;
}

export async function requireAuth(
  req?: NextRequest | Request | any,
  allowedRoles?: readonly ViztrRole[]
): Promise<GuardResult> {
  if (req && !verifyOriginHeader(req)) {
    return buildDenied(403, 'Invalid request origin');
  }
  const resolved = await resolveSessionFromRequest(req);
  if (!resolved) {
    return buildDenied(401, 'Authentication required');
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const normalizedAllowed = allowedRoles.map((r) => normalizeUserRole(r));
    if (!normalizedAllowed.includes(resolved.user.role)) {
      return buildDenied(403, 'Insufficient permissions for this resource');
    }
  }

  return {
    authorized: true,
    user: resolved.user,
    userId: resolved.user.id,
    role: resolved.user.role,
    supabaseAccessToken: resolved.supabaseAccessToken,
  };
}

export async function requireRole(
  req: NextRequest | Request | any,
  minimumRole: ViztrRole
): Promise<GuardResult> {
  const auth = await requireAuth(req);
  if (!auth.authorized || !auth.user) return auth;

  const userWeight = ROLE_WEIGHT[auth.user.role] ?? 0;
  const requiredWeight = ROLE_WEIGHT[normalizeUserRole(minimumRole)] ?? 100;
  if (userWeight < requiredWeight) {
    return buildDenied(403, 'Insufficient permissions for this resource');
  }

  return auth;
}

export async function requireStaff(req?: NextRequest | Request | any): Promise<GuardResult> {
  return requireRole(req, 'team');
}

export async function requireEditor(req?: NextRequest | Request | any): Promise<GuardResult> {
  return requireRole(req, 'editor');
}

export async function requireAdmin(req?: NextRequest | Request | any): Promise<GuardResult> {
  return requireRole(req, 'admin');
}

export async function requireSuperAdmin(req?: NextRequest | Request | any): Promise<GuardResult> {
  return requireRole(req, 'super_admin');
}

const apiGuard = {
  sanitizeString,
  validateEnum,
  enforceRateLimit,
  enforceRateLimitAsync,
  verifyOriginHeader,
  requireAuth,
  requireRole,
  requireStaff,
  requireEditor,
  requireAdmin,
  requireSuperAdmin,
};

export default apiGuard;
