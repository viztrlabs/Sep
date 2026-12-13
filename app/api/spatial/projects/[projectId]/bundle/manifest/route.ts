export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import {
  getBundleManifest,
  pruneBundleFiles,
  updateBundleManifestSettings,
} from '@/lib/spatial/project-registry';
import type { ViewerMode } from '@/lib/spatial/types';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireSpatialOperator(req);
  if (auth instanceof Response) return auth;

  try {
    const { projectId } = await context.params;
    const rawVersion = req.nextUrl.searchParams.get('version');
    const version = rawVersion ? Number(rawVersion) : undefined;

    const manifest = await getBundleManifest(projectId, Number.isFinite(version) ? version : undefined);
    if (!manifest) {
      return spatialJson({ success: false, error: 'Spatial bundle manifest not found.' }, 404);
    }

    return spatialJson({
      success: true,
      data: {
        projectId: manifest.project.id,
        slug: manifest.project.slug,
        bundle: manifest.bundle,
        files: manifest.files,
        summary: manifest.summary,
        panoNodes: manifest.panoNodes,
        viewerMode: manifest.viewerMode,
        allowRawHtmlToggle: manifest.allowRawHtmlToggle,
        disabledNodeIds: manifest.disabledNodeIds,
      },
    });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to inspect bundle manifest.' },
      500
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireSpatialOperator(req);
  if (auth instanceof Response) return auth;

  try {
    const { projectId } = await context.params;
    const body = (await req.json()) as {
      action?: string;
      version?: number;
      relativePaths?: string[];
    };

    if (body.action !== 'prune' || !Array.isArray(body.relativePaths) || body.relativePaths.length === 0) {
      return spatialJson(
        { success: false, error: 'Expected action: "prune" with a non-empty relativePaths array.' },
        400
      );
    }

    const result = await pruneBundleFiles({
      projectId,
      version: typeof body.version === 'number' ? body.version : undefined,
      relativePaths: body.relativePaths,
      actorEmail: auth.actorName || undefined,
    });

    return spatialJson({ success: true, data: result });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to prune bundle files.' },
      500
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const auth = await requireSpatialOperator(req);
  if (auth instanceof Response) return auth;

  try {
    const { projectId } = await context.params;
    const body = (await req.json()) as {
      version?: number;
      viewerMode?: ViewerMode;
      allowRawHtmlToggle?: boolean;
      disabledNodeIds?: string[];
    };

    const updated = await updateBundleManifestSettings({
      projectId,
      version: typeof body.version === 'number' ? body.version : undefined,
      viewerMode: body.viewerMode,
      allowRawHtmlToggle: body.allowRawHtmlToggle,
      disabledNodeIds: body.disabledNodeIds,
      actorEmail: auth.actorName || undefined,
    });

    return spatialJson({ success: true, data: updated });
  } catch (err) {
    return spatialJson(
      { success: false, error: err instanceof Error ? err.message : 'Failed to update bundle settings.' },
      500
    );
  }
}
