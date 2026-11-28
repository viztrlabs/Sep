import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createZip, ZipEntry } from '@/lib/zipStore';
import { enforceRateLimitAsync, requireStaff } from '@/lib/api-guard';

// GET /api/tour/export — produce a self-hostable ZIP of the tour:
//   tour.json (rooms + hotspots), settings.json (admin config), and the panorama images.
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'tour:export', 10, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireStaff(req);
  if (guard.error) return guard.error;

  try {
    const dataDir = path.resolve(process.cwd(), '.data', 'tour');
    const publicTourDir = path.resolve(process.cwd(), 'public', 'tour');

    const entries: ZipEntry[] = [];

    // tour data
    try {
      const tourRaw = await fs.readFile(path.join(dataDir, 'local-tour.json'));
      entries.push({ name: 'tour.json', data: tourRaw });
    } catch {
      entries.push({ name: 'tour.json', data: Buffer.from('[]') });
    }
    try {
      const settingsRaw = await fs.readFile(path.join(dataDir, 'settings.json'));
      entries.push({ name: 'settings.json', data: settingsRaw });
    } catch {
      entries.push({ name: 'settings.json', data: Buffer.from('{}') });
    }

    // panorama images (strictly confined to publicTourDir)
    try {
      const files = await fs.readdir(publicTourDir);
      for (const f of files) {
        if (/\.(jpg|jpeg|png|webp|avif)$/i.test(f) && !f.includes('..')) {
          const resolved = path.resolve(publicTourDir, f);
          if (!resolved.startsWith(publicTourDir + path.sep)) continue;
          const buf = await fs.readFile(resolved);
          entries.push({ name: `panoramas/${path.basename(f)}`, data: buf });
        }
      }
    } catch {
      /* no images */
    }

    // minimal self-host readme
    entries.push({
      name: 'README.txt',
      data: Buffer.from(
        'VizTR Virtual Tour export\n\n- tour.json: rooms + hotspots\n- settings.json: admin/publish config\n- panoramas/: 360 images\n\nDrop these into any static host and point your viewer at tour.json.\n',
        'utf8'
      ),
    });

    const zip = createZip(entries);

    return new NextResponse(zip as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="viztr-virtual-tour.zip"',
        'Content-Length': String(zip.length),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'export failed' }, { status: 500 });
  }
}
