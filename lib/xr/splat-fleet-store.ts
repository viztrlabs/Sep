import fs from 'node:fs/promises';
import path from 'node:path';

export interface SplatFleetRecord {
  id: string;
  slug: string;
  title: string;
  splatUrl: string;
  colliderUrl?: string;
  scale: number;
  projectId?: string;
  format: 'spz' | 'ply' | 'splat' | 'sog';
  createdAt: string;
}

const REGISTRY_PATH = path.join(process.cwd(), '.data', 'splats', 'registry.json');

const DEFAULT_SPLATS: SplatFleetRecord[] = [
  {
    id: 'splat-obsidian-pavilion',
    slug: 'obsidian-pavilion',
    title: 'Obsidian Pavilion (SparkJS 2.0)',
    splatUrl: 'https://huggingface.co/cakewalk/splat-data/resolve/main/train.splat',
    scale: 1,
    projectId: 'proj_smart_luxury_villa',
    format: 'splat',
    createdAt: '2026-12-03T12:00:00.000Z',
  },
];

export async function listSplatRecords(): Promise<SplatFleetRecord[]> {
  try {
    const raw = await fs.readFile(REGISTRY_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Seed defaults if registry does not exist yet
  }
  await saveSplatRecords(DEFAULT_SPLATS);
  return DEFAULT_SPLATS;
}

export async function saveSplatRecords(records: SplatFleetRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(REGISTRY_PATH), { recursive: true });
  await fs.writeFile(REGISTRY_PATH, JSON.stringify(records, null, 2), 'utf8');
}

export async function getSplatBySlug(slug: string): Promise<SplatFleetRecord | null> {
  const records = await listSplatRecords();
  const key = slug.trim().toLowerCase();
  return records.find((r) => r.slug.toLowerCase() === key || r.id.toLowerCase() === key) || null;
}

export async function upsertSplatRecord(
  input: Omit<SplatFleetRecord, 'id' | 'createdAt'> & { id?: string }
): Promise<SplatFleetRecord> {
  const records = await listSplatRecords();
  const cleanSlug = input.slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '') || `splat-${Date.now()}`;

  const existingIdx = records.findIndex(
    (r) => r.slug.toLowerCase() === cleanSlug || (input.id && r.id === input.id)
  );

  const record: SplatFleetRecord = {
    id: input.id || (existingIdx >= 0 ? records[existingIdx].id : `splat-${Date.now()}`),
    slug: cleanSlug,
    title: input.title,
    splatUrl: input.splatUrl,
    colliderUrl: input.colliderUrl || undefined,
    scale: Number.isFinite(input.scale) && input.scale > 0 ? input.scale : 1,
    projectId: input.projectId || undefined,
    format: input.format || 'spz',
    createdAt: existingIdx >= 0 ? records[existingIdx].createdAt : new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    records[existingIdx] = record;
  } else {
    records.unshift(record);
  }
  await saveSplatRecords(records);
  return record;
}

export async function deleteSplatRecord(idOrSlug: string): Promise<boolean> {
  const records = await listSplatRecords();
  const key = idOrSlug.toLowerCase();
  const next = records.filter((r) => r.id.toLowerCase() !== key && r.slug.toLowerCase() !== key);
  if (next.length === records.length) return false;
  await saveSplatRecords(next);
  return true;
}
