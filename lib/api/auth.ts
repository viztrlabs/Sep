import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin as guardRequireAdmin, requireAuth } from '@/lib/api-guard';

export async function getAuthUser(req?: NextRequest | Request | any) {
  const auth = await requireAuth(req);
  return auth.authorized ? auth.user ?? null : null;
}

export async function requireAdmin(
  reqOrUser?: NextRequest | Request | any
): Promise<{ user: any; error?: NextResponse }> {
  // Support legacy call pattern where caller passed already-resolved user object
  if (reqOrUser && typeof reqOrUser === 'object' && 'role' in reqOrUser && !('headers' in reqOrUser)) {
    if (reqOrUser.role === 'admin' || reqOrUser.role === 'super_admin') {
      return { user: reqOrUser };
    }
    throw Object.assign(new Error('Admin permissions required'), { statusCode: 403 });
  }

  const guard = await guardRequireAdmin(reqOrUser);
  if (!guard.authorized) {
    return { user: null, error: guard.error };
  }
  return { user: guard.user };
}
