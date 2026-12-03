import { NextRequest, NextResponse } from 'next/server';
import { getSplatBySlug } from '@/lib/xr/splat-fleet-store';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  let featureEnabled = true;
  if (isSupabaseAdminConfigured()) {
    try {
      const { data } = await getSupabaseAdmin()
        .from('feature_toggles')
        .select('enabled')
        .eq('key', 'ENABLE_GAUSSIAN_SPLAT')
        .maybeSingle();
      if (data && typeof data.enabled === 'boolean') {
        featureEnabled = data.enabled;
      }
    } catch {
      // Default to enabled if feature_toggles unavailable
    }
  }

  const record = await getSplatBySlug(slug);
  if (!record) {
    return NextResponse.json(
      {
        success: true,
        data: {
          slug,
          title: slug
            .split('-')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' '),
          splatUrl: 'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat',
          scale: 1,
          presenter: { name: 'VizTR Studio', title: 'Spatial 3D Twin' },
          featureEnabled,
        },
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        ...record,
        presenter: { name: 'VizTR Studio', title: 'Spatial 3D Twin' },
        featureEnabled,
      },
    },
    { status: 200 }
  );
}
