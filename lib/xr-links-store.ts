import { hashPasscode } from '@/lib/xr/passcode';

export interface XRLinkRecord {
  id: string;
  name: string;
  slug: string;
  projectId: string;
  sceneId?: string;
  modelUrl?: string;
  thumbnailUrl?: string;
  environment?: string;
  arPlacement?: string;
  status: 'active' | 'draft' | 'archived' | 'expired';
  passwordProtected: boolean;
  accessPasswordHash?: string;
  expiresAt?: string;
  engineType?: string;
  entitiesCount?: number;
  fileSizeMB?: number;
  formats?: string[];
  views: number;
  createdAt: string;
  updatedAt: string;
}

export const XR_LINKS_DB: XRLinkRecord[] = [
  {
    id: 'xr-link-pavilion',
    name: 'VizTR Architectural Pavilion',
    slug: 'viztr-pavilion',
    projectId: 'proj-viztr-showcase',
    environment: 'studio',
    arPlacement: 'floor',
    status: 'active',
    passwordProtected: false,
    engineType: 'three',
    formats: ['glb', 'usdz'],
    views: 128,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `xr-${Date.now().toString(36)}`
  );
}

export function buildXRLinkRecord(
  input: Partial<XRLinkRecord> & {
    name: string;
    projectId: string;
    accessPassword?: string;
  }
): XRLinkRecord {
  const now = new Date().toISOString();
  const id = input.id || `xr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const slug = input.slug ? slugify(input.slug) : `${slugify(input.name)}-${id.slice(-4)}`;
  const accessPasswordHash = input.accessPassword
    ? hashPasscode(input.accessPassword)
    : input.accessPasswordHash;

  return {
    id,
    name: input.name,
    slug,
    projectId: input.projectId,
    sceneId: input.sceneId,
    modelUrl: input.modelUrl,
    thumbnailUrl: input.thumbnailUrl,
    environment: input.environment || 'studio',
    arPlacement: input.arPlacement || 'floor',
    status: input.status || 'active',
    passwordProtected: Boolean(input.passwordProtected || accessPasswordHash),
    accessPasswordHash,
    expiresAt: input.expiresAt,
    engineType: input.engineType || 'three',
    entitiesCount: input.entitiesCount ?? 0,
    fileSizeMB: input.fileSizeMB ?? 0,
    formats: input.formats || ['glb'],
    views: input.views ?? 0,
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

export async function getXRLinksFromDB(): Promise<XRLinkRecord[]> {
  return [...XR_LINKS_DB];
}

export async function getXRLinkBySlug(slug: string): Promise<XRLinkRecord | null> {
  const normalized = slug.trim().toLowerCase();
  return (
    XR_LINKS_DB.find(
      (item) => item.slug.toLowerCase() === normalized || item.id === slug
    ) || null
  );
}

export async function saveXRLinkToDB(record: XRLinkRecord): Promise<XRLinkRecord> {
  const idx = XR_LINKS_DB.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    XR_LINKS_DB[idx] = { ...record, updatedAt: new Date().toISOString() };
    return XR_LINKS_DB[idx];
  }
  XR_LINKS_DB.unshift(record);
  return record;
}

export async function deleteXRLinkFromDB(id: string): Promise<boolean> {
  const idx = XR_LINKS_DB.findIndex((item) => item.id === id);
  if (idx < 0) return false;
  XR_LINKS_DB.splice(idx, 1);
  return true;
}
