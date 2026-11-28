export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  listTours,
  createTour,
  deleteTour,
  duplicateTour,
  updateTourMeta,
} from '@/lib/tourCollaboration';
import { requireAdmin, requireStaff } from '@/lib/api-guard';

// GET /api/tours — list tours for authorized staff.
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const tours = await listTours();
    return NextResponse.json({ tours });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'failed' }, { status: 500 });
  }
}

// POST /api/tours — create a new tour (staff only).
export async function POST(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const body = await req.json().catch(() => ({}));
    const created = await createTour(body.title || 'New Tour');
    if (!created) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
    }
    return NextResponse.json({ tour: created });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'failed' }, { status: 500 });
  }
}

// DELETE /api/tours?id=... (admin only).
export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 });
    await deleteTour(id);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'failed' }, { status: 500 });
  }
}

// PATCH /api/tours?id=... (staff only).
export async function PATCH(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const id = req.nextUrl.searchParams.get('id');
    const body = await req.json().catch(() => ({}));
    if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 });
    if (body.action === 'duplicate') {
      const dup = await duplicateTour(id);
      return NextResponse.json({ tour: dup });
    }
    await updateTourMeta(id, body);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'failed' }, { status: 500 });
  }
}
