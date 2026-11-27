export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { portfolioProjects } from '@/data/portfolio';

function mapDbPortfolioItem(row: any) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    division: row.division === 'xr_world' ? 'xr-world' : row.division || 'studio',
    serviceId: row.service_slug || 'still-renders',
    category: row.category || 'exterior',
    categoryLabel: row.category_label || row.category || 'Architectural CGI',
    featuredImage: row.cover_image_url || '/images/viztr/hero-monolith.png',
    galleryImages: Array.isArray(row.gallery_urls) ? row.gallery_urls : [],
    client: row.client_name || 'Private Client',
    architect: row.architect_name || 'VizTR Studio',
    location: row.location || '',
    year: row.year ? String(row.year) : '2026',
    area: row.area || '',
    impactMetric: row.impact_metric || '',
    shortDescription: row.summary || '',
    longDescription: row.description || row.summary || '',
    challenge: row.challenge || '',
    solution: row.solution || '',
    deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    featured: Boolean(row.is_featured),
    published: row.status === 'published',
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const division = searchParams.get('division');
  const service = searchParams.get('service');
  const category = searchParams.get('category');
  const featured = searchParams.get('featured');
  const q = searchParams.get('q')?.trim().toLowerCase();

  let items = portfolioProjects.map((p) => ({ ...p, published: true }));
  let source: 'supabase' | 'catalog' = 'catalog';

  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('portfolio_items')
        .select('*')
        .eq('status', 'published')
        .order('sort_order', { ascending: true })
        .limit(100);

      if (!error && Array.isArray(data) && data.length > 0) {
        items = data.map(mapDbPortfolioItem);
        source = 'supabase';
      }
    } catch {
      // Fall back to canonical static catalog
    }
  }

  let filtered = items;
  if (division && division !== 'all') {
    const normalized = division === 'xr_world' ? 'xr-world' : division;
    filtered = filtered.filter((item) => item.division === normalized);
  }
  if (service && service !== 'all') {
    filtered = filtered.filter(
      (item) => item.serviceId === service || item.secondaryServiceIds?.includes(service as any)
    );
  }
  if (category && category !== 'all') {
    filtered = filtered.filter((item) => item.category === category);
  }
  if (featured === 'true') {
    filtered = filtered.filter((item) => item.featured);
  }
  if (q) {
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return NextResponse.json({
    success: true,
    source,
    count: filtered.length,
    items: filtered,
  });
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:portfolio:create', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin', 'editor']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Supabase is required to persist new portfolio items' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const title = sanitizeString(body?.title, 200);
    if (!title) {
      return NextResponse.json({ success: false, error: 'Title is required' }, { status: 400 });
    }

    const slug =
      sanitizeString(body?.slug, 120) ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const { data, error } = await getSupabaseAdmin()
      .from('portfolio_items')
      .insert({
        slug,
        title,
        division: body?.division === 'xr-world' || body?.division === 'xr_world' ? 'xr_world' : 'studio',
        service_slug: sanitizeString(body?.serviceId || body?.service_slug, 80) || 'still-renders',
        category: sanitizeString(body?.category, 60) || 'exterior',
        category_label: sanitizeString(body?.categoryLabel, 80) || 'Still Renders',
        cover_image_url: sanitizeString(body?.featuredImage || body?.coverImageUrl, 1024) || '/images/viztr/hero-monolith.png',
        gallery_urls: Array.isArray(body?.galleryImages) ? body.galleryImages.slice(0, 20) : [],
        client_name: sanitizeString(body?.client, 160) || null,
        location: sanitizeString(body?.location, 160) || null,
        summary: sanitizeString(body?.shortDescription || body?.summary, 1000) || null,
        description: sanitizeString(body?.longDescription || body?.description, 5000) || null,
        deliverables: Array.isArray(body?.deliverables) ? body.deliverables.slice(0, 20) : [],
        tags: Array.isArray(body?.tags) ? body.tags.slice(0, 20) : [],
        is_featured: Boolean(body?.featured),
        status: body?.status === 'published' ? 'published' : 'draft',
      })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: 'Failed to create portfolio item' }, { status: 500 });
    }

    return NextResponse.json({ success: true, item: mapDbPortfolioItem(data) }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}
