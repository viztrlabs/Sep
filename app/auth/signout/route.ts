import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) {
      await supabase.auth.signOut();
    }
  }

  revalidatePath('/', 'layout');
  const response = NextResponse.redirect(new URL('/login', request.url), { status: 302 });
  return response;
}
