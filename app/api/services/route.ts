export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { ALL_SERVICES } from '@/data/viztr-catalog';

export interface ServiceRecord {
  id: string;
  title: string;
  slug: string;
  category: 'studio' | 'xr-world';
  categoryLabel: 'Studio' | 'XR World';
  description: string;
  href: string;
  deliverables: string[];
  featured: boolean;
  status: 'active' | 'archived';
  heroImageUrl: string;
  badge?: string;
}

function getCanonicalServices(): ServiceRecord[] {
  return ALL_SERVICES.map((svc) => ({
    id: svc.id,
    title: svc.title,
    slug: svc.id,
    category: svc.division,
    categoryLabel: svc.division === 'studio' ? 'Studio' : 'XR World',
    description: svc.summary,
    href: svc.href,
    deliverables: svc.deliverables,
    featured: true,
    status: 'active',
    heroImageUrl: svc.image,
    badge: svc.eyebrow,
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const query = searchParams.get('q')?.trim().toLowerCase();

  let services = getCanonicalServices();
  let source: 'supabase' | 'catalog' = 'catalog';

  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('service_catalog')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        services = data.map((row: any) => ({
          id: row.slug,
          title: row.title,
          slug: row.slug,
          category: row.category === 'xr_world' ? 'xr-world' : 'studio',
          categoryLabel: row.category === 'xr_world' ? 'XR World' : 'Studio',
          description: row.summary || '',
          href: row.route_path || (row.category === 'xr_world' ? `/xr-world/${row.slug}` : `/studio/${row.slug}`),
          deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
          featured: true,
          status: row.is_active ? 'active' : 'archived',
          heroImageUrl: row.cover_image_url || '/images/viztr/hero-monolith.png',
          badge: row.subtitle || undefined,
        }));
        source = 'supabase';
      }
    } catch {
      // Fall back to canonical 7-service catalog
    }
  }

  let filtered = services;
  if (category && category !== 'ALL' && category !== 'all') {
    const normalized = category.toLowerCase().replace('_', '-');
    filtered = filtered.filter(
      (s) => s.category === normalized || s.categoryLabel.toLowerCase() === normalized
    );
  }
  if (query) {
    filtered = filtered.filter(
      (s) =>
        s.title.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query) ||
        s.slug.toLowerCase().includes(query)
    );
  }

  return NextResponse.json({
    success: true,
    source,
    categories: ['Studio', 'XR World'],
    count: filtered.length,
    services: filtered,
  });
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:services:write', 20, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const title = sanitizeString(body?.title, 160);
    const slug = sanitizeString(body?.slug, 80);
    if (!title || !slug) {
      return NextResponse.json({ success: false, error: 'title and slug are required' }, { status: 400 });
    }

    const category = body?.category === 'xr-world' || body?.category === 'xr_world' ? 'xr_world' : 'studio';
    const { data, error } = await getSupabaseAdmin()
      .from('service_catalog')
      .upsert(
        {
          slug,
          category,
          title,
          subtitle: sanitizeString(body?.badge || body?.subtitle, 160) || null,
          summary: sanitizeString(body?.description || body?.summary, 1000) || null,
          route_path: sanitizeString(body?.href || body?.route_path, 200) || `/${category === 'xr_world' ? 'xr-world' : 'studio'}/${slug}`,
          deliverables: Array.isArray(body?.deliverables) ? body.deliverables : [],
          cover_image_url: sanitizeString(body?.heroImageUrl, 1024) || null,
          is_active: body?.status !== 'archived',
        },
        { onConflict: 'slug' }
      )
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: 'Failed to save service' }, { status: 500 });
    }

    return NextResponse.json({ success: true, service: data }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:services:delete', 20, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const slug = sanitizeString(searchParams.get('id') || searchParams.get('slug'), 80);
  if (!slug) {
    return NextResponse.json({ success: false, error: 'Service id or slug required' }, { status: 400 });
  }

  const { error } = await getSupabaseAdmin().from('service_catalog').delete().eq('slug', slug);
  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to delete service' }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: `Service ${slug} removed` });
}
