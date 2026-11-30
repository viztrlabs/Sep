export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> }
) {
  const { nextauth } = await context.params;
  if (nextauth?.[0] === 'session') {
    const session = await getServerSession();
    return NextResponse.json(session ? { user: session.user } : {});
  }
  return NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function POST() {
  return NextResponse.json({ error: 'Use /auth or /api/auth/register' }, { status: 404 });
}
