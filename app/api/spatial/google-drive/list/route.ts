export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { enforceRateLimit, sanitizeString } from '@/lib/api-guard';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  getGoogleDriveStatusSummary,
  listGoogleDriveSpatialItems,
  listPublicDriveFolderItems,
  parseAndValidateDriveId,
  resolveGoogleDriveAccessToken,
} from '@/lib/spatial/google-drive';

/**
 * GET /api/spatial/google-drive/list
 * Lists shared Google Drive folders and Pano2VR `.zip` packages using:
 * 1) The admin's authenticated Google Workspace OAuth access token (`X-Google-Drive-Token` or Bearer), OR
 * 2) Server-side Google Drive Service Account env credentials (`GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY`), OR
 * 3) Public link-shared Google Drive folder access ("Anyone with the link") when a `folderId` is supplied.
 */
export async function GET(req: NextRequest) {
  const rl = enforceRateLimit(req, 'spatial-drive-list', 90, 60_000);
  if (rl) return rl;

  const auth = await requireSpatialOperator(req);
  if (!auth.authorized) return auth.error!;

  try {
    const status = await getGoogleDriveStatusSummary();
    const rawFolderParam = req.nextUrl.searchParams.get('folderId');
    let targetFolderId: string | undefined;

    if (rawFolderParam && rawFolderParam.trim()) {
      const parsed = parseAndValidateDriveId(rawFolderParam);
      if (!parsed) {
        return spatialJson(
          {
            success: false,
            connected: false,
            error: 'Invalid Google Drive Folder ID format (expected alphanumeric ID, _ or -).',
          },
          400
        );
      }
      targetFolderId = parsed;
    } else if (status.sharedFolderId) {
      targetFolderId = status.sharedFolderId;
    }

    const search = sanitizeString(req.nextUrl.searchParams.get('q') || '', 80);
    const resolvedAuth = await resolveGoogleDriveAccessToken(req.headers);

    if (!resolvedAuth) {
      if (targetFolderId) {
        const publicFolder = await listPublicDriveFolderItems(
          targetFolderId,
          search || undefined
        );
        if (publicFolder.status === 'ok') {
          return spatialJson({
            success: true,
            connected: true,
            setupRequired: false,
            authSource: 'public_link',
            folderId: targetFolderId,
            folderTitle: publicFolder.folderTitle,
            sharedFolderId: status.sharedFolderId,
            serviceAccountConfigured: status.serviceAccountConfigured,
            items: publicFolder.items,
          });
        }
      }

      return spatialJson({
        success: true,
        connected: false,
        setupRequired: true,
        authSource: null,
        sharedFolderId: status.sharedFolderId,
        serviceAccountConfigured: status.serviceAccountConfigured,
        items: [],
        setupInstructions: targetFolderId
          ? `Folder "${targetFolderId}" is not publicly accessible via link sharing. Set its Google Drive sharing to "Anyone with the link (Viewer)" or sign in with Google Workspace.`
          : 'Paste a public "Anyone with the link" Google Drive folder/file ID directly in Spatial Bundle Activation, connect your Google Workspace account via Sign in with Google, or configure server Service Account credentials.',
      });
    }

    const items = await listGoogleDriveSpatialItems({
      accessToken: resolvedAuth.token,
      folderId: targetFolderId,
      search: search || undefined,
    });

    return spatialJson({
      success: true,
      connected: true,
      setupRequired: false,
      authSource: resolvedAuth.source,
      folderId: targetFolderId || null,
      sharedFolderId: status.sharedFolderId,
      serviceAccountConfigured: status.serviceAccountConfigured,
      items,
    });
  } catch (err) {
    return spatialJson(
      {
        success: false,
        connected: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to query Google Drive Shared Fleet.',
      },
      502
    );
  }
}
