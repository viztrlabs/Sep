import type { Metadata } from 'next';
import Link from 'next/link';
import SphrApp from '@/components/SphrApp';
import { CANONICAL_SPHR_SPACES } from '@/lib/bootstrap';
import { createClient } from '@/lib/supabase/server';
import { getServiceClient } from '@/lib/services/client';
import {
  findLocalPublishedExperienceBySlug,
  findLocalPublishedSphrSpaceBySlug,
} from '@/lib/backend/local-workspace-store';
import {
  CANONICAL_EXPERIENCES,
  getCanonicalExperienceBySlug,
} from '@/lib/xr/service-viewers';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ embed?: string }>;
}

async function resolvePublicExperience(slug: string) {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) return null;

  // 1. Fetch experience config from Supabase Server Component client
  const supabase = await createClient();
  if (supabase) {
    const { data: experience } = await supabase
      .from('experiences')
      .select('*')
      .eq('slug', cleanSlug)
      .single();

    if (experience) {
      const { data: configRow } = await supabase
        .from('experience_configs')
        .select('*')
        .eq('experience_id', experience.id)
        .maybeSingle();

      const rawConfig =
        (configRow?.config as Record<string, unknown>) ||
        (configRow?.scene_config as Record<string, unknown>) ||
        (experience.config as Record<string, unknown>) ||
        (experience.metadata?.sphr as Record<string, unknown>) ||
        (experience.metadata?.config as Record<string, unknown>) ||
        {};
      return {
        source: 'supabase' as const,
        experience,
        config: rawConfig,
      };
    }
  }

  // Fallback to service role client if anon has RLS restrictions
  const svc = getServiceClient();
  if (svc) {
    const { data: experience, error } = await svc
      .from('experiences')
      .select('*')
      .eq('slug', cleanSlug)
      .eq('status', 'published')
      .maybeSingle();

    if (!error && experience) {
      const { data: configRow } = await svc
        .from('experience_configs')
        .select('*')
        .eq('experience_id', experience.id)
        .maybeSingle();

      return {
        source: 'supabase' as const,
        experience,
        config:
          (configRow?.config as Record<string, unknown>) ||
          (configRow?.scene_config as Record<string, unknown>) ||
          (experience.config as Record<string, unknown>) ||
          (experience.metadata?.sphr as Record<string, unknown>) ||
          (experience.metadata?.config as Record<string, unknown>) ||
          {},
      };
    }
  }

  // 2. Local published SPHR space (e.g. nordic-pavilion with salted SHA-256 passcode protection)
  const localSphrSpace = findLocalPublishedSphrSpaceBySlug(cleanSlug);
  if (localSphrSpace) {
    const cfg = localSphrSpace.config;
    const isPublished = cfg.space?.sharing?.isPublished !== false;
    return {
      source: 'canonical' as const,
      experience: {
        id: cfg.space.id || cleanSlug,
        slug: cleanSlug,
        title: cfg.space.title,
        description: 'SPHR unified architectural world model.',
        status: isPublished ? 'published' : 'draft',
        published_at: localSphrSpace.publishedAt || new Date().toISOString(),
        service_slug: 'webxr',
        metadata: {
          serviceSlug: 'webxr',
          projectName: cfg.space.title,
          location: 'Nordic Site',
          password_protected: Boolean(cfg.space?.sharing?.passwordProtected),
        },
      },
      config: cfg,
    };
  }

  // 3. Local published experience in workspace store
  const localPublished = findLocalPublishedExperienceBySlug(cleanSlug);
  if (localPublished) {
    const { experience: exp, project } = localPublished;
    return {
      source: 'canonical' as const,
      experience: {
        id: exp.id,
        slug: exp.slug,
        title: exp.title,
        description: project?.summary || 'Published VizTR interactive architectural experience.',
        status: exp.status,
        published_at: exp.publishHistory[0]?.publishedAt || exp.updatedAt,
        service_slug: exp.serviceKey,
        metadata: {
          serviceSlug: exp.serviceKey,
          projectName: project?.title || exp.title,
          clientName: project?.clientOrganization || 'VizTR Commission',
          location: project?.location || 'Global',
          heroImage: exp.thumbnailUrl || '/images/viztr/xr-webxr.jpg',
          specs: {
            engine: exp.engine,
            cameraPreset: exp.config.cameraPresetName,
            environment: exp.config.environmentPreset,
          },
        },
      },
      config: exp.config,
    };
  }

  // 3. Canonical XR World showcase experience
  const canonical = getCanonicalExperienceBySlug(cleanSlug);
  if (canonical) {
    return {
      source: 'canonical' as const,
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
      config: canonical.config,
    };
  }

  // 4. Canonical SPHR prebuilt space preset
  if (CANONICAL_SPHR_SPACES[cleanSlug]) {
    const sphr = CANONICAL_SPHR_SPACES[cleanSlug];
    return {
      source: 'canonical' as const,
      experience: {
        id: sphr.space.id,
        slug: sphr.space.id,
        title: sphr.space.title,
        description: 'SPHR unified architectural world model.',
        status: 'published',
        published_at: new Date().toISOString(),
        service_slug: 'webxr',
        metadata: {
          serviceSlug: 'webxr',
          projectName: sphr.space.title,
          location: 'Nordic Site',
        },
      },
      config: sphr,
    };
  }

  return null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolvePublicExperience(slug);
  if (!resolved) {
    return {
      title: 'Experience Not Found | VizTR XR World',
      description: 'Explore VizTR spatial architectural experiences across WebXR, WebAR, VR, Virtual Tour, and VizSplat.',
    };
  }
  return {
    title: `${resolved.experience.title} | VizTR Experience Dashboard`,
    description:
      resolved.experience.description ||
      'Interactive architectural visualization delivered via VizTR SPHR Experience Dashboard.',
  };
}

export default async function PublicExperienceSlugPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const isEmbed = resolvedSearch?.embed === 'true' || resolvedSearch?.embed === '1';
  const resolved = await resolvePublicExperience(slug);

  const sharingIsPublished = (
    resolved?.config as { space?: { sharing?: { isPublished?: boolean } } } | undefined
  )?.space?.sharing?.isPublished;
  const isUnpublishedDraft =
    resolved && (resolved.experience.status === 'draft' || sharingIsPublished === false);

  if (!resolved || isUnpublishedDraft) {
    return (
      <main className="min-h-screen bg-[#101316] text-[#F4F6F8] flex items-center justify-center px-6 py-16">
        <div className="max-w-lg w-full rounded-2xl bg-[#161A1E] border border-white/10 p-8 text-center space-y-5">
          <p className="text-xs font-mono text-[#63D7E8]">VizTR Experience Dashboard</p>
          <h1 className="text-2xl font-display font-semibold">
            {isUnpublishedDraft ? 'Space Currently Unpublished' : 'Experience Not Found'}
          </h1>
          <p className="text-sm text-neutral-400">
            {isUnpublishedDraft
              ? 'This spatial experience is currently saved as a private draft. Ask the project administrator to enable publishing in Share & Embed.'
              : 'This experience slug is either unpublished or does not exist. Explore one of our published SPHR XR World showcases below.'}
          </p>
          {!isEmbed && (
            <>
              <div className="grid gap-2 pt-2 text-left">
                {CANONICAL_EXPERIENCES.map((exp) => (
                  <Link
                    key={exp.slug}
                    href={`/experience/${exp.slug}`}
                    className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#63D7E8]/60 text-xs font-mono transition-colors"
                  >
                    <span className="truncate">{exp.title}</span>
                    <span className="text-[#63D7E8] shrink-0 ml-3">Launch SPHR</span>
                  </Link>
                ))}
              </div>
              <div className="pt-2">
                <Link href="/xr-world" className="text-xs font-mono text-neutral-400 hover:text-white">
                  Return to XR World Hub
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    );
  }

  // Mount SPHR Client Viewer as our Experience Dashboard
  return (
    <SphrApp
      config={resolved.config}
      experience={resolved.experience}
      embedMode={isEmbed}
    />
  );
}
