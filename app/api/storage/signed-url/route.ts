export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync, requireAuth } from '@/lib/api-guard';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import { VIZTR_PRIVATE_BUCKET, createPrivateSignedUrl, sanitizeStoragePath } from '@/lib/storage';

const DEFAULT_EXPIRY_SECONDS = 3600;

async function canAccessPrivatePath(
  userId: string | undefined,
  role: string | undefined,
  safePath: string
): Promise<boolean> {
  if (role === 'super_admin' || role === 'admin') return true;
  if (!userId) return false;
  if (safePath.startsWith(`users/${userId}/`) || safePath.startsWith(`${userId}/`)) return true;
  if (safePath.startsWith('projects/')) {
    const projectId = safePath.split('/')[1];
    if (!projectId) return false;
    const access = await verifyProjectAccess(userId, projectId, role, 'read');
    return access.allowed;
  }
  return false;
}

export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'storage:signed-url:get', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase Storage not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const safePath = sanitizeStoragePath(searchParams.get('path') || '');
  const expiresIn = parseInt(searchParams.get('expiresIn') || String(DEFAULT_EXPIRY_SECONDS), 10);

  if (!safePath) {
    return NextResponse.json({ success: false, error: 'Valid storage path query parameter required' }, { status: 400 });
  }

  const allowed = await canAccessPrivatePath(guard.userId, guard.role, safePath);
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  try {
    const signed = await createPrivateSignedUrl(safePath, expiresIn, VIZTR_PRIVATE_BUCKET);
    return NextResponse.json({
      success: true,
      bucket: VIZTR_PRIVATE_BUCKET,
      ...signed,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to sign private asset URL' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'storage:signed-url:batch', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase Storage not configured' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const rawPaths = body?.paths;
    const expiresIn = parseInt(String(body?.expiresIn || DEFAULT_EXPIRY_SECONDS), 10);

    if (!Array.isArray(rawPaths) || rawPaths.length === 0) {
      return NextResponse.json({ success: false, error: 'paths array required' }, { status: 400 });
    }
    if (rawPaths.length > 20) {
      return NextResponse.json({ success: false, error: 'Maximum 20 paths per batch' }, { status: 400 });
    }

    const results: Array<{ path: string; signedUrl?: string; error?: string }> = [];

    for (const rawPath of rawPaths) {
      const safePath = sanitizeStoragePath(String(rawPath || ''));
      if (!safePath) {
        results.push({ path: String(rawPath || ''), error: 'Invalid path' });
        continue;
      }

      const allowed = await canAccessPrivatePath(guard.userId, guard.role, safePath);
      if (!allowed) {
        results.push({ path: safePath, error: 'Forbidden' });
        continue;
      }

      try {
        const signed = await createPrivateSignedUrl(safePath, expiresIn, VIZTR_PRIVATE_BUCKET);
        results.push({ path: safePath, signedUrl: signed.signedUrl });
      } catch {
        results.push({ path: safePath, error: 'Unable to sign path' });
      }
    }

    return NextResponse.json({
      success: true,
      bucket: VIZTR_PRIVATE_BUCKET,
      results,
      expiresIn: Math.min(Math.max(expiresIn || DEFAULT_EXPIRY_SECONDS, 60), 86400),
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}
