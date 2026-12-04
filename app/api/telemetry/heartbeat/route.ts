export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimitAsync, sanitizeString } from '@/lib/api-guard';
import {
  recordSessionHeartbeat,
  type TelemetryServiceType,
} from '@/lib/xr/telemetry-store';

const heartbeatSchema = z.object({
  sessionId: z.string().min(1).max(128),
  slug: z.string().min(1).max(120),
  serviceType: z.enum(['WEBXR', 'AR', 'VR', 'TOUR', 'SPLAT']).optional().default('WEBXR'),
  durationSeconds: z.number().finite().min(0).max(86_400),
  deltaSeconds: z.number().finite().min(0).max(3_600).optional(),
  route: z.string().max(240).optional(),
});

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'telemetry:heartbeat', 180, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const raw = await req.text();
    if (!raw || raw.length > 16_384) {
      return NextResponse.json(
        { success: false, error: 'Heartbeat payload empty or exceeds 16 KB' },
        { status: 400 }
      );
    }

    const parsedJson = JSON.parse(raw);
    const parsed = heartbeatSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid heartbeat payload' },
        { status: 400 }
      );
    }

    const sessionId = sanitizeString(parsed.data.sessionId, 128);
    const slug = sanitizeString(parsed.data.slug, 120).replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!sessionId || !slug) {
      return NextResponse.json(
        { success: false, error: 'Valid sessionId and slug are required' },
        { status: 400 }
      );
    }

    const { session } = await recordSessionHeartbeat({
      sessionId,
      slug,
      serviceType: parsed.data.serviceType as TelemetryServiceType,
      durationSeconds: parsed.data.durationSeconds,
      deltaSeconds: parsed.data.deltaSeconds,
      route: sanitizeString(parsed.data.route, 240) || undefined,
    });

    return NextResponse.json({
      success: true,
      sessionId: session.sessionId,
      slug: session.slug,
      durationSeconds: session.durationSeconds,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid heartbeat JSON payload' },
      { status: 400 }
    );
  }
}
