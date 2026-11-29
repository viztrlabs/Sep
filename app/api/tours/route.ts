export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  listTours,
  createTour,
  deleteTour,
  duplicateTour,
  updateTourMeta,
} from '@/lib/tourCollaboration';
import {
  requireAdmin,
  requireStaff,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';

// GET /api/tours — list tours for authorized staff.
export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const tours = await listTours();
    return NextResponse.json({ tours });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list tours';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/tours — create a new tour (staff only).
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const title = sanitizeString(body.title, 120) || 'New 360° Tour';
    const created = await createTour(title);
    return NextResponse.json({ tour: created }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create tour';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/tours?id=... (admin only).
export async function DELETE(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;
  try {
    const id = sanitizeString(req.nextUrl.searchParams.get('id'), 80);
    if (!id) return NextResponse.json({ error: 'Missing tour id' }, { status: 400 });
    const removed = await deleteTour(id);
    if (!removed) return NextResponse.json({ error: 'Tour not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete tour';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/tours?id=... (staff only).
export async function PATCH(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const id = sanitizeString(req.nextUrl.searchParams.get('id'), 80);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (!id) return NextResponse.json({ error: 'Missing tour id' }, { status: 400 });

    if (body.action === 'duplicate') {
      const dup = await duplicateTour(id);
      if (!dup) return NextResponse.json({ error: 'Tour not found' }, { status: 404 });
      return NextResponse.json({ tour: dup });
    }

    const updated = await updateTourMeta(id, {
      title: typeof body.title === 'string' ? sanitizeString(body.title, 120) : undefined,
      subtitle: typeof body.subtitle === 'string' ? sanitizeString(body.subtitle, 160) : undefined,
      is_live: typeof body.is_live === 'boolean' ? body.is_live : undefined,
      access_level:
        body.access_level === 'public' ||
        body.access_level === 'unlisted' ||
        body.access_level === 'private'
          ? body.access_level
          : undefined,
    });
    if (!updated) return NextResponse.json({ error: 'Tour not found' }, { status: 404 });
    return NextResponse.json({ ok: true, tour: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update tour';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
