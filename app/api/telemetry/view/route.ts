export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimitAsync, sanitizeString } from '@/lib/api-guard';
import {
  recordShowcaseEvent,
  type TelemetryQrFormat,
  type TelemetryServiceType,
} from '@/lib/xr/telemetry-store';

const viewPayloadSchema = z.object({
  event: z.enum(['VIEW', 'QR_SCAN']).optional().default('VIEW'),
  slug: z.string().min(1).max(120),
  serviceType: z.enum(['WEBXR', 'AR', 'VR', 'TOUR', 'SPLAT']).optional().default('WEBXR'),
  sessionId: z.string().max(128).optional(),
  referrer: z.string().max(500).optional(),
  route: z.string().max(240).optional(),
  format: z.enum(['WEBAR', 'VR']).optional(),
});

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'telemetry:view', 120, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const raw = await req.text();
    if (!raw || raw.length > 16_384) {
      return NextResponse.json(
        { success: false, error: 'Telemetry payload empty or exceeds 16 KB' },
        { status: 400 }
      );
    }

    const parsedJson = JSON.parse(raw);
    const parsed = viewPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid telemetry payload' },
        { status: 400 }
      );
    }

    const slug = sanitizeString(parsed.data.slug, 120).replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!slug) {
      return NextResponse.json({ success: false, error: 'Valid slug is required' }, { status: 400 });
    }

    const serviceType = parsed.data.serviceType as TelemetryServiceType;
    const sessionId =
      sanitizeString(parsed.data.sessionId, 128) ||
      `anon_${Date.now().toString(36)}`;
    const referrer = sanitizeString(parsed.data.referrer, 500) || undefined;
    const route = sanitizeString(parsed.data.route, 240) || undefined;
    const format: TelemetryQrFormat | undefined =
      parsed.data.event === 'QR_SCAN'
        ? parsed.data.format || (serviceType === 'VR' ? 'VR' : 'WEBAR')
        : undefined;

    const result = await recordShowcaseEvent({
      event: parsed.data.event,
      slug,
      serviceType,
      sessionId,
      referrer,
      route,
      format,
    });

    return NextResponse.json(
      {
        success: true,
        eventId: result.entry.id,
        event: result.entry.event,
        slug: result.entry.slug,
        serviceType: result.entry.serviceType,
        views: result.viewsForSlug,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid telemetry JSON payload' },
      { status: 400 }
    );
  }
}
