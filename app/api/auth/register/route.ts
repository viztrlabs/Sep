export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  enforceRateLimit,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/auth/register
 * Registers a user in Supabase Auth via `signUp()` and provisions a safe
 * `public.profiles` row strictly with default `client` role.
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

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnon) {
    return NextResponse.json({
      success: true,
      configured: false,
      mode: 'local_preview',
      message: 'Supabase authentication is not configured yet; using local preview mode.',
    });
  }

  try {
    const authClient = createClient(supabaseUrl, supabaseAnon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const origin = req.nextUrl.origin;
    const { data, error: signUpErr } = await authClient.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
        data: {
          full_name: fullName,
          company: organization,
        },
      },
    });

    // Supabase returns identities: [] when an email is already registered and email confirmation is enabled
    const duplicateWithConfirmation =
      Array.isArray(data?.user?.identities) && data.user.identities.length === 0;

    if (signUpErr || !data?.user?.id || duplicateWithConfirmation) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unable to complete account registration. If you already have an account, try signing in.',
        },
        { status: 400 }
      );
    }

    if (isSupabaseAdminConfigured()) {
      const admin = getSupabaseAdmin();
      const { error: profileErr } = await admin.from('profiles').upsert(
        {
          id: data.user.id,
          email,
          full_name: fullName,
          company: organization || null,
          role: 'client',
          status: 'active',
        },
        { onConflict: 'id' }
      );
      if (profileErr) {
        console.error('[register] Profile upsert error:', profileErr.message);
      }
    }

    const requiresEmailVerification = !data.session;
    return NextResponse.json(
      {
        success: true,
        configured: true,
        mode: 'supabase',
        requiresEmailVerification,
        message: requiresEmailVerification
          ? 'Account created. Check your inbox to verify your email before signing in.'
          : 'Account created. You can now sign in to access your workspace.',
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
