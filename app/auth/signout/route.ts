import { type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createSafeRedirectResponse } from '@/lib/http/public-origin';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) {
      await supabase.auth.signOut();
    }
  }

  revalidatePath('/', 'layout');
  return createSafeRedirectResponse(request, '/login', 302);
}
