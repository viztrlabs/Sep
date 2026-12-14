export const dynamic = 'force-dynamic';

import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  parseAndValidateDriveId,
  resolveGoogleDriveAccessToken,
  syncDriveItemToHostedSpatial,
  syncPublicDriveItemToHostedSpatial,
} from '@/lib/spatial/google-drive';
import {
  finalizeBatchedSpatialBundle,
  reserveNextSpatialBundleVersion,
} from '@/lib/spatial/project-registry';
import { SPATIAL_BUNDLE_SERVICE_ORDER, type SpatialBundleServiceKey } from '@/lib/spatial/types';
import {
  cleanupSpatialStaging,
  commitStagedSpatialBundle,
  deleteSpatialPrefix,
  initSpatialStaging,
  pruneStaleSpatialStaging,
} from '@/lib/storage/dual-storage';

function parseEnabledServices(raw: unknown): SpatialBundleServiceKey[] {
  if (!Array.isArray(raw)) return [];
  const normalized = raw.map((v) => String(v).trim().toLowerCase());
  return SPATIAL_BUNDLE_SERVICE_ORDER.filter((key) => normalized.includes(key));
}

/**
 * POST /api/spatial/google-drive/sync
 * Downloads a shared Google Drive `.zip` archive or recursive Pano2VR folder tree
 * directly into `public/hosted-spatial/[slug]/spatial_bundle/v[N]/`, validates
 * allowed asset extensions, tallies exact bytes on disk, activates all ticked services,
 * and records `storageProvider: 'google_drive'` + `driveFileId` in the Bundle Version History Ledger.
 *
 * Uses Google Workspace OAuth or Server Service Account when configured, and
 * automatically falls back to public link-shared Google Drive access ("Anyone with the link").
 */
export async function POST(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-drive-sync', 25, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return spatialJson({ success: false, error: 'Invalid JSON request payload.' }, 400);
    }

    const projectTarget =
      sanitizeString(body.projectId, 120) || sanitizeString(body.projectSlug, 120);
    if (!projectTarget) {
      return spatialJson({ success: false, error: 'Missing projectSlug or projectId.' }, 400);
    }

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

    const driveFileId = parseAndValidateDriveId(body.driveFileId);
    if (!driveFileId) {
      return spatialJson(
        {
          success: false,
          error:
            'Invalid or missing Google Drive File / Folder ID. Expected an alphanumeric Drive ID (^[a-zA-Z0-9_-]+$) or Drive link.',
        },
        400
      );
    }

    const resolvedAuth = await resolveGoogleDriveAccessToken(req.headers);
    const authMode = resolvedAuth ? resolvedAuth.source : 'public_link';
    const releaseNotes = sanitizeString(body.releaseNotes, 400);
    const reservation = await reserveNextSpatialBundleVersion(projectTarget);

    const stagingUploadId = `${reservation.projectSlug}-v${reservation.version}-drive-${crypto.randomUUID().slice(0, 8)}`;

    // Clean any stale partial files and prepare isolated /tmp staging outside Next.js watched dirs
    await deleteSpatialPrefix('local', reservation.storagePrefix, []).catch(() => {});
    await pruneStaleSpatialStaging({
      maxAgeMs: 30 * 60 * 1000,
      keepUploadId: stagingUploadId,
      projectSlug: reservation.projectSlug,
    }).catch(() => {});
    await initSpatialStaging(stagingUploadId);

    try {
      const synced = resolvedAuth
        ? await syncDriveItemToHostedSpatial({
            accessToken: resolvedAuth.token,
            driveFileId,
            storagePrefix: reservation.storagePrefix,
            stagingUploadId,
          })
        : await syncPublicDriveItemToHostedSpatial({
            driveFileId,
            storagePrefix: reservation.storagePrefix,
            stagingUploadId,
          });

      // Atomically promote completed /tmp staging folder into public/hosted-spatial/...
      await commitStagedSpatialBundle({
        uploadId: stagingUploadId,
        storagePrefix: reservation.storagePrefix,
      });
      await cleanupSpatialStaging(stagingUploadId).catch(() => {});

      const warnings: string[] = [];
      if (synced.skippedFiles.length > 0) {
        warnings.push(
          `Skipped ${synced.skippedFiles.length} unsupported file(s) from Google Drive during sync.`
        );
      }

      const result = await finalizeBatchedSpatialBundle({
        projectId: reservation.projectId,
        version: reservation.version,
        bundleName,
        enabledServices,
        storageProvider: 'google_drive',
        uploadedFiles: synced.writtenFiles,
        releaseNotes:
          releaseNotes || `Synced from Google Drive (${synced.driveItem.name} · ${driveFileId})`,
        uploadedBy: auth.actorName,
        warnings,
        driveFileId,
        driveFileName: synced.driveItem.name,
      });

      return spatialJson(
        {
          success: true,
          project: result.project,
          bundle: result.bundle,
          driveItem: synced.driveItem,
          storageTarget: 'google_drive',
          authMode,
          driveFileId,
          warnings: result.warnings,
        },
        201
      );
    } catch (syncErr) {
      // Roll back partial staging & disk writes on failure
      await cleanupSpatialStaging(stagingUploadId).catch(() => {});
      await deleteSpatialPrefix('local', reservation.storagePrefix, []).catch(() => {});
      throw syncErr;
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to sync Spatial Bundle from Google Drive.';
    const isAccessIssue = /HTTP 404|restricted permission|Anyone with the link|not a folder or \.zip/i.test(
      message
    );
    return spatialJson(
      {
        success: false,
        error: message,
      },
      isAccessIssue ? 422 : 500
    );
  }
}
