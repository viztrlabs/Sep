import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  createAndActivateSpatialBundle,
  finalizeBatchedSpatialBundle,
  getSpatialProjectById,
  reserveNextSpatialBundleVersion,
} from '@/lib/spatial/project-registry';
import {
  MAX_BUNDLE_BYTES,
  MAX_BUNDLE_FILES,
  validateUnifiedSpatialBundle,
} from '@/lib/spatial/pano-xml';
import {
  deleteSpatialPrefix,
  getStorageProviderStatus,
  inferSpatialMimeType,
  sanitizeObjectKey,
  uploadSpatialObject,
  writeLocalSpatialChunk,
  type SpatialStorageProviderId,
} from '@/lib/storage/dual-storage';
import {
  SPATIAL_BUNDLE_ALLOWED_EXTENSIONS,
  SPATIAL_BUNDLE_SERVICE_ORDER,
  type SpatialBundleServiceKey,
} from '@/lib/spatial/types';

const VALID_PROVIDERS: SpatialStorageProviderId[] = ['supabase', 's3_r2', 'dual', 'local'];
const MAX_BATCH_FILES = 60;
const MAX_BATCH_BYTES = 16 * 1024 * 1024; // 16 MB safety ceiling per single batch HTTP request
const TMP_CHUNK_ROOT = path.join(process.cwd(), '.data', 'spatial-tmp');

function normalizeProvider(raw: unknown): SpatialStorageProviderId {
  const str = String(raw || 'local').trim();
  return VALID_PROVIDERS.includes(str as SpatialStorageProviderId)
    ? (str as SpatialStorageProviderId)
    : 'local';
}

function resolveEffectiveProvider(requested: SpatialStorageProviderId): {
  effective: SpatialStorageProviderId;
  warning?: string;
} {
  const status = getStorageProviderStatus();
  if (requested === 'local') return { effective: 'local' };
  if (requested === 'dual' && status.dual.configured) return { effective: 'dual' };
  if (requested === 's3_r2' && status.s3_r2.configured) return { effective: 's3_r2' };
  if (requested === 'supabase' && status.supabase.configured) return { effective: 'supabase' };
  return {
    effective: 'local',
    warning: `Requested "${requested}" storage is awaiting environment keys; using Hosting Server (Instant Local).`,
  };
}

function parseEnabledServices(raw: unknown): SpatialBundleServiceKey[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    const normalized = raw.map((v) => String(v).trim().toLowerCase());
    return SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) => normalized.includes(key));
  }
  const text = String(raw).trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      const normalized = parsed.map((v) => String(v).trim().toLowerCase());
      return SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) => normalized.includes(key));
    }
  } catch {
    const parts = text
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) => parts.includes(key));
  }
  return [];
}

function normalizeSingleRelativePath(
  rawPath: string
): { status: 'ok'; path: string } | { status: 'skip' } | { status: 'invalid' } {
  if (!rawPath || rawPath.includes('\0')) return { status: 'invalid' };
  const cleaned = rawPath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim();
  if (!cleaned) return { status: 'invalid' };
  if (cleaned.startsWith('__MACOSX/') || cleaned.includes('/__MACOSX/')) {
    return { status: 'skip' };
  }
  const base = cleaned.split('/').pop()?.toLowerCase() || '';
  if (base === '.ds_store' || base === 'thumbs.db' || base.startsWith('._')) {
    return { status: 'skip' };
  }
  const segments = cleaned.split('/');
  if (segments.some((seg) => seg === '..' || seg === '.')) {
    return { status: 'invalid' };
  }
  const safe = sanitizeObjectKey(cleaned);
  if (!safe) return { status: 'invalid' };
  return { status: 'ok', path: safe };
}

function isAllowedBundleExtension(relPath: string): boolean {
  const idx = relPath.lastIndexOf('.');
  const ext = idx >= 0 ? relPath.slice(idx).toLowerCase() : '';
  return SPATIAL_BUNDLE_ALLOWED_EXTENSIONS.includes(ext);
}

interface ExtractedUploadFile {
  rawPath: string;
  body: Buffer;
}

async function extractFilesFromFormData(formData: FormData): Promise<ExtractedUploadFile[]> {
  const zipFile = formData.get('zipFile');
  const uploadedFiles = formData.getAll('files').filter((f): f is File => f instanceof File);
  const relativePaths = formData.getAll('relativePaths').map((v) => String(v || ''));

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
      throw new Error(
        `ZIP archive contains ${entries.length} files, exceeding the ${MAX_BUNDLE_FILES}-file cap.`
      );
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

  if (uploadedFiles.length === 0) {
    throw new Error('No Pano2VR .zip archive or folder files attached to Spatial Bundle upload.');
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

/**
 * Unified handler for Spatial Bundle uploads supporting:
 * 1. JSON `mode: 'init'` -> reserves next bundle version & storage prefix
 * 2. FormData `mode: 'batch'` -> writes a small batch of files (or a single file byte-chunk)
 * 3. JSON `mode: 'finalize'` -> verifies uploaded files, updates Version History Ledger, and activates ticked services
 * 4. Legacy single-request FormData (no `mode`) -> backward-compatible one-shot upload for small payloads
 */
export async function handleSpatialBundlePost(
  req: NextRequest,
  routeProjectId?: string
): Promise<NextResponse> {
  // Generous rate limit (600/min) so large multi-batch 150–500 MB Pano2VR uploads complete smoothly
  const rl = enforceRateLimit(req, 'spatial-bundle-upload', 600, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const contentType = (req.headers.get('content-type') || '').toLowerCase();

    // =========================================================================
    // JSON REQUESTS: `init` OR `finalize`
    // =========================================================================
    if (contentType.includes('application/json')) {
      const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body || typeof body !== 'object') {
        return spatialJson({ success: false, error: 'Invalid JSON request payload.' }, 400);
      }

      const mode = String(body.mode || '').trim().toLowerCase();
      const targetProjectId =
        routeProjectId ||
        sanitizeString(body.projectId, 120) ||
        sanitizeString(body.projectSlug, 120);

      if (!targetProjectId) {
        return spatialJson({ success: false, error: 'Missing projectId or projectSlug.' }, 400);
      }

      if (mode === 'init') {
        const bundleName = sanitizeString(body.bundleName, 120);
        if (!bundleName) {
          return spatialJson(
            { success: false, error: 'Please provide a Bundle Name before activating.' },
            400
          );
        }

        const enabledServices = parseEnabledServices(body.enabledServices);
        if (enabledServices.length === 0) {
          return spatialJson(
            {
              success: false,
              error: 'Tick at least one included spatial service to activate with this bundle.',
            },
            400
          );
        }

        const requestedProvider = normalizeProvider(body.storageProvider || body.storageTarget);
        const { effective, warning } = resolveEffectiveProvider(requestedProvider);
        const reservation = await reserveNextSpatialBundleVersion(targetProjectId);

        // Clean any stale partial files from a previously aborted upload for this unfinalized version
        await deleteSpatialPrefix('local', reservation.storagePrefix, []).catch(() => {});

        return spatialJson({
          success: true,
          projectId: reservation.projectId,
          projectSlug: reservation.projectSlug,
          version: reservation.version,
          storagePrefix: reservation.storagePrefix,
          storageProvider: effective,
          warnings: warning ? [warning] : [],
        });
      }

      if (mode === 'finalize') {
        const bundleName = sanitizeString(body.bundleName, 120);
        if (!bundleName) {
          return spatialJson(
            { success: false, error: 'Please provide a Bundle Name before activating.' },
            400
          );
        }

        const enabledServices = parseEnabledServices(body.enabledServices);
        if (enabledServices.length === 0) {
          return spatialJson(
            {
              success: false,
              error: 'Tick at least one included spatial service to activate with this bundle.',
            },
            400
          );
        }

        const version = Math.floor(Number(body.version));
        if (!Number.isFinite(version) || version < 1 || version > 9999) {
          return spatialJson({ success: false, error: 'Missing or invalid bundle version.' }, 400);
        }

        const requestedProvider = normalizeProvider(body.storageProvider || body.storageTarget);
        const { effective, warning } = resolveEffectiveProvider(requestedProvider);
        const releaseNotes = sanitizeString(body.releaseNotes, 400);
        const entryFile = sanitizeString(body.entryFile, 240) || undefined;
        const entryPublicUrl = sanitizeString(body.entryPublicUrl, 600) || undefined;
        const entryMirrorUrl = sanitizeString(body.entryMirrorUrl, 600) || undefined;

        const uploadedFiles = Array.isArray(body.uploadedFiles)
          ? (body.uploadedFiles as Array<{ relativePath: string; sizeBytes: number; contentType?: string }>)
          : undefined;

        const incomingWarnings = Array.isArray(body.warnings)
          ? body.warnings.map((w) => String(w)).filter(Boolean)
          : [];
        if (warning) incomingWarnings.push(warning);

        const result = await finalizeBatchedSpatialBundle({
          projectId: targetProjectId,
          version,
          bundleName,
          enabledServices,
          storageProvider: effective,
          entryFile,
          entryPublicUrl,
          entryMirrorUrl,
          uploadedFiles,
          releaseNotes,
          uploadedBy: auth.actorName,
          warnings: incomingWarnings,
        });

        return spatialJson(
          {
            success: true,
            project: result.project,
            bundle: result.bundle,
            warnings: result.warnings,
          },
          201
        );
      }

      return spatialJson(
        { success: false, error: `Unsupported JSON bundle action: "${mode || 'missing'}".` },
        400
      );
    }

    // =========================================================================
    // MULTIPART FORM DATA: `mode === 'batch'` OR LEGACY ONE-SHOT UPLOAD
    // =========================================================================
    const formData = await req.formData();
    const mode = String(formData.get('mode') || '').trim().toLowerCase();

    const targetProjectId =
      routeProjectId ||
      sanitizeString(formData.get('projectId'), 120) ||
      sanitizeString(formData.get('projectSlug'), 120);

    if (!targetProjectId) {
      return spatialJson({ success: false, error: 'Missing projectId or projectSlug.' }, 400);
    }

    if (mode === 'batch') {
      const project = await getSpatialProjectById(targetProjectId);
      if (!project) {
        return spatialJson({ success: false, error: `Project "${targetProjectId}" not found.` }, 404);
      }

      const version = Math.floor(Number(formData.get('version')));
      if (!Number.isFinite(version) || version < 1 || version > 9999) {
        return spatialJson(
          { success: false, error: 'Invalid bundle version for batch upload.' },
          400
        );
      }

      const batchIndex = Math.max(0, Math.floor(Number(formData.get('batchIndex') || 0)));
      const totalBatches = Math.max(1, Math.floor(Number(formData.get('totalBatches') || 1)));
      const chunkIndex = Math.max(0, Math.floor(Number(formData.get('chunkIndex') || 0)));
      const totalChunks = Math.max(1, Math.floor(Number(formData.get('totalChunks') || 1)));

      const requestedProvider = normalizeProvider(
        formData.get('storageProvider') || formData.get('storageTarget')
      );
      const { effective, warning } = resolveEffectiveProvider(requestedProvider);

      const uploadedFiles = formData.getAll('files').filter((f): f is File => f instanceof File);
      const relativePaths = formData.getAll('relativePaths').map((v) => String(v || ''));

      if (uploadedFiles.length === 0) {
        return spatialJson({ success: false, error: 'Batch upload contained zero files.' }, 400);
      }
      if (uploadedFiles.length > MAX_BATCH_FILES) {
        return spatialJson(
          { success: false, error: `Batch exceeds ${MAX_BATCH_FILES} files per request.` },
          400
        );
      }

      const storagePrefix = `${project.slug}/spatial_bundle/v${version}`;
      const batchWarnings = new Set<string>(warning ? [warning] : []);
      const written: Array<{
        relativePath: string;
        sizeBytes: number;
        publicUrl: string;
        mirrorUrl?: string;
        providerUsed: SpatialStorageProviderId;
        completed: boolean;
      }> = [];

      let batchTotalBytes = 0;

      for (let i = 0; i < uploadedFiles.length; i++) {
        const file = uploadedFiles[i];
        const rawRel = relativePaths[i]?.trim() || file.name;
        const normalized = normalizeSingleRelativePath(rawRel);
        if (normalized.status === 'skip') {
          continue; // skip benign OS metadata like .DS_Store / __MACOSX
        }
        if (normalized.status === 'invalid') {
          return spatialJson(
            {
              success: false,
              error: 'Blocked unsafe or invalid relative file path in Spatial Bundle batch.',
            },
            400
          );
        }
        const safeRel = normalized.path;
        if (!isAllowedBundleExtension(safeRel)) {
          return spatialJson(
            {
              success: false,
              error: `Disallowed file type in Spatial Bundle batch: ${safeRel}`,
            },
            400
          );
        }

        const buf = Buffer.from(await file.arrayBuffer());
        batchTotalBytes += buf.length;
        if (batchTotalBytes > MAX_BATCH_BYTES) {
          return spatialJson(
            {
              success: false,
              error: `Batch ${batchIndex + 1} exceeds the 16 MB per-batch transfer limit.`,
            },
            413
          );
        }

        const objectKey = `${storagePrefix}/${safeRel}`;
        const mime = inferSpatialMimeType(safeRel);

        if (totalChunks > 1) {
          // Multi-chunk single large file (e.g., > 3 MB .sog / .mp4 / .glb)
          if (effective === 'local') {
            const res = await writeLocalSpatialChunk({
              key: objectKey,
              body: buf,
              chunkIndex,
            });
            written.push({
              relativePath: safeRel,
              sizeBytes: res.sizeBytes,
              publicUrl: res.publicUrl,
              providerUsed: 'local',
              completed: chunkIndex >= totalChunks - 1,
            });
          } else {
            // Assemble chunks in a strictly path-confined temp directory, then upload to cloud on final chunk
            const tmpKey = sanitizeObjectKey(`${project.slug}-v${version}/${safeRel}`);
            if (!tmpKey) {
              throw new Error(`Invalid temporary path for ${safeRel}`);
            }
            const tmpAbs = path.resolve(TMP_CHUNK_ROOT, tmpKey);
            if (!tmpAbs.startsWith(TMP_CHUNK_ROOT + path.sep)) {
              throw new Error('Blocked unsafe temporary upload path.');
            }
            await fs.mkdir(path.dirname(tmpAbs), { recursive: true });
            if (chunkIndex === 0) {
              await fs.writeFile(tmpAbs, buf);
            } else {
              await fs.appendFile(tmpAbs, buf);
            }

            if (chunkIndex >= totalChunks - 1) {
              const assembled = await fs.readFile(tmpAbs);
              const res = await uploadSpatialObject(effective, {
                key: objectKey,
                body: assembled,
                contentType: mime,
              });
              await fs.rm(tmpAbs, { force: true }).catch(() => {});
              if (res.warnings) {
                for (const w of res.warnings) batchWarnings.add(w);
              }
              written.push({
                relativePath: safeRel,
                sizeBytes: assembled.length,
                publicUrl: res.primaryUrl,
                mirrorUrl: res.mirrorUrl,
                providerUsed: res.providerUsed,
                completed: true,
              });
            } else {
              written.push({
                relativePath: safeRel,
                sizeBytes: buf.length,
                publicUrl: '',
                providerUsed: effective,
                completed: false,
              });
            }
          }
        } else {
          // Standard single-chunk file inside batch
          const res = await uploadSpatialObject(effective, {
            key: objectKey,
            body: buf,
            contentType: mime,
          });
          if (res.warnings) {
            for (const w of res.warnings) batchWarnings.add(w);
          }
          written.push({
            relativePath: safeRel,
            sizeBytes: buf.length,
            publicUrl: res.primaryUrl,
            mirrorUrl: res.mirrorUrl,
            providerUsed: res.providerUsed,
            completed: true,
          });
        }
      }

      return spatialJson({
        success: true,
        projectId: project.id,
        projectSlug: project.slug,
        version,
        storagePrefix,
        batchIndex,
        totalBatches,
        chunkIndex,
        totalChunks,
        uploaded: written,
        warnings: Array.from(batchWarnings),
      });
    }

    // =========================================================================
    // LEGACY ONE-SHOT FORM DATA UPLOAD (kept for small payloads & direct API callers)
    // =========================================================================
    const bundleName = sanitizeString(formData.get('bundleName'), 120);
    if (!bundleName) {
      return spatialJson(
        { success: false, error: 'Please provide a Bundle Name before activating.' },
        400
      );
    }

    const enabledServices = parseEnabledServices(formData.get('enabledServices'));
    if (enabledServices.length === 0) {
      return spatialJson(
        {
          success: false,
          error: 'Tick at least one included spatial service to activate with this bundle.',
        },
        400
      );
    }

    const storageProvider = normalizeProvider(
      formData.get('storageProvider') || formData.get('storageTarget')
    );
    const releaseNotes = sanitizeString(formData.get('releaseNotes'), 400);
    const preferredEntryFile = sanitizeString(formData.get('entryFile'), 200) || undefined;

    const rawFiles = await extractFilesFromFormData(formData);

    const panoXmlItem = rawFiles.find((f) => {
      const lower = f.rawPath.replace(/\\/g, '/').toLowerCase();
      return lower === 'pano.xml' || lower.endsWith('/pano.xml');
    });
    const panoXmlContent = panoXmlItem ? panoXmlItem.body.toString('utf8') : null;

    const validation = validateUnifiedSpatialBundle(
      rawFiles.map((f) => ({ relativePath: f.rawPath, sizeBytes: f.body.length })),
      panoXmlContent,
      preferredEntryFile
    );

    if (!validation.valid || !validation.entryFile) {
      return spatialJson(
        {
          success: false,
          error: validation.errors[0] || 'Spatial Bundle validation failed.',
          errors: validation.errors,
          warnings: validation.warnings,
        },
        400
      );
    }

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

    const result = await createAndActivateSpatialBundle({
      projectId: targetProjectId,
      bundleName,
      enabledServices,
      storageProvider,
      entryFile: validation.entryFile,
      files: uploadFiles,
      parsedMetadata: validation.metadata,
      releaseNotes,
      uploadedBy: auth.actorName,
    });

    return spatialJson(
      {
        success: true,
        project: result.project,
        bundle: result.bundle,
        warnings: [...validation.warnings, ...result.warnings],
      },
      201
    );
  } catch (err) {
    return spatialJson(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Spatial Bundle activation failed.',
      },
      500
    );
  }
}
