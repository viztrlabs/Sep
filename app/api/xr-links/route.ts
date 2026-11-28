export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, requireStaff } from '@/lib/api-guard';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import {
  XR_LINKS_DB,
  getXRLinksFromDB,
  saveXRLinkToDB,
  deleteXRLinkFromDB,
  buildXRLinkRecord,
  type XRLinkRecord,
} from '@/lib/xr-links-store';

const CreateXRLinkSchema = z.object({
  name: z.string().min(1).max(255),
  projectId: z.string().min(1),
  sceneId: z.string().max(255).optional(),
  modelUrl: z.string().url().optional(),
  thumbnailUrl: z.string().url().optional(),
  slug: z.string().max(255).optional(),
  environment: z.string().optional(),
  arPlacement: z.string().optional(),
  passwordProtected: z.boolean().optional(),
  accessPassword: z.string().max(255).optional(),
  expiresAt: z.string().optional(),
  engineType: z.string().optional(),
  entitiesCount: z.number().int().optional(),
  fileSizeMB: z.number().optional(),
  formats: z.array(z.string()).optional(),
});

function sanitizeXRLinkForResponse(link: XRLinkRecord) {
  const { accessPasswordHash: _hash, ...safe } = link;
  return safe;
}

export async function GET(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  const sceneId = searchParams.get('sceneId');
  const status = searchParams.get('status');
  const slug = searchParams.get('slug');
  const query = searchParams.get('q')?.toLowerCase();
  const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10) || 50, 1), 200);
  const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10) || 0, 0);

  const isAdmin = guard.role === 'super_admin' || guard.role === 'admin';

  // SECURITY: Non-admin users MUST scope by projectId and pass verifyProjectAccess
  if (!projectId && !isAdmin) {
    return NextResponse.json({ success: false, error: 'projectId is required' }, { status: 400 });
  }

  if (projectId) {
    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'read');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
  }

  let links = await getXRLinksFromDB();

  if (projectId) {
    links = links.filter((x) => x.projectId === projectId);
  }
  if (sceneId) {
    links = links.filter((x) => x.sceneId === sceneId);
  }
  if (status && status !== 'ALL') {
    links = links.filter((x) => x.status === status);
  }
  if (slug) {
    links = links.filter((x) => x.slug.toLowerCase() === slug.toLowerCase());
  }
  if (query) {
    links = links.filter(
      (x) =>
        x.name.toLowerCase().includes(query) ||
        x.slug.toLowerCase().includes(query) ||
        x.projectId.toLowerCase().includes(query) ||
        (x.sceneId && x.sceneId.toLowerCase().includes(query))
    );
  }

  const total = links.length;
  const paginated = links.slice(offset, offset + limit).map(sanitizeXRLinkForResponse);

  return NextResponse.json({
    success: true,
    count: paginated.length,
    total,
    offset,
    limit,
    xrLinks: paginated,
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const parsed = CreateXRLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid input', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const access = await verifyProjectAccess(guard.userId, parsed.data.projectId, guard.role, 'write');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const newXRLink = buildXRLinkRecord({
      ...parsed.data,
      name: parsed.data.name,
      projectId: parsed.data.projectId,
    });
    const saved = await saveXRLinkToDB(newXRLink);
    if (!saved) XR_LINKS_DB.unshift(newXRLink);

    return NextResponse.json(
      { success: true, xrLink: sanitizeXRLinkForResponse(saved || newXRLink) },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[XR Links] POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ success: false, error: 'XR Link ID is required' }, { status: 400 });
    }

    const links = await getXRLinksFromDB();
    const index = links.findIndex((x) => x.id === id);

    if (index === -1) {
      return NextResponse.json({ success: false, error: 'XR Link not found' }, { status: 404 });
    }

    const existing = links[index];
    const access = await verifyProjectAccess(guard.userId, existing.projectId, guard.role, 'write');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const allowedFields = [
      'name',
      'slug',
      'status',
      'expiresAt',
      'modelUrl',
      'thumbnailUrl',
      'environment',
      'arPlacement',
      'passwordProtected',
    ] as const;

    const safeUpdates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        safeUpdates[field] = updates[field];
      }
    }

    const updatedLink: XRLinkRecord = {
      ...existing,
      ...safeUpdates,
      id: existing.id,
      projectId: existing.projectId,
      updatedAt: new Date().toISOString(),
    };

    const saved = await saveXRLinkToDB(updatedLink);
    return NextResponse.json({
      success: true,
      xrLink: sanitizeXRLinkForResponse(saved || updatedLink),
    });
  } catch (error: any) {
    console.error('[XR Links] PATCH error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireStaff(req);
  if (guard.error) return guard.error;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ success: false, error: 'XR Link ID is required' }, { status: 400 });
  }

  const links = await getXRLinksFromDB();
  const target = links.find((x) => x.id === id);
  if (!target) {
    return NextResponse.json({ success: false, error: 'XR Link not found' }, { status: 404 });
  }

  const access = await verifyProjectAccess(guard.userId, target.projectId, guard.role, 'delete');
  if (!access.allowed) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  await deleteXRLinkFromDB(id);
  return NextResponse.json({ success: true, message: `XR Link ${id} deleted successfully` });
}