import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-guard';
import {
  deleteSplatRecord,
  listSplatRecords,
  upsertSplatRecord,
} from '@/lib/xr/splat-fleet-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  const splats = await listSplatRecords();
  return NextResponse.json({ success: true, splats }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const splatUrl = String(body.splatUrl || '').trim();
    if (!title || !splatUrl) {
      return NextResponse.json(
        { success: false, error: 'title and splatUrl are required' },
        { status: 400 }
      );
    }

    const slug =
      String(body.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-') ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const ext = splatUrl.split('?')[0].split('.').pop()?.toLowerCase();
    const format =
      ext === 'spz' || ext === 'ply' || ext === 'sog' || ext === 'splat' ? ext : 'spz';

    const record = await upsertSplatRecord({
      slug,
      title,
      splatUrl,
      colliderUrl: typeof body.colliderUrl === 'string' ? body.colliderUrl.trim() : undefined,
      scale: Number(body.scale) || 1,
      projectId: typeof body.projectId === 'string' ? body.projectId.trim() : undefined,
      format,
    });

    return NextResponse.json({ success: true, data: record }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to register splat' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) {
    return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });
  }
  const removed = await deleteSplatRecord(id);
  return NextResponse.json({ success: removed }, { status: removed ? 200 : 404 });
}
