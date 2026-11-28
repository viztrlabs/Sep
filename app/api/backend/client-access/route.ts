export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { verifyClientAccessCodeInSupabase } from '@/lib/backend/supabase-workspace-repo';
import { verifyLocalClientAccessCode } from '@/lib/backend/local-workspace-store';

/**
 * POST /api/backend/client-access
 * Verifies a client project access code or scoped access token strictly via SHA-256 hash
 * against Supabase when configured, or against the standalone local server store otherwise.
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  // Strict anti-brute-force rate limit: 10 attempts per minute per IP
  const rateLimited = enforceRateLimit(req, 'backend:client-access:verify', 10, 60_000);
  if (rateLimited) return rateLimited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const code = sanitizeString(body.code, 64);
  if (!code || code.length < 3) {
    return NextResponse.json(
      { success: false, error: 'Please enter a valid project access code' },
      { status: 400 }
    );
  }

  try {
    const result = await verifyClientAccessCodeInSupabase(code);
    if (!result.configured) {
      const localMatch = verifyLocalClientAccessCode(code);
      return NextResponse.json({
        success: true,
        configured: false,
        mode: 'local_preview',
        project: localMatch,
      });
    }

    if (!result.project) {
      return NextResponse.json(
        {
          success: false,
          configured: true,
          mode: 'supabase',
          error: 'Access code not recognized or expired',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      configured: true,
      mode: 'supabase',
      project: result.project,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to verify project access code' },
      { status: 500 }
    );
  }
}
