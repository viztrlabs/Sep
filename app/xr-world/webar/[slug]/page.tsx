import React from 'react';
import CanonicalSpatialServiceStage from '@/components/xr-world/CanonicalSpatialServiceStage';

export const dynamic = 'force-dynamic';

export default async function WebArSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CanonicalSpatialServiceStage serviceType="tabletop_ar" slug={slug} />;
}
