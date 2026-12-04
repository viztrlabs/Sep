import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { SPATIAL_SERVICES } from '@/lib/xr/services-registry';
import { listSplatRecords } from '@/lib/xr/splat-fleet-store';
import {
  buildDefaultCanonicalFleet,
  type SpatialFleetEntry,
} from '@/lib/xr/universal-state';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export const dynamic = 'force-dynamic';

async function listPublishedLocalTours(): Promise<SpatialFleetEntry[]> {
  const toursDir = path.join(process.cwd(), '.data', 'tours');
  let files: string[] = [];
  try {
    files = await fs.readdir(toursDir);
  } catch {
    return [];
  }

  const results: SpatialFleetEntry[] = [];
  for (const file of files) {
    if (!file.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(toursDir, file), 'utf8');
      const parsed = JSON.parse(raw) as Record<string, any>;
      if (parsed.published === false) continue;

      const slug = String(parsed.id || file.replace(/\.json$/i, ''));
      const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
      const firstThumb =
        scenes[0]?.thumbnailUrl || scenes[0]?.url || '/images/viztr/xr-virtual-tour.jpg';

      results.push({
        id: `tour-${slug}`,
        slug,
        title: String(parsed.title || slug),
        subtitle: `${scenes.length || 1} Panoramic Stations · ${String(
          parsed.presenter?.name || 'VizTR Studio'
        )}`,
        defaultService: 'TOUR',
        categoryLabel: 'Tour Showcase Fleet',
        thumbnailUrl: String(firstThumb),
        metrics: `${scenes.length || 1} 16K Nodes · 650ms Dolly Transitions`,
        hardwareSupport: ['Desktop', 'Mobile Gyro', 'VR Browser'],
        models: {
          panoramaTourSlug: slug,
        },
        source: 'tour-fleet',
      });
    } catch {
      // Skip malformed JSON
    }
  }
  return results;
}

export async function GET() {
  try {
    const [splatRecords, tourEntries] = await Promise.all([
      listSplatRecords(),
      listPublishedLocalTours(),
    ]);

    const splatEntries: SpatialFleetEntry[] = splatRecords.map((rec) => ({
      id: rec.id,
      slug: rec.slug,
      title: rec.title,
      subtitle: `SparkJS 2.0 · .${rec.format.toUpperCase()} Radiance Field`,
      defaultService: 'SPLAT',
      categoryLabel: 'Splat Fleet',
      thumbnailUrl: '/images/viztr/xr-vizsplat.jpg',
      metrics: `60 FPS WebGL2 · Scale ${rec.scale}x · ${rec.format.toUpperCase()}`,
      hardwareSupport: ['Desktop WebGL2', 'iOS Safari', 'Quest 3'],
      models: {
        splatUrl: rec.splatUrl,
        colliderMeshUrl: rec.colliderUrl,
        panoramaTourSlug: 'obsidian-pavilion-tour',
      },
      source: 'splat-fleet',
    }));

    const canonicalEntries = buildDefaultCanonicalFleet();
    const seenSlugs = new Set<string>();
    const fleet: SpatialFleetEntry[] = [];

    for (const item of [...canonicalEntries, ...splatEntries, ...tourEntries]) {
      const key = item.slug.toLowerCase();
      if (seenSlugs.has(key)) continue;
      seenSlugs.add(key);
      fleet.push({
        ...item,
        thumbnailUrl: enforceHttpsAssetUrl(item.thumbnailUrl) || '/images/viztr/hero-pavilion.jpg',
        models: {
          ...item.models,
          glbUrl: item.models.glbUrl ? enforceHttpsAssetUrl(item.models.glbUrl) || undefined : undefined,
          usdzUrl: item.models.usdzUrl ? enforceHttpsAssetUrl(item.models.usdzUrl) || undefined : undefined,
          splatUrl: item.models.splatUrl ? enforceHttpsAssetUrl(item.models.splatUrl) || undefined : undefined,
          colliderMeshUrl: item.models.colliderMeshUrl
            ? enforceHttpsAssetUrl(item.models.colliderMeshUrl) || undefined
            : undefined,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        services: SPATIAL_SERVICES,
        fleet,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        services: SPATIAL_SERVICES,
        fleet: buildDefaultCanonicalFleet(),
        error: err instanceof Error ? err.message : 'Failed to hydrate fleet',
      },
      { status: 200 }
    );
  }
}
