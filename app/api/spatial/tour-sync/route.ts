export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { requireSpatialOperator, spatialJson } from '@/lib/spatial/api-auth';
import { syncTourStateWithProject } from '@/lib/spatial/project-registry';
import type { SpatialBundleServiceKey } from '@/lib/spatial/types';

export async function GET(req: NextRequest) {
  const auth = await requireSpatialOperator(req);
  if (!auth.authorized && auth.error) return auth.error;

  const projectId =
    req.nextUrl.searchParams.get('projectId')?.trim() ||
    req.nextUrl.searchParams.get('slug')?.trim() ||
    '';

  if (!projectId) {
    return spatialJson(
      { success: false, error: 'Missing required projectId or slug query parameter.' },
      400
    );
  }

  try {
    const result = await syncTourStateWithProject({ projectId });
    return spatialJson({ success: true, data: result });
  } catch (err) {
    return spatialJson(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to load spatial tour sync.',
      },
      404
    );
  }
}

interface TourSyncPostBody {
  projectId?: string;
  slug?: string;
  rooms?: unknown[];
  scenes?: unknown[];
  hotspots?: unknown[];
  floorplan?: Record<string, unknown> | null;
  navigationConfig?: Record<string, unknown> | null;
  tourSettings?: Record<string, unknown>;
  tourState?: Record<string, unknown>;
  enabledServices?: SpatialBundleServiceKey[];
}

export async function POST(req: NextRequest) {
  const auth = await requireSpatialOperator(req);
  if (!auth.authorized && auth.error) return auth.error;

  try {
    const body = (await req.json()) as TourSyncPostBody;
    const projectRef = (body?.projectId || body?.slug || '').trim();

    if (!projectRef) {
      return spatialJson(
        { success: false, error: 'Missing projectId or slug for spatial tour sync.' },
        400
      );
    }

    const baseTourState: Record<string, unknown> =
      body.tourState && typeof body.tourState === 'object' ? { ...body.tourState } : {};

    const roomsList = Array.isArray(body.rooms)
      ? body.rooms
      : Array.isArray(body.scenes)
        ? body.scenes
        : Array.isArray(baseTourState.scenes)
          ? (baseTourState.scenes as unknown[])
          : null;

    if (roomsList) {
      baseTourState.scenes = roomsList;
    }

    const mergedSettings: Record<string, unknown> = {
      ...(baseTourState.tourSettings && typeof baseTourState.tourSettings === 'object'
        ? (baseTourState.tourSettings as Record<string, unknown>)
        : {}),
      ...(body.tourSettings && typeof body.tourSettings === 'object' ? body.tourSettings : {}),
    };

    if (body.navigationConfig && typeof body.navigationConfig === 'object') {
      mergedSettings.navigationConfig = body.navigationConfig;
    }

    if (body.floorplan && typeof body.floorplan === 'object') {
      if (typeof body.floorplan.floorplanImageUrl === 'string') {
        mergedSettings.floorplanImageUrl = body.floorplan.floorplanImageUrl;
      }
      if (Array.isArray(body.floorplan.floorplans)) {
        mergedSettings.floorplans = body.floorplan.floorplans;
      }
      if (typeof body.floorplan.showFloorplan === 'boolean') {
        mergedSettings.showFloorplan = body.floorplan.showFloorplan;
      }
      baseTourState.floorplan = body.floorplan;
    }

    if (Array.isArray(body.hotspots)) {
      baseTourState.hotspots = body.hotspots;
    }

    if (Object.keys(mergedSettings).length > 0) {
      baseTourState.tourSettings = mergedSettings;
    }

    if (!baseTourState.updatedAt) {
      baseTourState.updatedAt = new Date().toISOString();
    }

    const hasTourState = Object.keys(baseTourState).length > 0;
    const hasServices = Array.isArray(body.enabledServices) && body.enabledServices.length > 0;

    if (!hasTourState && !hasServices) {
      return spatialJson(
        { success: false, error: 'Missing rooms/tourState or enabledServices payload.' },
        400
      );
    }

    const result = await syncTourStateWithProject({
      projectId: projectRef,
      tourState: hasTourState ? baseTourState : undefined,
      enabledServices: hasServices ? body.enabledServices : undefined,
      actorEmail: auth.actorName || undefined,
    });

    const syncedRoomCount = Array.isArray(baseTourState.scenes) ? baseTourState.scenes.length : 0;

    return spatialJson({
      success: true,
      data: result,
      projectId: result.project.id,
      slug: result.project.slug,
      syncedRoomCount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync tour state.';
    const status = /not found/i.test(message) ? 404 : 500;
    return spatialJson({ success: false, error: message }, status);
  }
}
