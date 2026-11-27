export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireAuth, sanitizeString } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface PageRecord {
  id: string;
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  status: 'published' | 'draft';
  sections: Array<{
    id: string;
    name: string;
    type: string;
    enabled: boolean;
    order: number;
  }>;
  lastUpdated: string;
  template: 'default' | 'studio' | 'portfolio' | 'landing';
}

const DEFAULT_PAGES: PageRecord[] = [
  {
    id: 'page_home',
    title: 'Home — VizTR Architectural Visualization & XR World',
    slug: '/',
    seoTitle: 'VizTR — Architectural Visualization Studio & XR World',
    seoDescription: '2 Categories, 7 Services: Still Renders, Walkthrough & Animation, WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat.',
    keywords: ['VizTR', 'Still Renders', 'Walkthrough & Animation', 'WebXR', 'WebAR', 'Virtual Reality', 'Virtual Tour', 'VizSplat'],
    status: 'published',
    sections: [
      { id: 'sec_hero', name: 'Obsidian Spatial Hero', type: 'hero', enabled: true, order: 1 },
      { id: 'sec_studio', name: 'Studio (2 Services)', type: 'studio', enabled: true, order: 2 },
      { id: 'sec_xr', name: 'XR World (5 Services)', type: 'xr', enabled: true, order: 3 },
      { id: 'sec_portfolio', name: 'Selected Commissions', type: 'portfolio', enabled: true, order: 4 },
    ],
    lastUpdated: new Date().toISOString(),
    template: 'default',
  },
  {
    id: 'page_studio',
    title: 'VizTR Studio — Still Renders & Architectural Walkthroughs',
    slug: '/studio',
    seoTitle: 'Studio | VizTR',
    seoDescription: 'Exterior & Interior Still Renders and Architectural Walkthrough & Animation crafted for global design leaders.',
    keywords: ['Still Renders', 'Architectural Walkthrough', 'Interior Renders', 'Exterior Renders'],
    status: 'published',
    sections: [
      { id: 'sec_studio_hero', name: 'Studio Overview', type: 'hero', enabled: true, order: 1 },
      { id: 'sec_studio_services', name: '2 Studio Services', type: 'services', enabled: true, order: 2 },
    ],
    lastUpdated: new Date().toISOString(),
    template: 'studio',
  },
  {
    id: 'page_xr_world',
    title: 'VizTR XR World — 5 Interactive Spatial Services',
    slug: '/xr-world',
    seoTitle: 'XR World | VizTR',
    seoDescription: 'Browser-native WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat Gaussian Splatting.',
    keywords: ['WebXR', 'WebAR', 'Virtual Reality', 'Virtual Tour', 'VizSplat'],
    status: 'published',
    sections: [
      { id: 'sec_xr_hero', name: 'XR World Hub', type: 'hero', enabled: true, order: 1 },
      { id: 'sec_xr_services', name: '5 XR World Services', type: 'services', enabled: true, order: 2 },
    ],
    lastUpdated: new Date().toISOString(),
    template: 'landing',
  },
  {
    id: 'page_portfolio',
    title: 'VizTR Portfolio Archive',
    slug: '/portfolio',
    seoTitle: 'Portfolio | VizTR',
    seoDescription: 'Explore architectural CGI, animated films, interactive WebXR/WebAR, 360° Virtual Tours, and VizSplat captures.',
    keywords: ['Architectural Portfolio', 'CGI Archive', 'XR Showcase'],
    status: 'published',
    sections: [
      { id: 'sec_port_grid', name: 'Filterable Project Vault', type: 'portfolio', enabled: true, order: 1 },
    ],
    lastUpdated: new Date().toISOString(),
    template: 'portfolio',
  },
];

function mapDbPage(row: any): PageRecord {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    seoTitle: row.seo_title || row.title,
    seoDescription: row.seo_description || '',
    keywords: Array.isArray(row.seo_keywords) ? row.seo_keywords : [],
    status: row.status === 'published' ? 'published' : 'draft',
    sections: Array.isArray(row.cms_sections)
      ? row.cms_sections
          .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map((s: any) => ({
            id: s.id,
            name: s.heading || s.section_key,
            type: s.section_type || 'content',
            enabled: s.is_visible !== false,
            order: s.sort_order ?? 0,
          }))
      : [],
    lastUpdated: row.updated_at || new Date().toISOString(),
    template: (row.template as PageRecord['template']) || 'default',
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');
  const query = searchParams.get('q')?.trim().toLowerCase();

  let pages = DEFAULT_PAGES;
  let source: 'supabase' | 'default' = 'default';

  if (isSupabaseAdminConfigured()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from('cms_pages')
        .select('*, cms_sections(*)')
        .eq('status', 'published')
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        pages = data.map(mapDbPage);
        source = 'supabase';
      }
    } catch {
      // Fallback to canonical default pages
    }
  }

  if (slug) {
    const page = pages.find((p) => p.slug === slug);
    if (!page) {
      return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, source, page });
  }

  let filtered = pages;
  if (query) {
    filtered = filtered.filter(
      (p) =>
        p.title.toLowerCase().includes(query) ||
        p.slug.toLowerCase().includes(query) ||
        p.seoTitle.toLowerCase().includes(query)
    );
  }

  return NextResponse.json({ success: true, source, count: filtered.length, pages: filtered });
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:cms:write', 30, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin', 'editor']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const title = sanitizeString(body?.title, 200);
    const slug = sanitizeString(body?.slug, 160);
    if (!title || !slug) {
      return NextResponse.json({ success: false, error: 'title and slug are required' }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from('cms_pages')
      .upsert(
        {
          slug,
          title,
          seo_title: sanitizeString(body?.seoTitle, 200) || title,
          seo_description: sanitizeString(body?.seoDescription, 500) || null,
          seo_keywords: Array.isArray(body?.keywords) ? body.keywords.slice(0, 20) : [],
          status: body?.status === 'published' ? 'published' : 'draft',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'slug' }
      )
      .select('*, cms_sections(*)')
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: 'Failed to save CMS page' }, { status: 500 });
    }

    return NextResponse.json({ success: true, page: mapDbPage(data) }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request payload' }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:cms:delete', 20, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const id = sanitizeString(searchParams.get('id'), 128);
  if (!id) {
    return NextResponse.json({ success: false, error: 'Page ID is required' }, { status: 400 });
  }

  const { error } = await getSupabaseAdmin().from('cms_pages').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to delete CMS page' }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: `Page ${id} removed successfully` });
}
