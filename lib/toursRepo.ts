import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { getTourByIdOrSlug, type TourSummary } from '@/lib/tourCollaboration';
import type { TourScope } from '@/lib/tourScope';

export class TourOwnershipError extends Error {
  statusCode = 403;
  constructor(message = 'Forbidden: you do not own this tour') {
    super(message);
    this.name = 'TourOwnershipError';
  }
}

export interface TourRoomNode {
  id: string;
  name: string;
  panoramaUrl: string;
  thumbnailUrl: string;
  initialYaw?: number;
  initialPitch?: number;
  featured?: boolean;
  defaultHotspots?: Array<Record<string, unknown> & { id: string }>;
}

export interface TourSettingsRecord {
  live: boolean;
  publicUrl: string;
  features: Record<string, boolean>;
  theme: Record<string, string>;
  accessLevel: 'public' | 'private';
  version: number;
  vted?: Record<string, unknown>;
}

interface PersistedTourGraph {
  id: string;
  slug: string;
  title: string;
  status: 'published' | 'draft';
  version: number;
  views: number;
  rooms: TourRoomNode[];
  settings: TourSettingsRecord;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const GRAPHS_PATH = path.resolve(DATA_DIR, 'viztr-tour-graphs.json');
let memoryGraphs: Record<string, PersistedTourGraph> | null = null;

function assertSafePath(target: string): void {
  const base = DATA_DIR.endsWith(path.sep) ? DATA_DIR : `${DATA_DIR}${path.sep}`;
  if (!path.resolve(target).startsWith(base)) {
    throw new Error('Tour graph path escapes allowed data directory');
  }
}

function defaultRoomsForTour(summary: TourSummary): TourRoomNode[] {
  const slug = summary.slug;
  return [
    {
      id: `${slug}-atrium`,
      name: `${summary.title.split('—')[0].trim()} · Main Salon`,
      panoramaUrl: summary.thumbnail_url || '/images/viztr/xr-virtual-tour.jpg',
      thumbnailUrl: summary.thumbnail_url || '/images/viztr/xr-virtual-tour.jpg',
      initialYaw: 0,
      initialPitch: 0,
      featured: true,
      defaultHotspots: [
        {
          id: 'hs-to-terrace',
          kind: 'nav',
          yaw: 0.48,
          pitch: -0.04,
          label: 'Step onto Twilight Terrace',
          targetRoomId: `${slug}-terrace`,
        },
        {
          id: 'hs-material-spec',
          kind: 'info',
          yaw: -0.62,
          pitch: 0.08,
          label: 'Board-Formed Concrete & Acoustic Glazing',
          description: 'Physically calibrated 16K equirectangular studio pass delivered via VizTR Virtual Tour.',
        },
      ],
    },
    {
      id: `${slug}-terrace`,
      name: 'Cantilevered Twilight Terrace',
      panoramaUrl: '/images/viztr/hero-pavilion.jpg',
      thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
      initialYaw: -0.25,
      initialPitch: 0,
      defaultHotspots: [
        {
          id: 'hs-back-salon',
          kind: 'nav',
          yaw: -2.4,
          pitch: -0.05,
          label: 'Return to Main Salon',
          targetRoomId: `${slug}-atrium`,
        },
        {
          id: 'hs-to-gallery',
          kind: 'nav',
          yaw: 0.9,
          pitch: 0.02,
          label: 'Upper Travertine Gallery',
          targetRoomId: `${slug}-gallery`,
        },
      ],
    },
    {
      id: `${slug}-gallery`,
      name: 'Double-Height Travertine Gallery',
      panoramaUrl: '/images/viztr/studio-interior.jpg',
      thumbnailUrl: '/images/viztr/studio-interior.jpg',
      initialYaw: 0.15,
      initialPitch: -0.03,
      defaultHotspots: [
        {
          id: 'hs-back-main',
          kind: 'nav',
          yaw: -1.8,
          pitch: -0.06,
          label: 'Return to Main Salon',
          targetRoomId: `${slug}-atrium`,
        },
      ],
    },
  ];
}

function defaultSettings(slug: string, isLive = true, isPrivate = false): TourSettingsRecord {
  return {
    live: isLive,
    publicUrl: `/virtual-tour/${slug}`,
    features: {
      gyroscope: true,
      floorplan: true,
      comments: true,
      hotspots: true,
    },
    theme: {
      accent: '#63D7E8',
      surface: '#101316',
    },
    accessLevel: isPrivate ? 'private' : 'public',
    version: 1,
  };
}

function loadGraphs(): Record<string, PersistedTourGraph> {
  if (memoryGraphs) return memoryGraphs;
  try {
    assertSafePath(GRAPHS_PATH);
    if (fs.existsSync(GRAPHS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(GRAPHS_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        memoryGraphs = parsed as Record<string, PersistedTourGraph>;
        return memoryGraphs;
      }
    }
  } catch {
    // Fall through to clean in-memory store
  }
  memoryGraphs = {};
  return memoryGraphs;
}

function writeGraphs(store: Record<string, PersistedTourGraph>): void {
  memoryGraphs = store;
  try {
    assertSafePath(GRAPHS_PATH);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = path.resolve(DATA_DIR, `.viztr-tour-graphs.${process.pid}.${Date.now()}.tmp`);
    assertSafePath(tmp);
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, GRAPHS_PATH);
  } catch {
    // Keep memory state active if filesystem is read-only
  }
}

function resolveKey(input: string | TourScope | undefined): string {
  if (!input) return '';
  if (typeof input === 'string') return input.trim();
  return (input.tourId || input.slug || input.experienceId || input.projectId || '').trim();
}

async function resolveLocalGraph(key: string): Promise<PersistedTourGraph | null> {
  if (!key) return null;
  const store = loadGraphs();
  if (store[key]) return store[key];

  const byMatch = Object.values(store).find((g) => g.id === key || g.slug === key);
  if (byMatch) return byMatch;

  const summary = await getTourByIdOrSlug(key);
  if (!summary) return null;

  const graph: PersistedTourGraph = {
    id: summary.id,
    slug: summary.slug,
    title: summary.title,
    status: summary.is_live ? 'published' : 'draft',
    version: 1,
    views: 0,
    rooms: defaultRoomsForTour(summary),
    settings: defaultSettings(summary.slug, summary.is_live, summary.access_level === 'private'),
    updatedAt: summary.updated_at || new Date().toISOString(),
  };
  store[summary.slug] = graph;
  writeGraphs(store);
  return graph;
}

export async function getTour(scopeOrId: string | TourScope, userId?: string, role?: string) {
  const key = resolveKey(scopeOrId);
  const ownerId = typeof scopeOrId === 'object' ? scopeOrId.ownerId || userId : userId;

  if (isSupabaseAdminConfigured() && key) {
    const admin = getSupabaseAdmin();
    const { data: tour, error } = await admin
      .from('tours')
      .select('*, tour_scenes(*, tour_hotspots(*))')
      .or(`id.eq.${key},slug.eq.${key}`)
      .maybeSingle();

    if (!error && tour) {
      const isAdmin = role === 'super_admin' || role === 'admin';
      if (ownerId && !isAdmin && tour.created_by && tour.created_by !== ownerId && !tour.is_public) {
        throw new TourOwnershipError();
      }
      return tour;
    }
  }

  return resolveLocalGraph(key);
}

export async function resolvePublicTour(scopeOrId: string | TourScope) {
  const key = resolveKey(scopeOrId);
  if (!key) return null;

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('tours')
      .select('*, tour_scenes(*, tour_hotspots(*))')
      .or(`slug.eq.${key},id.eq.${key}`)
      .eq('status', 'published')
      .maybeSingle();
    if (!error && data) return data;
  }

  const graph = await resolveLocalGraph(key);
  if (!graph) return null;
  if (!graph.settings.live || graph.settings.accessLevel === 'private') {
    return null;
  }
  return graph;
}

export async function saveTour(
  roomsOrId: TourRoomNode[] | string,
  versionOrPayload: number | Record<string, unknown>,
  scopeOrUserId?: TourScope | string,
  role?: string
) {
  const now = new Date().toISOString();

  // Signature A: saveTour(rooms[], version, scope) from /api/tour PUT
  if (Array.isArray(roomsOrId)) {
    const scope = (typeof scopeOrUserId === 'object' ? scopeOrUserId : {}) as TourScope;
    const key = resolveKey(scope) || `tour-${Date.now().toString(36)}`;
    const existing = await resolveLocalGraph(key);
    const slug = scope.slug || existing?.slug || key;
    const id = existing?.id || scope.tourId || slug;
    const version = typeof versionOrPayload === 'number' ? versionOrPayload : (existing?.version ?? 0) + 1;

    const updated: PersistedTourGraph = {
      id,
      slug,
      title: scope.title || existing?.title || 'Untitled Virtual Tour',
      status: existing?.status || 'published',
      version,
      views: existing?.views ?? 0,
      rooms: roomsOrId,
      settings: existing?.settings || defaultSettings(slug, true, false),
      updatedAt: now,
    };
    const store = loadGraphs();
    store[slug] = updated;
    writeGraphs(store);
    return updated;
  }

  // Signature B: saveTour(tourId, payload, userId, role)
  const tourId = roomsOrId;
  const payload = (typeof versionOrPayload === 'object' ? versionOrPayload : {}) as Record<string, unknown>;
  const userId = typeof scopeOrUserId === 'string' ? scopeOrUserId : undefined;

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data: existing } = await admin.from('tours').select('id, created_by').eq('id', tourId).maybeSingle();
    const isAdmin = role === 'super_admin' || role === 'admin';
    if (existing && userId && !isAdmin && existing.created_by && existing.created_by !== userId) {
      throw new TourOwnershipError();
    }
    const row = {
      id: tourId,
      title: String(payload.title || payload.name || 'Untitled Virtual Tour'),
      slug: String(payload.slug || tourId),
      project_id: payload.projectId || payload.project_id || null,
      status: String(payload.status || 'draft'),
      settings: payload.settings || {},
      updated_at: now,
      ...(existing ? {} : { created_by: userId || null }),
    };
    const { data, error } = await admin.from('tours').upsert(row).select('*').single();
    if (!error && data) return data;
  }

  const existingLocal = await resolveLocalGraph(tourId);
  const slug = String(payload.slug || existingLocal?.slug || tourId);
  const updated: PersistedTourGraph = {
    id: existingLocal?.id || tourId,
    slug,
    title: String(payload.title || existingLocal?.title || 'Untitled Virtual Tour'),
    status: payload.status === 'draft' ? 'draft' : existingLocal?.status || 'published',
    version: (existingLocal?.version ?? 0) + 1,
    views: existingLocal?.views ?? 0,
    rooms: Array.isArray(payload.rooms) ? (payload.rooms as TourRoomNode[]) : existingLocal?.rooms || [],
    settings: (payload.settings as TourSettingsRecord) || existingLocal?.settings || defaultSettings(slug),
    updatedAt: now,
  };
  const store = loadGraphs();
  store[slug] = updated;
  writeGraphs(store);
  return updated;
}

export async function getTourSettings(scopeOrId: string | TourScope, userId?: string, role?: string) {
  const key = resolveKey(scopeOrId);
  const tour = await getTour(scopeOrId, userId, role);
  const slug = tour?.slug || key || 'obsidian-pavilion-tour';
  const settings: TourSettingsRecord =
    tour?.settings && typeof tour.settings === 'object'
      ? { ...defaultSettings(slug), ...tour.settings }
      : defaultSettings(slug);

  return {
    id: tour?.id || slug,
    slug,
    settings,
  };
}

export async function saveTourSettings(
  settingsOrId: Partial<TourSettingsRecord> | string,
  scopeOrSettings: TourScope | Partial<TourSettingsRecord>,
  userId?: string,
  role?: string
) {
  // Signature A: saveTourSettings(settingsObj, scope) from /api/tour/settings PUT
  if (typeof settingsOrId === 'object') {
    const scope = scopeOrSettings as TourScope;
    const key = resolveKey(scope) || 'obsidian-pavilion-tour';
    const existing = await resolveLocalGraph(key);
    const slug = existing?.slug || scope.slug || key;
    const mergedSettings: TourSettingsRecord = {
      ...(existing?.settings || defaultSettings(slug)),
      ...settingsOrId,
    };

    const updated: PersistedTourGraph = {
      id: existing?.id || slug,
      slug,
      title: existing?.title || scope.title || 'Virtual Tour',
      status: mergedSettings.live ? 'published' : 'draft',
      version: mergedSettings.version,
      views: existing?.views ?? 0,
      rooms: existing?.rooms || [],
      settings: mergedSettings,
      updatedAt: new Date().toISOString(),
    };
    const store = loadGraphs();
    store[slug] = updated;
    writeGraphs(store);
    return { id: updated.id, slug: updated.slug, settings: updated.settings };
  }

  // Signature B: saveTourSettings(tourId, settings, userId, role)
  return saveTour(settingsOrId, { settings: scopeOrSettings }, userId, role);
}

export async function getTourViews(scopeOrId: string | TourScope): Promise<{ id: string; slug: string; views: number }> {
  const key = resolveKey(scopeOrId) || 'default';
  if (isSupabaseAdminConfigured() && key !== 'default') {
    const { data } = await getSupabaseAdmin()
      .from('tours')
      .select('id, slug, settings')
      .or(`id.eq.${key},slug.eq.${key}`)
      .maybeSingle();
    if (data) {
      return {
        id: data.id,
        slug: data.slug || key,
        views: Number(data.settings?.views ?? 0),
      };
    }
  }
  const graph = await resolveLocalGraph(key);
  return {
    id: graph?.id || key,
    slug: graph?.slug || key,
    views: graph?.views ?? 0,
  };
}

export async function onTourView(scopeOrId: string | TourScope): Promise<{ id: string; slug: string; views: number }> {
  const key = resolveKey(scopeOrId) || 'default';
  const current = await getTourViews(scopeOrId);
  const nextViews = current.views + 1;

  if (isSupabaseAdminConfigured() && key !== 'default') {
    const admin = getSupabaseAdmin();
    const { data } = await admin.from('tours').select('id, slug, settings').or(`id.eq.${key},slug.eq.${key}`).maybeSingle();
    if (data) {
      await admin
        .from('tours')
        .update({ settings: { ...(data.settings || {}), views: nextViews } })
        .eq('id', data.id);
      return { id: data.id, slug: data.slug || key, views: nextViews };
    }
  }

  const graph = await resolveLocalGraph(key);
  if (graph) {
    graph.views = nextViews;
    const store = loadGraphs();
    store[graph.slug] = graph;
    writeGraphs(store);
    return { id: graph.id, slug: graph.slug, views: nextViews };
  }

  return { id: current.id, slug: current.slug, views: nextViews };
}
