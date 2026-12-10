import React from 'react';
import { notFound, redirect, RedirectType } from 'next/navigation';
import { resolveLiveServiceBySlug } from '@/lib/spatial/project-registry';
import CanonicalSpatialServiceStage from '@/components/xr-world/CanonicalSpatialServiceStage';

export const dynamic = 'force-dynamic';

export default async function CanonicalVizSplatProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { slug } = await params;
  if (slug.trim().toLowerCase() === 'editor') {
    notFound();
  }
  const sp = await searchParams;

  const resolved = await resolveLiveServiceBySlug('vizsplat', slug, sp?.code || null);
  if (
    resolved &&
    !resolved.locked &&
    (resolved.release.isBundleRelease || /\.(html|htm)$/i.test(resolved.release.entryFile))
  ) {
    redirect(resolved.entryUrl, RedirectType.replace);
  }

  return <CanonicalSpatialServiceStage serviceType="vizsplat" slug={slug} />;
}
