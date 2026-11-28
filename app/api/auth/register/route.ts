export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/auth/register
 * Creates a live Supabase Auth account and associated `public.profiles` record
 * strictly with default `client` role (never elevates role from user input).
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  // Strict registration rate limit: 5 attempts per minute per IP
  const rateLimited = enforceRateLimit(req, 'auth:register', 5, 60_000);
  if (rateLimited) return rateLimited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const fullName = sanitizeString(body.fullName, 120);
  const organization = sanitizeString(body.organization, 160);
  const email = sanitizeString(body.email, 160).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!fullName || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { success: false, error: 'A valid name and work email are required' },
      { status: 400 }
    );
  }

  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { success: false, error: 'Password must be between 8 and 128 characters' },
      { status: 400 }
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({
      success: true,
      configured: false,
      mode: 'local_preview',
      message: 'Supabase authentication is not configured yet; using local preview mode.',
    });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: {
        full_name: fullName,
        company: organization,
      },
    });

    if (createErr || !created?.user?.id) {
      // Generic message avoids user-enumeration leaks
      return NextResponse.json(
        {
          success: false,
          error: 'Unable to complete account registration. If you already have an account, try signing in.',
        },
        { status: 400 }
      );
    }

    // Strictly bind new self-registered accounts to non-privileged `client` role
    await admin.from('profiles').upsert(
      {
        id: created.user.id,
        email,
        full_name: fullName,
        company: organization || null,
        role: 'client',
        status: 'active',
      },
      { onConflict: 'id' }
    );

    return NextResponse.json(
      {
        success: true,
        configured: true,
        mode: 'supabase',
        message: 'Account created. Verify your email or sign in to access your workspace.',
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Registration service temporarily unavailable' },
      { status: 500 }
    );
  }
}
