import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import type { VtedProject } from '@/lib/vted-types';

const memoryProjects = new Map<string, VtedProject>();

function mapRowToProject(row: any): VtedProject {
  return {
    id: row.id,
    name: row.name,
    tourId: row.metadata?.tourId || row.slug || 'default',
    author: row.metadata?.author || row.lead_owner_id || 'VizTR Studio',
    sceneCount: Number(row.metadata?.sceneCount ?? 0),
    status: row.status === 'published' || row.status === 'delivered' ? 'published' : 'draft',
    thumbnailUrl: row.cover_image_url || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  } as VtedProject;
}

export async function getProjects(): Promise<VtedProject[]> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(200);
    if (!error && Array.isArray(data)) {
      return data.map(mapRowToProject);
    }
  }
  return Array.from(memoryProjects.values());
}

export async function getProject(id: string): Promise<VtedProject | null> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!error && data) return mapRowToProject(data);
  }
  return memoryProjects.get(id) ?? null;
}

export async function createProject(input: Partial<VtedProject> & { name: string }): Promise<VtedProject> {
  const now = new Date().toISOString();
  const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`;

  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .insert({
        code: `VIZTR-${Date.now().toString().slice(-5)}`,
        name: input.name,
        slug,
        status: input.status === 'published' ? 'delivered' : 'in_progress',
        cover_image_url: input.thumbnailUrl || null,
        metadata: {
          tourId: input.tourId || 'default',
          author: input.author || 'VizTR Studio',
          sceneCount: input.sceneCount ?? 0,
        },
      })
      .select('*')
      .single();

    if (!error && data) return mapRowToProject(data);
  }

  const project: VtedProject = {
    id: `proj_${Date.now()}`,
    name: input.name,
    tourId: input.tourId || 'default',
    author: input.author || 'VizTR Studio',
    sceneCount: input.sceneCount ?? 0,
    status: input.status || 'draft',
    thumbnailUrl: input.thumbnailUrl,
    createdAt: now,
    updatedAt: now,
  } as VtedProject;
  memoryProjects.set(project.id, project);
  return project;
}

export async function updateProject(id: string, patch: Partial<VtedProject>): Promise<VtedProject | null> {
  if (isSupabaseAdminConfigured()) {
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) updateData.name = patch.name;
    if (patch.thumbnailUrl !== undefined) updateData.cover_image_url = patch.thumbnailUrl;
    if (patch.status !== undefined) {
      updateData.status = patch.status === 'published' ? 'delivered' : 'in_progress';
    }

    const { data, error } = await getSupabaseAdmin()
      .from('projects')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (!error && data) return mapRowToProject(data);
  }

  const existing = memoryProjects.get(id);
  if (!existing) return null;
  const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  memoryProjects.set(id, updated);
  return updated;
}

export async function deleteProject(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const { error } = await getSupabaseAdmin().from('projects').delete().eq('id', id);
    if (!error) return true;
  }
  return memoryProjects.delete(id);
}
