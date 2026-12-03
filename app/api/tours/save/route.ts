import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

const PresenterSchema = z.object({
  name: z.string().max(120),
  title: z.string().max(160),
  phone: z.string().max(60),
  email: z.string().max(160),
  avatarUrl: z.string().max(500).optional(),
});

const FloorRingSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  x: z.number(),
  y: z.number(),
  z: z.number(),
  targetRoomId: z.string().min(1),
  label: z.string().max(160),
});

const MattertagSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  x: z.number(),
  y: z.number(),
  z: z.number(),
  title: z.string().max(160),
  description: z.string().max(1000),
  mediaUrl: z.string().max(500).optional(),
  linkUrl: z.string().max(500).optional(),
});

const MeasurementSchema = z.object({
  id: z.string().min(1),
  roomId: z.string().min(1),
  start: z.tuple([z.number(), z.number(), z.number()]),
  end: z.tuple([z.number(), z.number(), z.number()]),
  distanceMeters: z.number(),
});

const SaveTourSchema = z.object({
  tourId: z.string().min(1).max(120),
  title: z.string().max(200).optional(),
  published: z.boolean().optional(),
  scenes: z.array(z.any()).max(500),
  tourSettings: z.record(z.any()).optional(),
  presenter: PresenterSchema.optional(),
  floorRings: z.array(FloorRingSchema).max(500).optional(),
  mattertags: z.array(MattertagSchema).max(500).optional(),
  measurements: z.array(MeasurementSchema).max(500).optional(),
});

function sanitizeScenes(scenes: Array<Record<string, unknown>>) {
  return scenes.map((s) => {
    const url = typeof s.url === 'string' && s.url.startsWith('data:image/') ? '' : s.url;
    const thumbnailUrl =
      typeof s.thumbnailUrl === 'string' && s.thumbnailUrl.startsWith('data:image/')
        ? ''
        : s.thumbnailUrl;
    return { ...s, url, thumbnailUrl };
  });
}

export async function POST(request: NextRequest) {
  try {
    const raw = await request.json();
    const parsed = SaveTourSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid tour save payload' },
        { status: 400 }
      );
    }

    const safeId = parsed.data.tourId.replace(/[^a-zA-Z0-9._-]/g, '_');
    const cleanScenes = sanitizeScenes(parsed.data.scenes);
    const savedAt = new Date().toISOString();

    const payload = {
      id: safeId,
      title: parsed.data.title || safeId,
      published: Boolean(parsed.data.published),
      scenes: cleanScenes,
      tourSettings: parsed.data.tourSettings || {},
      presenter: parsed.data.presenter,
      floorRings: parsed.data.floorRings || [],
      mattertags: parsed.data.mattertags || [],
      measurements: parsed.data.measurements || [],
      updatedAt: savedAt,
    };

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        try {
          await db.from('virtual_tours').upsert(
            {
              id: safeId,
              title: payload.title,
              data: payload,
              updated_at: savedAt,
            },
            { onConflict: 'id' }
          );
        } catch {
          // Non-fatal fallback to local JSON store
        }
      }
    }

    const toursDir = path.join(process.cwd(), '.data', 'tours');
    await fs.mkdir(toursDir, { recursive: true });
    await fs.writeFile(
      path.join(toursDir, `${safeId}.json`),
      JSON.stringify(payload, null, 2),
      'utf8'
    );

    return NextResponse.json({
      success: true,
      tourId: safeId,
      published: payload.published,
      publicUrl: `/virtual-tour/${safeId}`,
      savedAt,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to save tour' },
      { status: 500 }
    );
  }
}
