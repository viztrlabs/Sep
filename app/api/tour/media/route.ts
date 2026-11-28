export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import { listMediaLibrary, removeMediaLibrary } from '@/lib/mediaLibrary';
import { requireStaff } from '@/lib/api-guard';

// GET /api/tour/media — list uploaded 360 panoramas available for reuse (staff only)
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const assets = await listMediaLibrary();
    return NextResponse.json({ assets });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'failed' }, { status: 500 });
  }
}

// DELETE /api/tour/media?name=<filename> — remove a media library asset (staff only)
export async function DELETE(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const name = req.nextUrl.searchParams.get('name') || '';
    const safeName = path.basename(name);
    if (!safeName || !/\.(jpg|jpeg|png|webp|avif)$/i.test(safeName)) {
      return NextResponse.json({ error: 'invalid media name' }, { status: 400 });
    }
    const result = await removeMediaLibrary(safeName);
    if (!result.ok) {
      return NextResponse.json({ error: result.error || 'delete failed' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, removed: result.removed });
  } catch (err: any) {
    console.error('[tour/media] delete error:', err);
    return NextResponse.json({ error: err?.message || 'delete failed' }, { status: 500 });
  }
}