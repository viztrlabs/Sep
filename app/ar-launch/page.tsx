import { Suspense } from 'react';
import { redirect, RedirectType } from 'next/navigation';
import { resolveLiveServiceBySlug } from '@/lib/spatial/project-registry';
import PageClient from './PageClient';

export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; code?: string }>;
}) {
  const sp = await searchParams;
  const slug = sp?.slug?.trim();

  if (slug) {
    const resolved = await resolveLiveServiceBySlug('tabletop_ar', slug, sp?.code || null);
    if (
      resolved &&
      !resolved.locked &&
      (resolved.release.isBundleRelease || /\.(html|htm)$/i.test(resolved.release.entryFile))
    ) {
      redirect(resolved.entryUrl, RedirectType.replace);
    }
  }

  return (
    <Suspense fallback={null}>
      <PageClient />
    </Suspense>
  );
}
