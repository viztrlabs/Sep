import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const safeId = id.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (isSupabaseAdminConfigured()) {
    const db = getSupabaseAdmin();
    if (db) {
      try {
        const { data } = await db
          .from('virtual_tours')
          .select('data')
          .eq('id', safeId)
          .maybeSingle();
        if (data?.data) {
          return NextResponse.json({ success: true, source: 'supabase', tour: data.data });
        }
      } catch {
        // Fall back to local JSON
      }
    }
  }

  try {
    const filePath = path.join(process.cwd(), '.data', 'tours', `${safeId}.json`);
    const raw = await fs.readFile(filePath, 'utf8');
    const tour = JSON.parse(raw);
    return NextResponse.json({ success: true, source: 'local', tour });
  } catch {
    return NextResponse.json({ success: true, source: 'default', tour: null }, { status: 200 });
  }
}
