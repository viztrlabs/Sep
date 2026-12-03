import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export interface TourFleetItem {
  id: string;
  title: string;
  slug: string;
  scenesCount: number;
  hotspotsCount: number;
  presenter: string;
  createdAt: string;
  published: boolean;
  source: 'local' | 'supabase';
}

async function readLocalTours(): Promise<TourFleetItem[]> {
  const toursDir = path.join(process.cwd(), '.data', 'tours');
  let entries: string[] = [];
  try {
    entries = await fs.readdir(toursDir);
  } catch {
    return [];
  }

  const items: TourFleetItem[] = [];
  for (const file of entries) {
    if (!file.endsWith('.json')) continue;
    const fullPath = path.join(toursDir, file);
    try {
      const [raw, stat] = await Promise.all([fs.readFile(fullPath, 'utf8'), fs.stat(fullPath)]);
      const parsed = JSON.parse(raw) as Record<string, any>;
      const slug = String(parsed.id || file.replace(/\.json$/i, ''));
      const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
      const sceneHotspots = scenes.reduce(
        (sum: number, s: any) => sum + (Array.isArray(s?.hotspots) ? s.hotspots.length : 0),
        0
      );
      const mattertagsCount = Array.isArray(parsed.mattertags) ? parsed.mattertags.length : 0;
      const presenterName =
        typeof parsed.presenter?.name === 'string' && parsed.presenter.name.trim()
          ? parsed.presenter.name.trim()
          : 'VizTR Studio';

      items.push({
        id: slug,
        title: String(parsed.title || parsed.tourSettings?.name || slug),
        slug,
        scenesCount: scenes.length,
        hotspotsCount: sceneHotspots + mattertagsCount,
        presenter: presenterName,
        createdAt: String(parsed.createdAt || parsed.updatedAt || stat.mtime.toISOString()),
        published: Boolean(parsed.published),
        source: 'local',
      });
    } catch {
      // Skip malformed local JSON
    }
  }
  return items;
}

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  try {
    const localTours = await readLocalTours();
    const bySlug = new Map<string, TourFleetItem>();
    for (const item of localTours) {
      bySlug.set(item.slug.toLowerCase(), item);
    }

    if (isSupabaseAdminConfigured()) {
      try {
        const db = getSupabaseAdmin();
        const { data, error } = await db
          .from('tours')
          .select('id, title, slug, scene_count, is_live, created_at')
          .order('created_at', { ascending: false })
          .limit(50);

        if (!error && Array.isArray(data)) {
          for (const row of data) {
            const slug = String(row.slug || row.id);
            if (!bySlug.has(slug.toLowerCase())) {
              bySlug.set(slug.toLowerCase(), {
                id: String(row.id),
                title: String(row.title || slug),
                slug,
                scenesCount: Number(row.scene_count ?? 1),
                hotspotsCount: 0,
                presenter: 'VizTR Studio',
                createdAt: String(row.created_at || new Date().toISOString()),
                published: Boolean(row.is_live),
                source: 'supabase',
              });
            }
          }
        }
      } catch {
        // Non-fatal; local tours still returned
      }
    }

    const tours = Array.from(bySlug.values()).sort((a, b) => {
      if (a.source !== b.source) return a.source === 'local' ? -1 : 1;
      if (a.published !== b.published) return a.published ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json({ success: true, tours });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load tour fleet';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
