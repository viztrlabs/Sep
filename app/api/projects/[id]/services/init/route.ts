import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

const CONVERTED_PROJECTS_FILE = path.join(process.cwd(), '.data', 'converted-projects.json');

export const DEFAULT_STUDIO_XR_SERVICES = [
  { id: 'svc-stills', serviceKey: 'stills', title: '8K Still Renders', status: 'active', progress: 0 },
  { id: 'svc-cinema', serviceKey: 'cinema', title: 'Walkthrough Cinema', status: 'active', progress: 0 },
  { id: 'svc-webxr', serviceKey: 'webxr', title: 'Interactive WebXR', status: 'active', progress: 0 },
  { id: 'svc-webar', serviceKey: 'webar', title: 'Tabletop AR', status: 'active', progress: 0 },
  { id: 'svc-tour', serviceKey: 'virtual-tour', title: 'Virtual Tour', status: 'active', progress: 0 },
  { id: 'svc-vizsplat', serviceKey: 'vizsplat', title: 'VizSplat', status: 'active', progress: 0 },
];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAuth(request, ['super_admin', 'admin', 'editor', 'team']);
  if (guard.error) return guard.error;

  const { id } = await context.params;
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    const db = getSupabaseAdmin();
    if (db) {
      try {
        await db.from('projects').upsert(
          {
            id,
            code: id,
            title: `Commission ${id}`,
            status: 'active',
            updated_at: now,
          },
          { onConflict: 'id' }
        );
      } catch {
        // Non-fatal fallback to local JSON store
      }
    }
  }

  try {
    await fs.mkdir(path.dirname(CONVERTED_PROJECTS_FILE), { recursive: true });
    let existing: Array<Record<string, unknown>> = [];
    try {
      const raw = await fs.readFile(CONVERTED_PROJECTS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    } catch {
      existing = [];
    }

    const found = existing.find((p) => p.id === id || p.code === id);
    const updatedProject = {
      ...(found || {
        id,
        code: id,
        title: `Commission ${id}`,
        status: 'active',
        createdAt: now,
      }),
      services: DEFAULT_STUDIO_XR_SERVICES,
      updatedAt: now,
    };

    const next = [
      updatedProject,
      ...existing.filter((p) => p.id !== id && p.code !== id),
    ];
    await fs.writeFile(CONVERTED_PROJECTS_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }

  return NextResponse.json({
    success: true,
    projectId: id,
    services: DEFAULT_STUDIO_XR_SERVICES,
  });
}
