export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync, requireAdmin } from '@/lib/api-guard';
import { getSuperAdminTelemetrySummary } from '@/lib/xr/telemetry-store';

/**
 * GET /api/admin/telemetry
 * Admin / Super Admin aggregated showcase views, dwell durations, Mobile AR/VR QR scan metrics,
 * and CDN Cache-Control / CORS verification metadata.
 */
export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'admin:telemetry:get', 60, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  try {
    const summary = await getSuperAdminTelemetrySummary();
    return NextResponse.json({
      success: true,
      data: summary,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to load telemetry summary',
      },
      { status: 500 }
    );
  }
}
