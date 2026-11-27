export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { portfolioProjects } from '@/data/portfolio';

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  const cleanSlug = sanitizeString(slug, 160);

  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('portfolio_items')
        .select('*')
        .or(`slug.eq.${cleanSlug},id.eq.${cleanSlug}`)
        .eq('status', 'published')
        .maybeSingle();

      if (!error && data) {
        return NextResponse.json({ success: true, source: 'supabase', item: data });
      }
    } catch {
      // Fall back to canonical catalog
    }
  }

  const fallback = portfolioProjects.find((p) => p.slug === cleanSlug || p.id === cleanSlug);
  if (!fallback) {
    return NextResponse.json({ success: false, error: 'Portfolio project not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, source: 'catalog', item: fallback });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const rateLimited = enforceRateLimit(req, 'admin:portfolio:update', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin', 'editor']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  try {
    const { slug } = await context.params;
    const body = await req.json();
    const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.title !== undefined) updatePayload.title = sanitizeString(body.title, 200);
    if (body.summary !== undefined) updatePayload.summary = sanitizeString(body.summary, 1000);
    if (body.description !== undefined) updatePayload.description = sanitizeString(body.description, 5000);
    if (body.status === 'published' || body.status === 'draft' || body.status === 'archived') {
      updatePayload.status = body.status;
    }
    if (body.is_featured !== undefined || body.featured !== undefined) {
      updatePayload.is_featured = Boolean(body.is_featured ?? body.featured);
    }

    const { data, error } = await getSupabaseAdmin()
      .from('portfolio_items')
      .update(updatePayload)
      .or(`slug.eq.${slug},id.eq.${slug}`)
      .select('*')
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ success: false, error: 'Portfolio item not found or update failed' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item: data });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const rateLimited = enforceRateLimit(req, 'admin:portfolio:delete', 20, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  const { slug } = await context.params;
  const { error } = await getSupabaseAdmin()
    .from('portfolio_items')
    .delete()
    .or(`slug.eq.${slug},id.eq.${slug}`);

  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to delete portfolio item' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
