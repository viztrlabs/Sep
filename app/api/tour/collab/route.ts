export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  listMembers,
  inviteMember,
  setMemberRole,
  listComments,
  addComment,
  listTasks,
  addTask,
  toggleTask,
  listWaypoints,
  setWaypoints,
  type TourWaypoint,
} from '@/lib/tourCollaboration';
import {
  requireAdmin,
  requireStaff,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';

export async function GET(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const tourId = sanitizeString(req.nextUrl.searchParams.get('tourId'), 80);
    const type = sanitizeString(req.nextUrl.searchParams.get('type'), 32);
    if (!tourId || !type) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }
    let data: unknown;
    if (type === 'members') data = await listMembers(tourId);
    else if (type === 'comments') data = await listComments(tourId);
    else if (type === 'tasks') data = await listTasks(tourId);
    else if (type === 'waypoints') data = await listWaypoints(tourId);
    else return NextResponse.json({ error: 'Unknown collaboration type' }, { status: 400 });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load collaboration data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const tourId = sanitizeString(body.tourId, 80);
    const type = sanitizeString(body.type, 32);
    if (!tourId || !type) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    let res: unknown;
    if (type === 'members') {
      const adminGuard = await requireAdmin(req);
      if (adminGuard.error) return adminGuard.error;
      const email = sanitizeString(body.email, 160).toLowerCase();
      if (!email || !email.includes('@')) {
        return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
      }
      res = await inviteMember(tourId, email, sanitizeString(body.role, 20) || 'viewer');
    } else if (type === 'comments') {
      const text = sanitizeString(body.body, 1200);
      if (!text) return NextResponse.json({ error: 'Comment body is required' }, { status: 400 });
      const author = guard.user?.name || sanitizeString(body.authorName, 80) || 'VizTR Staff';
      res = await addComment(tourId, text, author);
    } else if (type === 'tasks') {
      const title = sanitizeString(body.title, 200);
      if (!title) return NextResponse.json({ error: 'Task title is required' }, { status: 400 });
      res = await addTask(tourId, title);
    } else if (type === 'waypoints') {
      const waypoints = Array.isArray(body.waypoints) ? (body.waypoints as TourWaypoint[]) : [];
      res = await setWaypoints(tourId, waypoints);
    } else {
      return NextResponse.json({ error: 'Unknown collaboration type' }, { status: 400 });
    }
    return NextResponse.json({ ok: true, res });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save collaboration update';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const type = sanitizeString(body.type, 32);
    const op = sanitizeString(body.op, 32);
    if (type === 'members' && op === 'setRole') {
      const adminGuard = await requireAdmin(req);
      if (adminGuard.error) return adminGuard.error;
      const memberId = sanitizeString(body.memberId, 80);
      const role = sanitizeString(body.role, 20);
      if (!memberId) return NextResponse.json({ error: 'Missing memberId' }, { status: 400 });
      await setMemberRole(memberId, role);
    } else if (type === 'tasks' && op === 'toggle') {
      const taskId = sanitizeString(body.taskId, 80);
      if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 });
      await toggleTask(taskId, Boolean(body.done));
    } else {
      return NextResponse.json({ error: 'Unsupported collaboration operation' }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update collaboration state';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
