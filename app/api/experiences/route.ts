export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import QRCode from 'qrcode';
import { getRouteClient } from '@/lib/services/client';
import { requireAuth, sanitizeString } from '@/lib/api-guard';
import { verifyProjectAccess, verifyExperienceAccess } from '@/lib/auth/project-access';
import { isSafeAssetUrl, normalizeXRServiceSlug } from '@/lib/xr/service-viewers';

const experienceCreateSchema = z.object({
  project_id: z.string().min(1).max(128),
  project_service_id: z.string().min(1).max(128).optional(),
  service_slug: z.string().max(64).optional(),
  title: z.string().min(2).max(160),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(120)
    .optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['draft', 'review', 'published', 'archived']).optional(),
  version: z.number().int().min(1).max(1000).optional(),
  metadata: z.record(z.any()).optional(),
  config: z.record(z.any()).optional(),
});

const experienceUpdateSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(2).max(160).optional(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(120)
    .optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['draft', 'review', 'published', 'archived']).optional(),
  version: z.number().int().min(1).max(1000).optional(),
  metadata: z.record(z.any()).optional(),
  config: z.record(z.any()).optional(),
  project_service_id: z.string().min(1).max(128).optional(),
});

function validateConfigUrls(config?: Record<string, any>): string | null {
  if (!config) return null;
  const candidateUrls: Array<unknown> = [
    config.modelUrl,
    config.assetUrl,
    config.usdzUrl,
    config.usdz,
    config.splat?.url,
    config.splatUrl,
    config.tour?.entryUrl,
    config.tour?.pano2vr?.entryUrl,
    ...(Array.isArray(config.tour?.rooms) ? config.tour.rooms.map((r: any) => r?.panorama) : []),
  ];
  for (const u of candidateUrls) {
    if (u !== undefined && u !== null && !isSafeAssetUrl(u)) {
      return 'Asset URLs must use https:// or a relative / path.';
    }
  }
  return null;
}

async function generateLocalQrDataUrl(url: string): Promise<string> {
  try {
    return await QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: '#101316', light: '#FFFFFF' },
    });
  } catch {
    return '';
  }
}

export async function GET(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const projectServiceId = searchParams.get('projectServiceId');
    const id = searchParams.get('id');

    const svc = getRouteClient(guard.supabaseAccessToken);
    if (!svc) return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });

    if (id) {
      const access = await verifyExperienceAccess(guard.userId, id, guard.role, 'read');
      if (!access.allowed) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
      }
      return NextResponse.json({ success: true, experience: access.resource });
    }

    if (!projectId && !projectServiceId) {
      return NextResponse.json({ success: false, error: 'projectId or projectServiceId required' }, { status: 400 });
    }

    let resolvedProjectId = projectId;
    if (!resolvedProjectId && projectServiceId) {
      const { data: ps } = await svc
        .from('project_services')
        .select('project_id')
        .eq('id', projectServiceId)
        .maybeSingle();
      resolvedProjectId = ps?.project_id ?? null;
    }

    if (!resolvedProjectId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const access = await verifyProjectAccess(guard.userId, resolvedProjectId, guard.role, 'read');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    let query = svc.from('experiences').select('*');
    if (projectId) query = query.eq('project_id', projectId);
    if (projectServiceId) query = query.eq('project_service_id', projectServiceId);

    const { data, error } = await query.order('created_at', { ascending: true });
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, count: data?.length || 0, experiences: data || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;
  try {
    const rawBody = await req.json();
    const parsed = experienceCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid experience payload' },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const urlError = validateConfigUrls(body.config);
    if (urlError) {
      return NextResponse.json({ success: false, error: urlError }, { status: 400 });
    }

    const svc = getRouteClient(guard.supabaseAccessToken);
    if (!svc) return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });

    const projectId = sanitizeString(body.project_id);
    const requiredAction = body.status === 'published' ? 'publish' : 'write';
    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, requiredAction);
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    let projectServiceId = body.project_service_id;
    if (!projectServiceId) {
      const { data: services, error: svcErr } = await svc
        .from('project_services')
        .select('id, service_id')
        .eq('project_id', projectId);
      if (svcErr) return NextResponse.json({ success: false, error: svcErr.message }, { status: 500 });
      if (services && services.length >= 1) {
        projectServiceId = services[0].id;
      }
    }

    const slug =
      body.slug ||
      `${sanitizeString(body.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48)}-${Date.now().toString(36)}`;

    const serviceSlug = normalizeXRServiceSlug(body.service_slug || body.metadata?.serviceSlug);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
    const shareUrl = `${origin}/experience/${slug}`;
    const isPublishing = body.status === 'published';
    const qrCodeDataUrl = isPublishing ? await generateLocalQrDataUrl(shareUrl) : undefined;

    const payload: Record<string, any> = {
      project_id: projectId,
      ...(projectServiceId ? { project_service_id: projectServiceId } : {}),
      title: sanitizeString(body.title),
      slug,
      description: sanitizeString(body.description || '', 2000),
      status: body.status || 'draft',
      version: body.version ?? 1,
      ...(isPublishing ? { published_at: new Date().toISOString() } : {}),
      metadata: {
        ...(body.metadata || {}),
        serviceSlug,
        ...(isPublishing ? { shareUrl, qrCodeDataUrl } : {}),
      },
    };

    const { data, error } = await svc.from('experiences').insert(payload).select('*').single();
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

    if (body.config && data?.id) {
      await svc.from('experience_configs').upsert({
        experience_id: data.id,
        config: { ...body.config, serviceSlug },
      });
    }

    return NextResponse.json({ success: true, experience: data, shareUrl, qrCodeDataUrl }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const guard = await requireAuth(req);
  if (guard.error) return guard.error;
  try {
    const rawBody = await req.json();
    const parsed = experienceUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const urlError = validateConfigUrls(body.config);
    if (urlError) {
      return NextResponse.json({ success: false, error: urlError }, { status: 400 });
    }

    const svc = getRouteClient(guard.supabaseAccessToken);
    if (!svc) return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });

    const requiredAction = body.status === 'published' ? 'publish' : 'write';
    const access = await verifyExperienceAccess(guard.userId, body.id, guard.role, requiredAction);
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const updatePayload: Record<string, any> = {};
    if (body.title !== undefined) updatePayload.title = sanitizeString(body.title);
    if (body.slug !== undefined) updatePayload.slug = body.slug;
    if (body.description !== undefined) updatePayload.description = sanitizeString(body.description, 2000);
    if (body.status !== undefined) updatePayload.status = body.status;
    if (body.version !== undefined) updatePayload.version = body.version;
    if (body.metadata !== undefined) updatePayload.metadata = body.metadata;
    if (body.project_service_id !== undefined) updatePayload.project_service_id = body.project_service_id;

    if (updatePayload.status === 'published') {
      const { data: current } = await svc
        .from('experiences')
        .select('status, slug, metadata')
        .eq('id', body.id)
        .maybeSingle();

      const activeSlug = updatePayload.slug || current?.slug || body.id;
      const origin = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
      const shareUrl = `${origin}/experience/${activeSlug}`;
      const qrCodeDataUrl = await generateLocalQrDataUrl(shareUrl);

      updatePayload.published_at = new Date().toISOString();
      updatePayload.metadata = {
        ...(current?.metadata || {}),
        ...(updatePayload.metadata || {}),
        shareUrl,
        qrCodeDataUrl,
      };
    }

    if (Object.keys(updatePayload).length === 0 && !body.config) {
      return NextResponse.json({ success: false, error: 'No valid fields to update' }, { status: 400 });
    }

    let updatedExperience: any = null;
    if (Object.keys(updatePayload).length > 0) {
      const { data, error } = await svc
        .from('experiences')
        .update(updatePayload)
        .eq('id', body.id)
        .select('*')
        .single();
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      updatedExperience = data;
    }

    if (body.config) {
      await svc.from('experience_configs').upsert({
        experience_id: body.id,
        config: body.config,
      });
    }

    return NextResponse.json({ success: true, experience: updatedExperience });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAuth(req, ['super_admin', 'admin']);
  if (guard.error) return guard.error;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const svc = getRouteClient(guard.supabaseAccessToken);
    if (!svc) return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
    if (!id) return NextResponse.json({ success: false, error: 'id required' }, { status: 400 });

    const access = await verifyExperienceAccess(guard.userId, id, guard.role, 'delete');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { error } = await svc.from('experiences').delete().eq('id', id);
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'failed' }, { status: 500 });
  }
}
