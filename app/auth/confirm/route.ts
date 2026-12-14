import { type EmailOtpType } from '@supabase/supabase-js';
import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createSafeRedirectResponse } from '@/lib/http/public-origin';

function isSafeRedirectPath(path: string | null): path is string {
  if (!path) return false;
  return path.startsWith('/') && !path.startsWith('//');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const requestedNext = searchParams.get('next');
  const next = isSafeRedirectPath(requestedNext)
    ? requestedNext
    : type === 'recovery'
    ? '/app/reset-password'
    : '/app/dashboard';

  if (token_hash && type) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash });
      if (!error) {
        return createSafeRedirectResponse(request, next, 302);
      }
    }
  }

  return createSafeRedirectResponse(request, '/login?error=email_verification_failed', 302);
}
