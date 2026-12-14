export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import { generateTilePyramid } from '@/lib/marzipano/tiling';
import { enforceRateLimitAsync, requireStaff } from '@/lib/api-guard';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getAssetTypeByExtension, validateMagicBytes, getAllAllowedExtensions } from '@/lib/asset-types';
import {
  IMMUTABLE_CACHE_CONTROL_HTTP,
  SUPABASE_ASSETS_BUCKET,
  SUPABASE_IMMUTABLE_CACHE_CONTROL,
} from '@/lib/storage/cdn-headers';
import { enforceHttpsAssetUrl } from '@/lib/utils/url';

const BUCKET = SUPABASE_ASSETS_BUCKET;
const STORAGE_FOLDER = 'tour';

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimitAsync(req, 'tour:upload', 20, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireStaff(req);
  if (guard.error) return guard.error;
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'no file provided' }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    // Sanitize filename: keep extension, slugify the base.
    const original = file.name || 'panorama.jpg';
    const ext = path.extname(original).toLowerCase() || '.jpg';

    // --- Upload validation ---
    const assetType = getAssetTypeByExtension(ext);
    if (!assetType) {
      return NextResponse.json(
        { error: `File type "${ext}" is not allowed. Allowed: ${getAllAllowedExtensions().join(', ')}` },
        { status: 400 },
      );
    }

    if (!validateMagicBytes(buf, assetType)) {
      return NextResponse.json(
        { error: `File content does not match expected signature for "${ext}"` },
        { status: 400 },
      );
    }

    if (buf.length > assetType.maxSize) {
      return NextResponse.json(
        { error: `File exceeds ${Math.round(assetType.maxSize / (1024 * 1024))}MB limit` },
        { status: 413 },
      );
    }
    if (!getSupabaseAdmin()) {
      return NextResponse.json({ error: 'Supabase admin client not configured' }, { status: 500 });
    }

    const base = path
      .basename(original, ext)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'panorama';

    // Check for existing file to avoid collisions
    const { data: existingFiles } = await getSupabaseAdmin().storage
      .from(BUCKET)
      .list(STORAGE_FOLDER, { search: `${base}${ext}` });

    let filename = `${base}${ext}`;
    if (existingFiles && existingFiles.length > 0) {
      let n = 1;
      while (existingFiles.some((f: { name: string }) => f.name === `${base}-${n}${ext}`)) n++;
      filename = `${base}-${n}${ext}`;
    }

    const storagePath = `${STORAGE_FOLDER}/${filename}`;
    const { error: uploadError } = await getSupabaseAdmin().storage
      .from(BUCKET)
      .upload(storagePath, buf, {
        contentType: file.type || 'application/octet-stream',
        cacheControl: SUPABASE_IMMUTABLE_CACHE_CONTROL,
        upsert: false,
      });

    if (uploadError) {
      console.error('[tour/upload] storage upload failed:', uploadError);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = getSupabaseAdmin().storage
      .from(BUCKET)
      .getPublicUrl(storagePath);

    const publicUrl = enforceHttpsAssetUrl(urlData.publicUrl);

    // Generate tile pyramid for panorama images
    let tileUrl: string | null = null;
    let tileInfo = null;
    const tileBaseName = filename.replace(/\.[^.]+$/, '');

    if (/\.(jpg|jpeg|png)$/i.test(ext)) {
      const {
        writeFile: tmpWrite,
        mkdir: tmpMkdir,
        readdir: tmpReaddir,
        readFile: tmpReadFile,
        rm: tmpRm,
        access: tmpAccess,
      } = await import('node:fs/promises');
      const { randomUUID } = await import('node:crypto');
      const jobDir = path.join(
        process.cwd(),
        '.tmp',
        'tour-tiles',
        `${tileBaseName}-${randomUUID().slice(0, 8)}`
      );

      try {
        await tmpMkdir(jobDir, { recursive: true });
        const tmpPath = path.join(jobDir, `${tileBaseName}${ext}`);
        const tileDir = path.join(jobDir, tileBaseName);
        await tmpWrite(tmpPath, buf);

        const result = await generateTilePyramid({
          sourcePath: tmpPath,
          outputDir: tileDir,
          quality: 80,
        });

        const hasTileDir =
          Boolean(result?.ok) &&
          !result?.skipped &&
          (await tmpAccess(tileDir).then(() => true, () => false));

        if (hasTileDir) {
          const tileFiles = (
            (await tmpReaddir(tileDir, { recursive: true })) as string[]
          ).filter((p) => /\.jpe?g$/i.test(p));

          for (const relPath of tileFiles) {
            const absPath = path.join(tileDir, relPath);
            const tileBuf = await tmpReadFile(absPath);
            const normalizedRel = relPath.replace(/\\/g, '/');
            const tileStoragePath = `${STORAGE_FOLDER}/${tileBaseName}/${normalizedRel}`;
            await getSupabaseAdmin().storage.from(BUCKET).upload(tileStoragePath, tileBuf, {
              contentType: 'image/jpeg',
              cacheControl: SUPABASE_IMMUTABLE_CACHE_CONTROL,
              upsert: true,
            });
          }

          if (tileFiles.length > 0) {
            tileUrl = `${publicUrl.replace(/\/[^/]+$/, '')}/${tileBaseName}`;
            tileInfo = { maxZoom: result.maxZoom, levels: result.levels, tiles: result.tiles };
          }
        }
      } catch (tileErr) {
        console.warn('[tour/upload] tile generation failed, serving full-res only:', tileErr);
      } finally {
        await tmpRm(jobDir, { recursive: true, force: true }).catch(() => {});
      }
    }

    return NextResponse.json({
      url: publicUrl,
      filename,
      tileUrl,
      tiles: tileInfo,
      cacheControl: IMMUTABLE_CACHE_CONTROL_HTTP,
    });
  } catch (err: any) {
    console.error('[tour/upload] unhandled error:', err);
    return NextResponse.json({ error: err?.message || 'upload failed' }, { status: 500 });
  }
}
