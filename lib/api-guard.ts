import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getNextAuthSecret } from '@/lib/security/crypto';
import { checkRateLimit, getClientIp, rateLimitExceededResponse } from '@/lib/security/rate-limit';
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

const ROLE_WEIGHT: Record<ViztrRole, number> = {
  public: 0,
  viewer: 10,
  client: 20,
  team: 40,
  editor: 50,
  admin: 80,
  super_admin: 100,
};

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
    if (jwt.length >= 20) {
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

          const role = (profile?.role as ViztrRole) || 'viewer';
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

  // 2. Check signed NextAuth JWT cookie
  try {
    const token = await getToken({
      req: req as NextRequest,
      secret: getNextAuthSecret(),
    });
    if (token?.sub) {
      return {
        user: {
          id: token.sub,
          email: typeof token.email === 'string' ? token.email : '',
          name: typeof token.name === 'string' ? token.name : undefined,
          role: ((token as any).role as ViztrRole) || 'viewer',
        },
      };
    }
  } catch {
    return null;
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

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(resolved.user.role)) {
    return buildDenied(403, 'Insufficient permissions for this resource');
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
  const requiredWeight = ROLE_WEIGHT[minimumRole] ?? 100;
  if (userWeight < requiredWeight) {
    return buildDenied(403, 'Insufficient permissions for this resource');
  }

  return auth;
}

export async function requireStaff(req?: NextRequest | Request | any): Promise<GuardResult> {
  return requireRole(req, 'team');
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
  verifyOriginHeader,
  requireAuth,
  requireRole,
  requireStaff,
  requireAdmin,
  requireSuperAdmin,
};

export default apiGuard;
