export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server';
import { getAdminServiceClient } from '@/lib/services/client';
import { enforceRateLimitAsync } from '@/lib/api-guard';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await enforceRateLimitAsync(req, 'deliverables:public:get', 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;
    const svc = getAdminServiceClient('deliverables:public-read');
    if (!svc) {
      return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
    }

    const { data: deliverable, error } = await svc
      .from('deliverables')
      .select('id, project_id, type, title, description, url, file_size, mime_type, metadata, created_at')
      .eq('id', id)
      .maybeSingle();

    if (error || !deliverable) {
      return NextResponse.json({ error: 'Deliverable not found' }, { status: 404 });
    }

    // Only explicitly marked public deliverables may be served without authentication
    const isExplicitlyPublic = deliverable.metadata?.public === true;
    if (!isExplicitlyPublic) {
      return NextResponse.json({ error: 'Deliverable is not public' }, { status: 403 });
    }

    const { data: project } = await svc
      .from('projects')
      .select('name')
      .eq('id', deliverable.project_id)
      .maybeSingle();

    return NextResponse.json({
      id: deliverable.id,
      title: deliverable.title,
      description: deliverable.description,
      url: deliverable.url,
      mime_type: deliverable.mime_type,
      file_size: deliverable.file_size,
      type: deliverable.type,
      project_name: project?.name || null,
      created_at: deliverable.created_at,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
  }
}
