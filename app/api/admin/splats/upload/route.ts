import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  IMMUTABLE_CACHE_CONTROL_HTTP,
  SUPABASE_ASSETS_BUCKET,
  SUPABASE_IMMUTABLE_CACHE_CONTROL,
} from '@/lib/storage/cdn-headers';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export const dynamic = 'force-dynamic';

const ALLOWED_EXTS = new Set(['spz', 'ply', 'splat', 'sog', 'glb', 'gltf']);

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Missing file' }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = safeName.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported format. Allowed: .spz, .ply, .splat, .sog, .glb' },
        { status: 400 }
      );
    }

    const storagePath = `splats/${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    // Prefer Supabase Storage `viztr-assets/splats/`
    if (isSupabaseAdminConfigured()) {
      try {
        const db = getSupabaseAdmin();
        const { error } = await db.storage
          .from(SUPABASE_ASSETS_BUCKET)
          .upload(storagePath, buffer, {
            contentType: file.type || 'application/octet-stream',
            cacheControl: SUPABASE_IMMUTABLE_CACHE_CONTROL,
            upsert: true,
          });
        if (!error) {
          const { data: pub } = db.storage.from(SUPABASE_ASSETS_BUCKET).getPublicUrl(storagePath);
          if (pub?.publicUrl) {
            return NextResponse.json(
              {
                success: true,
                url: enforceHttpsAssetUrl(pub.publicUrl),
                storage: 'supabase',
                fileName: safeName,
                cacheControl: IMMUTABLE_CACHE_CONTROL_HTTP,
              },
              { status: 201 }
            );
          }
        }
      } catch {
        // Fallback to local public/uploads/splats
      }
    }

    const localDir = path.join(process.cwd(), 'public', 'uploads', 'splats');
    await fs.mkdir(localDir, { recursive: true });
    const localName = `${Date.now()}-${safeName}`;
    await fs.writeFile(path.join(localDir, localName), buffer);

    return NextResponse.json(
      {
        success: true,
        url: `/uploads/splats/${localName}`,
        storage: 'local',
        fileName: safeName,
        cacheControl: IMMUTABLE_CACHE_CONTROL_HTTP,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
