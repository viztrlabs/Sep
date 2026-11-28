export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getAdminServiceClient } from '@/lib/services/client';
import { enforceRateLimitAsync } from '@/lib/api-guard';
import { getCanonicalExperienceBySlug } from '@/lib/xr/service-viewers';
import { getXRLinkCookieName, verifyXRLinkSessionToken } from '@/lib/client-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const rateLimited = await enforceRateLimitAsync(req, 'experiences:public:get', 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const { slug } = await params;
    const cleanSlug = String(slug || '').trim().toLowerCase();
    if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) {
      return NextResponse.json({ success: false, error: 'Invalid experience slug' }, { status: 400 });
    }

    const svc = getAdminServiceClient('experiences:public-read');
    if (svc) {
      const { data: experience, error } = await svc
        .from('experiences')
        .select('*')
        .eq('slug', cleanSlug)
        .eq('status', 'published')
        .maybeSingle();

      if (!error && experience) {
        const cfg = (experience.config && typeof experience.config === 'object' ? experience.config : {}) as Record<string, any>;
        if (cfg.expiresAt && new Date(cfg.expiresAt).getTime() <= Date.now()) {
          return NextResponse.json({ success: false, error: 'Experience link expired', expired: true }, { status: 410 });
        }

        const isPasswordProtected = Boolean(cfg.passwordProtected) || experience.is_public === false;
        if (isPasswordProtected) {
          const cookieToken = req.cookies.get(getXRLinkCookieName(cleanSlug))?.value;
          const verified = verifyXRLinkSessionToken(cookieToken, cleanSlug);
          if (!verified) {
            return NextResponse.json({
              success: true,
              passwordRequired: true,
              source: 'supabase',
              experience: {
                id: experience.id,
                slug: experience.slug,
                title: experience.title,
                description: experience.description,
                status: experience.status,
                thumbnail_url: experience.thumbnail_url,
              },
            });
          }
        }

        const { accessPasswordHash: _hash, ...safeCfg } = cfg;
        const safeExperience = { ...experience, config: safeCfg };

        const { data: config } = await svc
          .from('experience_configs')
          .select('*')
          .eq('experience_id', experience.id)
          .maybeSingle();

        return NextResponse.json({
          success: true,
          passwordRequired: false,
          source: 'supabase',
          experience: safeExperience,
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
