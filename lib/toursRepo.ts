import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export class TourOwnershipError extends Error {
  statusCode = 403;
  constructor(message = 'Forbidden: you do not own this tour') {
    super(message);
    this.name = 'TourOwnershipError';
  }
}

const memoryTours = new Map<string, any>();
const memoryViews = new Map<string, number>();

export async function getTour(tourId: string, userId?: string, role?: string) {
  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data: tour, error } = await admin
      .from('tours')
      .select('*, tour_scenes(*, tour_hotspots(*))')
      .eq('id', tourId)
      .maybeSingle();

    if (!error && tour) {
      const isAdmin = role === 'super_admin' || role === 'admin';
      if (userId && !isAdmin && tour.created_by && tour.created_by !== userId && !tour.is_public) {
        throw new TourOwnershipError();
      }
      return tour;
    }
  }
  return memoryTours.get(tourId) ?? null;
}

export async function resolvePublicTour(slugOrId: string) {
  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('tours')
      .select('*, tour_scenes(*, tour_hotspots(*))')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .eq('status', 'published')
      .maybeSingle();
    if (!error && data) return data;
  }
  const found = Array.from(memoryTours.values()).find(
    (t) => (t.slug === slugOrId || t.id === slugOrId) && t.status === 'published'
  );
  return found ?? null;
}

export async function saveTour(tourId: string, payload: Record<string, any>, userId?: string, role?: string) {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data: existing } = await admin.from('tours').select('id, created_by').eq('id', tourId).maybeSingle();
    const isAdmin = role === 'super_admin' || role === 'admin';

    if (existing && userId && !isAdmin && existing.created_by && existing.created_by !== userId) {
      throw new TourOwnershipError();
    }

    const row = {
      id: tourId,
      title: payload.title || payload.name || 'Untitled Virtual Tour',
      slug: payload.slug || tourId,
      project_id: payload.projectId || payload.project_id || null,
      status: payload.status || 'draft',
      settings: payload.settings || {},
      updated_at: now,
      ...(existing ? {} : { created_by: userId || null }),
    };

    const { data, error } = await admin.from('tours').upsert(row).select('*').single();
    if (!error && data) return data;
  }

  const saved = { ...(memoryTours.get(tourId) || {}), ...payload, id: tourId, updatedAt: now };
  memoryTours.set(tourId, saved);
  return saved;
}

export async function getTourSettings(tourId: string, userId?: string, role?: string) {
  const tour = await getTour(tourId, userId, role);
  return tour?.settings ?? {};
}

export async function saveTourSettings(
  tourId: string,
  settings: Record<string, any>,
  userId?: string,
  role?: string
) {
  return saveTour(tourId, { settings }, userId, role);
}

export async function getTourViews(tourId: string): Promise<{ tourId: string; views: number }> {
  if (isSupabaseAdminConfigured()) {
    const { data } = await getSupabaseAdmin()
      .from('tours')
      .select('settings')
      .eq('id', tourId)
      .maybeSingle();
    const views = Number(data?.settings?.views ?? 0);
    return { tourId, views };
  }
  return { tourId, views: memoryViews.get(tourId) ?? 0 };
}

export async function onTourView(tourId: string): Promise<{ tourId: string; views: number }> {
  const current = await getTourViews(tourId);
  const nextViews = current.views + 1;
  memoryViews.set(tourId, nextViews);

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data } = await admin.from('tours').select('settings').eq('id', tourId).maybeSingle();
    if (data) {
      await admin
        .from('tours')
        .update({ settings: { ...(data.settings || {}), views: nextViews } })
        .eq('id', tourId);
    }
  }
  return { tourId, views: nextViews };
}
