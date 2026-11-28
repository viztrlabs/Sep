import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { hashPasswordScrypt } from '@/lib/security/crypto';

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
  passwordProtected?: boolean;
  accessPasswordHash?: string;
  expiresAt?: string;
  engineType?: string;
  entitiesCount?: number;
  fileSizeMB?: number;
  formats?: string[];
  status: 'active' | 'draft' | 'archived';
  views: number;
  createdAt: string;
  updatedAt: string;
}

export const XR_LINKS_DB: XRLinkRecord[] = [];

export function toDbRow(record: XRLinkRecord) {
  return {
    id: record.id,
    project_id: record.projectId,
    title: record.name,
    slug: record.slug,
    service_type:
      record.engineType === 'splat'
        ? 'vizsplat'
        : record.engineType === 'marzipano'
          ? 'virtual_tour'
          : record.arPlacement
            ? 'webar'
            : 'webxr',
    status: record.status === 'active' ? 'published' : record.status,
    thumbnail_url: record.thumbnailUrl || null,
    is_public: !record.passwordProtected,
    config: {
      sceneId: record.sceneId,
      modelUrl: record.modelUrl,
      environment: record.environment,
      arPlacement: record.arPlacement,
      passwordProtected: Boolean(record.passwordProtected),
      accessPasswordHash: record.accessPasswordHash,
      expiresAt: record.expiresAt,
      engineType: record.engineType,
      entitiesCount: record.entitiesCount ?? 0,
      fileSizeMB: record.fileSizeMB ?? 0,
      formats: record.formats ?? [],
      views: record.views ?? 0,
    },
    updated_at: new Date().toISOString(),
  };
}

export function fromDbRow(row: any): XRLinkRecord {
  const cfg = (row.config && typeof row.config === 'object' ? row.config : {}) as Record<string, any>;
  return {
    id: row.id,
    name: row.title || row.name || 'Untitled XR Experience',
    slug: row.slug,
    projectId: row.project_id,
    sceneId: cfg.sceneId,
    modelUrl: cfg.modelUrl,
    thumbnailUrl: row.thumbnail_url || undefined,
    environment: cfg.environment,
    arPlacement: cfg.arPlacement,
    passwordProtected: Boolean(cfg.passwordProtected),
    accessPasswordHash: cfg.accessPasswordHash,
    expiresAt: cfg.expiresAt,
    engineType: cfg.engineType || row.service_type,
    entitiesCount: Number(cfg.entitiesCount ?? 0),
    fileSizeMB: Number(cfg.fileSizeMB ?? 0),
    formats: Array.isArray(cfg.formats) ? cfg.formats : [],
    status: row.status === 'published' ? 'active' : row.status === 'archived' ? 'archived' : 'draft',
    views: Number(cfg.views ?? 0),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

export function buildXRLinkRecord(input: Partial<XRLinkRecord> & { name: string; projectId: string; accessPassword?: string }): XRLinkRecord {
  const now = new Date().toISOString();
  const baseSlug = (input.slug || input.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);

  return {
    id: input.id || `xr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: input.name,
    slug: baseSlug || `xr-${Date.now().toString(36)}`,
    projectId: input.projectId,
    sceneId: input.sceneId,
    modelUrl: input.modelUrl,
    thumbnailUrl: input.thumbnailUrl,
    environment: input.environment || 'studio',
    arPlacement: input.arPlacement || 'floor',
    passwordProtected: Boolean(input.passwordProtected && input.accessPassword),
    accessPasswordHash: input.accessPassword ? hashPasswordScrypt(input.accessPassword) : input.accessPasswordHash,
    expiresAt: input.expiresAt,
    engineType: input.engineType || 'webxr',
    entitiesCount: input.entitiesCount ?? 0,
    fileSizeMB: input.fileSizeMB ?? 0,
    formats: input.formats ?? ['glb'],
    status: input.status || 'active',
    views: input.views ?? 0,
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

export async function getXRLinksFromDB(): Promise<XRLinkRecord[]> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('experiences')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(200);
    if (!error && Array.isArray(data)) {
      return data.map(fromDbRow);
    }
  }
  return [...XR_LINKS_DB];
}

export async function getXRLinkBySlug(slug: string): Promise<XRLinkRecord | null> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('experiences')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (!error && data) return fromDbRow(data);
  }
  return XR_LINKS_DB.find((l) => l.slug === slug) ?? null;
}

export async function saveXRLinkToDB(record: XRLinkRecord): Promise<XRLinkRecord> {
  if (isSupabaseAdminConfigured()) {
    const row = toDbRow(record);
    const { data, error } = await getSupabaseAdmin()
      .from('experiences')
      .upsert(row, { onConflict: 'slug' })
      .select('*')
      .single();
    if (!error && data) return fromDbRow(data);
  }
  const idx = XR_LINKS_DB.findIndex((l) => l.id === record.id || l.slug === record.slug);
  if (idx >= 0) XR_LINKS_DB[idx] = record;
  else XR_LINKS_DB.unshift(record);
  return record;
}

export async function deleteXRLinkFromDB(idOrSlug: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const { error } = await getSupabaseAdmin()
      .from('experiences')
      .delete()
      .or(`id.eq.${idOrSlug},slug.eq.${idOrSlug}`);
    if (!error) return true;
  }
  const idx = XR_LINKS_DB.findIndex((l) => l.id === idOrSlug || l.slug === idOrSlug);
  if (idx >= 0) {
    XR_LINKS_DB.splice(idx, 1);
    return true;
  }
  return false;
}
