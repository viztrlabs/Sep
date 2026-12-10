import React from 'react';
import { redirect, RedirectType } from 'next/navigation';
import { resolveLiveServiceBySlug } from '@/lib/spatial/project-registry';
import CanonicalSpatialServiceStage from '@/components/xr-world/CanonicalSpatialServiceStage';

export const dynamic = 'force-dynamic';

export default async function CanonicalVirtualRealityProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const resolved = await resolveLiveServiceBySlug('virtual_reality', slug, sp?.code || null);
  if (
    resolved &&
    !resolved.locked &&
    (resolved.release.isBundleRelease || /\.(html|htm)$/i.test(resolved.release.entryFile))
  ) {
    redirect(resolved.entryUrl, RedirectType.replace);
  }

  return <CanonicalSpatialServiceStage serviceType="virtual_reality" slug={slug} />;
}
