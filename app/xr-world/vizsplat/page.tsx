import { redirect, RedirectType } from 'next/navigation';
import { resolveLiveBundleServiceBySlug } from '@/lib/spatial/project-registry';

export const dynamic = 'force-dynamic';

/**
 * Public VizSplat Showcase Entry (`/xr-world/vizsplat`).
 * Routes directly to the hosted VizSplat Pano2VR / Gaussian Splatting showcase
 * for the flagship project when live, or falls back to `/xr-world/splat-showcase`.
 * Never routes to any standalone editor.
 */
export default async function VizSplatShowcaseRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; code?: string }>;
}) {
  const sp = await searchParams;
  const targetSlug = (sp?.slug || 'azure-sky-villa').trim() || 'azure-sky-villa';
  const providedCode = typeof sp?.code === 'string' ? sp.code : null;

  const resolved = await resolveLiveBundleServiceBySlug('vizsplat', targetSlug, providedCode);
  if (resolved && !resolved.locked && resolved.redirectUrl) {
    redirect(resolved.redirectUrl, RedirectType.replace);
  }

  redirect('/xr-world/splat-showcase', RedirectType.replace);
}
