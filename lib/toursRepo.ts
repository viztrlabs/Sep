import type { TourScope } from './tourScope';

export class TourOwnershipError extends Error {
  constructor(message = 'You do not have permission to modify this tour') {
    super(message);
    this.name = 'TourOwnershipError';
  }
}

export interface StoredTour {
  id: string;
  slug: string;
  title: string;
  rooms: any[];
  version: number;
  projectId?: string;
  experienceId?: string;
  ownerId?: string;
  isPublic?: boolean;
  status?: 'draft' | 'published' | 'live';
  updatedAt: string;
}

export interface StoredTourSettings {
  title?: string;
  isPublic?: boolean;
  status?: 'draft' | 'published' | 'live';
  autoRotate?: boolean;
  showFloorplan?: boolean;
  brandingLogoUrl?: string;
  [key: string]: any;
}

const tourStore = new Map<string, StoredTour>([
  [
    'default',
    {
      id: 'default',
      slug: 'default',
      title: 'VizTR Architectural Showcase Tour',
      rooms: [],
      version: 1,
      isPublic: true,
      status: 'live',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
]);

const settingsStore = new Map<string, StoredTourSettings>();
const viewsStore = new Map<string, { total: number; lastViewedAt: string | null }>();

function resolveKey(scope?: TourScope | string): string {
  if (!scope) return 'default';
  if (typeof scope === 'string') return scope || 'default';
  return scope.tourId || scope.slug || scope.experienceId || scope.projectId || 'default';
}

export async function getTour(scope?: TourScope | string): Promise<StoredTour | null> {
  const key = resolveKey(scope);
  return tourStore.get(key) || tourStore.get('default') || null;
}

export async function resolvePublicTour(scope?: TourScope | string): Promise<StoredTour | null> {
  const tour = await getTour(scope);
  if (!tour) return null;
  if (tour.isPublic === false) return null;
  return tour;
}

export async function saveTour(
  rooms: any[],
  version = 1,
  scope?: TourScope
): Promise<StoredTour> {
  const key = resolveKey(scope);
  const existing = tourStore.get(key);
  const updated: StoredTour = {
    id: existing?.id || key,
    slug: scope?.slug || existing?.slug || key,
    title: scope?.title || existing?.title || 'Untitled Virtual Tour',
    rooms,
    version: version + 1,
    projectId: scope?.projectId ?? existing?.projectId,
    experienceId: scope?.experienceId ?? existing?.experienceId,
    ownerId: scope?.ownerId ?? existing?.ownerId,
    isPublic: existing?.isPublic ?? true,
    status: existing?.status ?? 'live',
    updatedAt: new Date().toISOString(),
  };
  tourStore.set(key, updated);
  return updated;
}

export async function getTourSettings(scope?: TourScope | string): Promise<StoredTourSettings> {
  const key = resolveKey(scope);
  return (
    settingsStore.get(key) || {
      title: 'VizTR Virtual Tour',
      isPublic: true,
      status: 'live',
      autoRotate: false,
      showFloorplan: true,
    }
  );
}

export async function saveTourSettings(
  settings: StoredTourSettings,
  scope?: TourScope | string
): Promise<StoredTourSettings> {
  const key = resolveKey(scope);
  const merged = { ...(await getTourSettings(scope)), ...settings };
  settingsStore.set(key, merged);
  return merged;
}

export async function getTourViews(
  scope?: TourScope | string
): Promise<{ total: number; lastViewedAt: string | null }> {
  const key = resolveKey(scope);
  return viewsStore.get(key) || { total: 0, lastViewedAt: null };
}

export async function onTourView(
  scope?: TourScope | string
): Promise<{ total: number; lastViewedAt: string }> {
  const key = resolveKey(scope);
  const current = viewsStore.get(key) || { total: 0, lastViewedAt: null };
  const next = {
    total: current.total + 1,
    lastViewedAt: new Date().toISOString(),
  };
  viewsStore.set(key, next);
  return next;
}
