export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/services/client';
import { getCanonicalExperienceBySlug } from '@/lib/xr/service-viewers';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const cleanSlug = String(slug || '').trim().toLowerCase();
    if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) {
      return NextResponse.json({ success: false, error: 'Invalid experience slug' }, { status: 400 });
    }

    const svc = getServiceClient();
    if (svc) {
      const { data: experience, error } = await svc
        .from('experiences')
        .select('*')
        .eq('slug', cleanSlug)
        .eq('status', 'published')
        .maybeSingle();

      if (!error && experience) {
        const { data: config } = await svc
          .from('experience_configs')
          .select('*')
          .eq('experience_id', experience.id)
          .maybeSingle();

        return NextResponse.json({
          success: true,
          source: 'supabase',
          experience,
          config: config || { config: experience.metadata?.config || {} },
        });
      }
    }

    // Fallback to curated canonical published showcase experiences
    const canonical = getCanonicalExperienceBySlug(cleanSlug);
    if (canonical) {
      return NextResponse.json({
        success: true,
        source: 'canonical',
        experience: {
          id: canonical.id,
          slug: canonical.slug,
          title: canonical.title,
          description: canonical.description,
          status: canonical.status,
          published_at: canonical.published_at,
          service_slug: canonical.serviceSlug,
          metadata: {
            serviceSlug: canonical.serviceSlug,
            projectName: canonical.projectName,
            clientName: canonical.clientName,
            location: canonical.location,
            heroImage: canonical.heroImage,
            specs: canonical.specs,
          },
        },
        config: { config: canonical.config },
      });
    }

    return NextResponse.json({ success: false, error: 'Experience not found' }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load experience' }, { status: 500 });
  }
}
