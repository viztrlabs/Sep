export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator } from '@/lib/spatial/api-auth';
import { createSpatialRelease, getSpatialProjectById } from '@/lib/spatial/project-registry';
import { MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, validateServiceBundle } from '@/lib/spatial/pano-xml';
import { inferSpatialMimeType, type SpatialStorageProviderId } from '@/lib/storage/dual-storage';
import { SPATIAL_SERVICE_ORDER, type SpatialServiceType } from '@/lib/spatial/types';

const VALID_PROVIDERS: SpatialStorageProviderId[] = ['supabase', 's3_r2', 'dual', 'local'];

interface ExtractedUploadFile {
  rawPath: string;
  body: Buffer;
}

async function extractFilesFromFormData(formData: FormData): Promise<ExtractedUploadFile[]> {
  const zipFile = formData.get('zipFile');
  const uploadedFiles = formData.getAll('files').filter((f): f is File => f instanceof File);
  const relativePaths = formData.getAll('relativePaths').map((v) => String(v || ''));

  // Mode 1: Single `.zip` archive upload (explicit zipFile or single .zip in files[])
  const candidateZip: File | null =
    zipFile instanceof File
      ? zipFile
      : uploadedFiles.length === 1 && uploadedFiles[0].name.toLowerCase().endsWith('.zip')
        ? uploadedFiles[0]
        : null;

  if (candidateZip) {
    if (candidateZip.size > MAX_BUNDLE_BYTES) {
      throw new Error('ZIP archive exceeds 2 GB maximum bundle size.');
    }
    const zipBuffer = Buffer.from(await candidateZip.arrayBuffer());
    const archive = await JSZip.loadAsync(zipBuffer);
    const extracted: ExtractedUploadFile[] = [];
    let totalBytes = 0;

    const entries = Object.values(archive.files).filter((entry) => !entry.dir);
    if (entries.length > MAX_BUNDLE_FILES) {
      throw new Error(`ZIP archive contains ${entries.length} files, exceeding the ${MAX_BUNDLE_FILES}-file cap.`);
    }

    for (const entry of entries) {
      const buf = await entry.async('nodebuffer');
      totalBytes += buf.length;
      if (totalBytes > MAX_BUNDLE_BYTES) {
        throw new Error('Uncompressed ZIP contents exceed the 2 GB bundle limit.');
      }
      extracted.push({
        rawPath: entry.name,
        body: buf,
      });
    }
    return extracted;
  }

  // Mode 2: Direct folder or multi-file upload
  if (uploadedFiles.length === 0) {
    throw new Error('No files or .zip archive attached to upload.');
  }
  if (uploadedFiles.length > MAX_BUNDLE_FILES) {
    throw new Error(`Upload exceeds ${MAX_BUNDLE_FILES} files.`);
  }

  const extracted: ExtractedUploadFile[] = [];
  let totalBytes = 0;
  for (let i = 0; i < uploadedFiles.length; i++) {
    const file = uploadedFiles[i];
    const rel = relativePaths[i]?.trim() || file.name;
    const buf = Buffer.from(await file.arrayBuffer());
    totalBytes += buf.length;
    if (totalBytes > MAX_BUNDLE_BYTES) {
      throw new Error('Upload exceeds the 2 GB bundle limit.');
    }
    extracted.push({
      rawPath: rel,
      body: buf,
    });
  }
  return extracted;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-releases-read', 120, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const project = await getSpatialProjectById(projectId);
    if (!project) {
      return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, project });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to load releases' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const rl = enforceRateLimit(req, 'spatial-releases-upload', 25, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const { projectId } = await context.params;
    const formData = await req.formData();

    const rawService = String(formData.get('serviceType') || 'virtual_tour');
    if (!(SPATIAL_SERVICE_ORDER as string[]).includes(rawService)) {
      return NextResponse.json({ success: false, error: 'Invalid serviceType.' }, { status: 400 });
    }
    const serviceType = rawService as SpatialServiceType;

    const rawProvider = String(formData.get('storageProvider') || 'local');
    const storageProvider: SpatialStorageProviderId = VALID_PROVIDERS.includes(
      rawProvider as SpatialStorageProviderId
    )
      ? (rawProvider as SpatialStorageProviderId)
      : 'local';

    const releaseNotes = sanitizeString(formData.get('releaseNotes'), 400);
    const preferredEntryFile = sanitizeString(formData.get('entryFile'), 200) || undefined;
    const autoPromote = String(formData.get('autoPromote') || '').toLowerCase() === 'true';

    // Extract files (from .zip OR folder/multi-file upload)
    const rawFiles = await extractFilesFromFormData(formData);

    // Inspect pano.xml if present
    const panoXmlItem = rawFiles.find((f) => {
      const lower = f.rawPath.replace(/\\/g, '/').toLowerCase();
      return lower === 'pano.xml' || lower.endsWith('/pano.xml');
    });
    const panoXmlContent = panoXmlItem ? panoXmlItem.body.toString('utf8') : null;

    // Validate paths, extension allowlist, entry HTML, and parse pano.xml
    const validation = validateServiceBundle(
      serviceType,
      rawFiles.map((f) => ({ relativePath: f.rawPath, sizeBytes: f.body.length })),
      panoXmlContent,
      preferredEntryFile
    );

    if (!validation.valid || !validation.entryFile) {
      return NextResponse.json(
        {
          success: false,
          error: validation.errors[0] || 'Bundle validation failed.',
          errors: validation.errors,
          warnings: validation.warnings,
        },
        { status: 400 }
      );
    }

    // Map normalized entries back to their binary buffers
    const bufferByOriginal = new Map<string, Buffer>();
    for (const f of rawFiles) {
      bufferByOriginal.set(f.rawPath, f.body);
    }

    const uploadFiles = validation.entries
      .map((entry) => {
        const body = bufferByOriginal.get(entry.originalPath);
        if (!body) return null;
        return {
          relativePath: entry.relativePath,
          body,
          contentType: inferSpatialMimeType(entry.relativePath),
        };
      })
      .filter((x): x is { relativePath: string; body: Buffer; contentType: string } => Boolean(x));

    const result = await createSpatialRelease({
      projectId,
      serviceType,
      storageProvider,
      entryFile: validation.entryFile,
      files: uploadFiles,
      parsedMetadata: validation.metadata,
      releaseNotes,
      uploadedBy: auth.actorName,
      autoPromote,
    });

    return NextResponse.json(
      {
        success: true,
        project: result.project,
        release: result.release,
        warnings: [...validation.warnings, ...result.warnings],
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Release upload failed.' },
      { status: 500 }
    );
  }
}
