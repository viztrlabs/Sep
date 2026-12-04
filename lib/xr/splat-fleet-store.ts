import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export interface SplatFleetRecord {
  id: string;
  slug: string;
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  scale: number;
  projectId?: string;
  format: 'spz' | 'ply' | 'sog' | 'splat';
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_RECORDS: SplatFleetRecord[] = [
  {
    id: 'splat-pavilion-01',
    slug: 'pavilion-site',
    title: 'VizTR Architectural Pavilion',
    splatUrl: '/splats/pavilion-site.spz',
    scale: 1,
    format: 'spz',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const memoryFleet = new Map<string, SplatFleetRecord>(
  DEFAULT_RECORDS.map((r) => [r.id, r])
);

export async function listSplatRecords(): Promise<SplatFleetRecord[]> {
  return Array.from(memoryFleet.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getSplatBySlug(slug: string): Promise<SplatFleetRecord | null> {
  const normalized = slug.trim().toLowerCase();
  for (const record of memoryFleet.values()) {
    if (record.slug.toLowerCase() === normalized || record.id === slug) {
      return record;
    }
  }
  return null;
}

export async function upsertSplatRecord(input: {
  id?: string;
  slug: string;
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  scale?: number;
  projectId?: string;
  format?: 'spz' | 'ply' | 'sog' | 'splat';
}): Promise<SplatFleetRecord> {
  const now = new Date().toISOString();
  const existing =
    (input.id ? memoryFleet.get(input.id) : null) ||
    Array.from(memoryFleet.values()).find((r) => r.slug === input.slug);

  const safeSplatUrl = enforceHttpsAssetUrl(input.splatUrl);
  if (!safeSplatUrl) {
    throw new Error('Invalid or insecure splat asset URL');
  }
  const safeColliderUrl = input.colliderUrl
    ? enforceHttpsAssetUrl(input.colliderUrl) || undefined
    : undefined;

  const record: SplatFleetRecord = {
    id: existing?.id || input.id || `splat-${Date.now().toString(36)}`,
    slug: input.slug,
    title: input.title,
    splatUrl: safeSplatUrl,
    colliderUrl: safeColliderUrl,
    scale: input.scale ?? 1,
    projectId: input.projectId,
    format: input.format || 'spz',
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  memoryFleet.set(record.id, record);
  return record;
}

export async function deleteSplatRecord(id: string): Promise<boolean> {
  return memoryFleet.delete(id);
}
