export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  handleApiError,
  applyRateLimit,
  generateRequestId,
  addRequestIdHeaders,
} from '@/lib/api/validation';
import { requireSuperAdmin } from '@/lib/api-guard';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import type { FeatureToggle } from '@/lib/api/contracts/schemas';

const DEFAULT_FEATURE_TOGGLES: FeatureToggle[] = [
  {
    id: 'ft-gaussian-splat',
    key: 'ENABLE_GAUSSIAN_SPLAT',
    name: 'Gaussian Splatting Engine (Beta)',
    description: 'Real-time 3D Gaussian splat rendering with progressive LOD streaming.',
    category: 'rendering',
    enabled: true,
    requiresRestart: false,
    environment: 'all',
    lastModifiedBy: null,
    lastModifiedAt: new Date().toISOString(),
    createdAt: '2025-01-10T08:00:00Z',
  },
  {
    id: 'ft-webxr-ar',
    key: 'ENABLE_WEBXR_AR_QUICKLOOK',
    name: 'WebXR AR QuickLook',
    description: 'Enables WebXR device API, iOS QuickLook USDZ, and spatial surface anchoring.',
    category: 'xr',
    enabled: true,
    requiresRestart: false,
    environment: 'all',
    lastModifiedBy: null,
    lastModifiedAt: new Date().toISOString(),
    createdAt: '2025-01-10T08:00:00Z',
  },
  {
    id: 'ft-public-reg',
    key: 'ENABLE_PUBLIC_REGISTRATION',
    name: 'Public Self-Registration',
    description: 'Allow prospective clients to self-register for portfolio & preview workspaces.',
    category: 'security',
    enabled: false,
    requiresRestart: false,
    environment: 'all',
    lastModifiedBy: null,
    lastModifiedAt: new Date().toISOString(),
    createdAt: '2025-01-10T08:00:00Z',
  },
  {
    id: 'ft-ai-copilot',
    key: 'ENABLE_AI_COPILOT',
    name: 'AI Copilot Integration',
    description: 'Enables Gemini-powered spatial tour tagging, scene descriptions, and Hermes assistant.',
    category: 'ai',
    enabled: true,
    requiresRestart: false,
    environment: 'all',
    lastModifiedBy: null,
    lastModifiedAt: new Date().toISOString(),
    createdAt: '2025-01-10T08:00:00Z',
  },
];

let fallbackToggles: FeatureToggle[] = DEFAULT_FEATURE_TOGGLES.map((t) => ({ ...t }));

function mapRowToToggle(row: Record<string, any>): FeatureToggle {
  return {
    id: String(row.id),
    key: String(row.key),
    name: String(row.name),
    description: String(row.description || ''),
    category: (row.category || 'core') as FeatureToggle['category'],
    enabled: Boolean(row.enabled),
    requiresRestart: Boolean(row.requires_restart),
    environment: (row.environment || 'all') as FeatureToggle['environment'],
    lastModifiedBy: row.last_modified_by ?? null,
    lastModifiedAt: String(row.last_modified_at || new Date().toISOString()),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapToggleToRow(t: FeatureToggle) {
  return {
    id: t.id,
    key: t.key,
    name: t.name,
    description: t.description,
    category: t.category,
    enabled: t.enabled,
    requires_restart: t.requiresRestart,
    environment: t.environment,
    last_modified_by: t.lastModifiedBy,
    last_modified_at: t.lastModifiedAt,
    created_at: t.createdAt,
  };
}

// GET /api/admin/features - List feature toggles from Supabase `feature_toggles`
export async function GET(request: NextRequest) {
  const requestId = generateRequestId();
  try {
    const guard = await requireSuperAdmin(request);
    if (guard.error) return addRequestIdHeaders(guard.error, requestId);

    const rateLimitResponse = await applyRateLimit(request, { limit: 100, window: '60 s' });
    if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

    const category = request.nextUrl.searchParams.get('category') || undefined;

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      const { data, error } = await db
        .from('feature_toggles')
        .select('*')
        .order('created_at', { ascending: true });

      if (!error) {
        let rows = Array.isArray(data) ? data : [];
        if (rows.length === 0) {
          const seedRows = DEFAULT_FEATURE_TOGGLES.map(mapToggleToRow);
          const { data: inserted } = await db
            .from('feature_toggles')
            .upsert(seedRows, { onConflict: 'id' })
            .select('*');
          rows = Array.isArray(inserted) && inserted.length > 0 ? inserted : seedRows;
        }
        let toggles = rows.map(mapRowToToggle);
        if (category) toggles = toggles.filter((f) => f.category === category);
        return addRequestIdHeaders(
          NextResponse.json({ success: true, data: toggles }, { status: 200 }),
          requestId
        );
      }
    }

    let filtered = [...fallbackToggles];
    if (category) filtered = filtered.filter((f) => f.category === category);

    return addRequestIdHeaders(
      NextResponse.json({ success: true, data: filtered }, { status: 200 }),
      requestId
    );
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}

// PATCH /api/admin/features - Toggle or reset feature flags in Supabase `feature_toggles`
export async function PATCH(request: NextRequest) {
  const requestId = generateRequestId();
  try {
    const guard = await requireSuperAdmin(request);
    if (guard.error) return addRequestIdHeaders(guard.error, requestId);

    const rateLimitResponse = await applyRateLimit(request, { limit: 60, window: '60 s' });
    if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

    const body = (await request.json().catch(() => ({}))) as {
      key?: string;
      id?: string;
      enabled?: boolean;
      action?: 'reset';
    };

    const now = new Date().toISOString();
    const actor = guard.user?.email || guard.user?.id || 'super_admin';

    if (body.action === 'reset') {
      const resetRows = DEFAULT_FEATURE_TOGGLES.map((t) => ({
        ...t,
        lastModifiedBy: actor,
        lastModifiedAt: now,
      }));
      fallbackToggles = resetRows;

      if (isSupabaseAdminConfigured()) {
        const db = getSupabaseAdmin();
        const { data, error } = await db
          .from('feature_toggles')
          .upsert(resetRows.map(mapToggleToRow), { onConflict: 'id' })
          .select('*');
        if (!error && Array.isArray(data)) {
          return addRequestIdHeaders(
            NextResponse.json({ success: true, data: data.map(mapRowToToggle) }, { status: 200 }),
            requestId
          );
        }
      }

      return addRequestIdHeaders(
        NextResponse.json({ success: true, data: resetRows }, { status: 200 }),
        requestId
      );
    }

    const identifier = body.key || body.id;
    if (!identifier || typeof body.enabled !== 'boolean') {
      return addRequestIdHeaders(
        NextResponse.json(
          { success: false, error: 'key (or id) and boolean enabled are required' },
          { status: 400 }
        ),
        requestId
      );
    }

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      const col = body.key ? 'key' : 'id';
      const { data, error } = await db
        .from('feature_toggles')
        .update({
          enabled: body.enabled,
          last_modified_by: actor,
          last_modified_at: now,
        })
        .eq(col, identifier)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        return addRequestIdHeaders(
          NextResponse.json({ success: true, data: mapRowToToggle(data) }, { status: 200 }),
          requestId
        );
      }
    }

    fallbackToggles = fallbackToggles.map((f) =>
      f.key === identifier || f.id === identifier
        ? { ...f, enabled: body.enabled!, lastModifiedBy: actor, lastModifiedAt: now }
        : f
    );
    const updated = fallbackToggles.find((f) => f.key === identifier || f.id === identifier) || null;
    return addRequestIdHeaders(
      NextResponse.json({ success: true, data: updated }, { status: 200 }),
      requestId
    );
  } catch (error) {
    return addRequestIdHeaders(handleApiError(error), requestId);
  }
}
