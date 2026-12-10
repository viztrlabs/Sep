export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getClientActiveBundle } from '@/lib/spatial/project-registry';

/**
 * Public read endpoint used by `/client-view/[accessCode]` to display
 * interactive launch buttons for all ticked services in the project's active Spatial Bundle.
 */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code');
    const slug = req.nextUrl.searchParams.get('slug');
    const bundle = await getClientActiveBundle({ code, slug });

    return NextResponse.json(
      {
        success: true,
        bundle,
      },
      {
        headers: {
          'Cache-Control': 'no-store, must-revalidate',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to load client spatial bundle.',
      },
      { status: 500 }
    );
  }
}
