export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  requireSuperAdmin,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { getSupabaseRepository } from '@/lib/repositories';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import type { GTMPageRule, GTMSettings, GTMSettingsInput } from '@/lib/super-admin-store-types';

export interface GA4TrackingConfig {
  measurementId: string;
  propertyId: string;
  isEnabled: boolean;
  anonymizeIp: boolean;
  trackSpatialEvents: boolean;
  updatedAt: string;
}

const DEFAULT_GTM_PAGES: GTMPageRule[] = [
  { id: 'home', path: '/', name: 'Homepage', enabled: true },
  { id: 'portfolio', path: '/portfolio', name: 'Portfolio & Showcases', enabled: true },
  { id: 'pricing', path: '/pricing', name: 'Pricing & Plans', enabled: true },
  { id: 'book-consultation', path: '/book-consultation', name: 'Book Consultation', enabled: true },
  { id: 'contact', path: '/contact', name: 'Contact Form', enabled: true },
  { id: 'about', path: '/about', name: 'About Studio', enabled: true },
  { id: 'blog', path: '/blog', name: 'Blog & Insights', enabled: true },
  { id: 'solutions', path: '/solutions', name: 'Enterprise Solutions', enabled: true },
  { id: 'virtual-tour', path: '/virtual-tour', name: '360° Virtual Tours', enabled: true },
  { id: 'vizsplat', path: '/vizsplat', name: 'VizSplat 3D Spatial', enabled: true },
  { id: 'xr-world', path: '/xr-world', name: 'XR World Metaverse', enabled: true },
  { id: 'explore', path: '/explore', name: 'Interactive Explore', enabled: true },
  { id: 'admin', path: '/admin', name: 'Admin / Super Admin Portal', enabled: false },
  { id: 'client-dashboard', path: '/client-dashboard', name: 'Client Dashboard', enabled: false },
];

// Server-side in-memory fallback for non-secret public tracking tags when Supabase tables are unavailable
let fallbackGtmSettings: GTMSettings = {
  id: 'gtm-default',
  containerId: 'GTM-WL2Z8H5C',
  isEnabled: true,
  defaultRule: 'include_all',
  pageRules: DEFAULT_GTM_PAGES,
  updatedAt: new Date().toISOString(),
};

let fallbackGa4Config: GA4TrackingConfig = {
  measurementId: '',
  propertyId: '',
  isEnabled: true,
  anonymizeIp: true,
  trackSpatialEvents: true,
  updatedAt: new Date().toISOString(),
};

const GTM_CONTAINER_RE = /^GTM-[A-Z0-9]{4,16}$/i;
const GA4_MEASUREMENT_RE = /^G-[A-Z0-9]{4,16}$/i;
const GA4_PROPERTY_RE = /^[0-9]{4,20}$/;

function sanitizePageRules(raw: unknown): GTMPageRule[] {
  if (!Array.isArray(raw)) return fallbackGtmSettings.pageRules;
  return raw
    .slice(0, 100)
    .map((item: any, idx: number) => {
      const rawPath = sanitizeString(item?.path, 160);
      const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      return {
        id: sanitizeString(item?.id, 80) || `rule-${idx}`,
        path: normalizedPath || '/',
        name: sanitizeString(item?.name, 120) || normalizedPath || '/',
        enabled: Boolean(item?.enabled),
      };
    })
    .filter((r) => r.path.length > 0);
}

async function readGtmSettings(): Promise<GTMSettings> {
  if (isSupabaseAdminConfigured()) {
    try {
      const repo = getSupabaseRepository();
      const row = await repo.gtmSettings.get();
      if (row) {
        fallbackGtmSettings = {
          id: String(row.id || 'gtm-primary'),
          containerId: String(row.containerId || 'GTM-WL2Z8H5C'),
          isEnabled: Boolean(row.isEnabled),
          defaultRule: row.defaultRule === 'exclude_all' ? 'exclude_all' : 'include_all',
          pageRules:
            Array.isArray(row.pageRules) && row.pageRules.length > 0
              ? (row.pageRules as GTMPageRule[])
              : DEFAULT_GTM_PAGES,
          updatedAt: String(row.updatedAt || new Date().toISOString()),
        };
        return fallbackGtmSettings;
      }
    } catch {
      // Fall through to in-memory server state when table is not yet migrated
    }
  }
  return fallbackGtmSettings;
}

async function writeGtmSettings(input: GTMSettingsInput): Promise<{
  settings: GTMSettings;
  persistedTo: 'supabase' | 'memory';
}> {
  const containerId = sanitizeString(input.containerId, 32).toUpperCase();
  if (!containerId || !GTM_CONTAINER_RE.test(containerId)) {
    throw new Error('Container ID must match GTM-XXXXXXX format (e.g. GTM-WL2Z8H5C).');
  }

  const normalizedPayload = {
    containerId,
    isEnabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : true,
    defaultRule: (input.defaultRule === 'exclude_all' ? 'exclude_all' : 'include_all') as
      | 'include_all'
      | 'exclude_all',
    pageRules: sanitizePageRules(input.pageRules),
  };

  if (isSupabaseAdminConfigured()) {
    try {
      const repo = getSupabaseRepository();
      const saved = await repo.gtmSettings.update(normalizedPayload);
      fallbackGtmSettings = {
        id: String(saved.id || 'gtm-primary'),
        containerId: String(saved.containerId),
        isEnabled: Boolean(saved.isEnabled),
        defaultRule: saved.defaultRule === 'exclude_all' ? 'exclude_all' : 'include_all',
        pageRules: (saved.pageRules as GTMPageRule[]) || normalizedPayload.pageRules,
        updatedAt: String(saved.updatedAt || new Date().toISOString()),
      };
      return { settings: fallbackGtmSettings, persistedTo: 'supabase' };
    } catch {
      // Also try persisting into the generic `settings` table if `gtm_settings` is absent
      try {
        const db = getSupabaseAdmin();
        const now = new Date().toISOString();
        const { error } = await db.from('settings').upsert(
          {
            key: 'GTM_CONFIGURATION',
            value: JSON.stringify(normalizedPayload),
            is_encrypted: false,
            description: 'Google Tag Manager container and active route rules',
            updated_at: now,
          },
          { onConflict: 'key' }
        );
        if (!error) {
          fallbackGtmSettings = {
            id: 'gtm-settings-kv',
            ...normalizedPayload,
            updatedAt: now,
          };
          return { settings: fallbackGtmSettings, persistedTo: 'supabase' };
        }
      } catch {
        // Fall through to memory persistence
      }
    }
  }

  fallbackGtmSettings = {
    id: fallbackGtmSettings.id || 'gtm-default',
    ...normalizedPayload,
    updatedAt: new Date().toISOString(),
  };
  return { settings: fallbackGtmSettings, persistedTo: 'memory' };
}

async function readGa4Config(): Promise<GA4TrackingConfig> {
  if (isSupabaseAdminConfigured()) {
    try {
      const db = getSupabaseAdmin();
      const { data, error } = await db
        .from('settings')
        .select('value, updated_at')
        .eq('key', 'GA4_CONFIGURATION')
        .maybeSingle();
      if (!error && data?.value) {
        const parsed = JSON.parse(String(data.value));
        fallbackGa4Config = {
          measurementId: sanitizeString(parsed?.measurementId, 32),
          propertyId: sanitizeString(parsed?.propertyId, 32),
          isEnabled: parsed?.isEnabled !== undefined ? Boolean(parsed.isEnabled) : true,
          anonymizeIp: parsed?.anonymizeIp !== undefined ? Boolean(parsed.anonymizeIp) : true,
          trackSpatialEvents:
            parsed?.trackSpatialEvents !== undefined ? Boolean(parsed.trackSpatialEvents) : true,
          updatedAt: String(data.updated_at || new Date().toISOString()),
        };
        return fallbackGa4Config;
      }
    } catch {
      // Fall through to memory state
    }
  }
  return fallbackGa4Config;
}

async function writeGa4Config(
  payload: Partial<GA4TrackingConfig>,
  updatedBy?: string
): Promise<{ config: GA4TrackingConfig; persistedTo: 'supabase' | 'memory' }> {
  const measurementId = sanitizeString(payload.measurementId, 32).toUpperCase();
  const propertyId = sanitizeString(payload.propertyId, 32);

  if (measurementId && !GA4_MEASUREMENT_RE.test(measurementId)) {
    throw new Error('GA4 Measurement ID must match G-XXXXXXXXXX format.');
  }
  if (propertyId && !GA4_PROPERTY_RE.test(propertyId)) {
    throw new Error('GA4 Property ID must be numeric (4–20 digits).');
  }

  const now = new Date().toISOString();
  const next: GA4TrackingConfig = {
    measurementId,
    propertyId,
    isEnabled: payload.isEnabled !== undefined ? Boolean(payload.isEnabled) : fallbackGa4Config.isEnabled,
    anonymizeIp:
      payload.anonymizeIp !== undefined ? Boolean(payload.anonymizeIp) : fallbackGa4Config.anonymizeIp,
    trackSpatialEvents:
      payload.trackSpatialEvents !== undefined
        ? Boolean(payload.trackSpatialEvents)
        : fallbackGa4Config.trackSpatialEvents,
    updatedAt: now,
  };

  if (isSupabaseAdminConfigured()) {
    try {
      const db = getSupabaseAdmin();
      const { error } = await db.from('settings').upsert(
        {
          key: 'GA4_CONFIGURATION',
          value: JSON.stringify(next),
          is_encrypted: false,
          description: 'Google Analytics 4 measurement ID and spatial tracking configuration',
          updated_by: updatedBy || 'super_admin',
          updated_at: now,
        },
        { onConflict: 'key' }
      );
      if (!error) {
        fallbackGa4Config = next;
        return { config: next, persistedTo: 'supabase' };
      }
    } catch {
      // Fall through to memory state
    }
  }

  fallbackGa4Config = next;
  return { config: next, persistedTo: 'memory' };
}

/**
 * GET /api/admin/settings?scope=gtm|ga4|all
 */
export async function GET(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:settings:get', 80, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireSuperAdmin(req);
  if (guard.error) return guard.error;

  try {
    const scope = (req.nextUrl.searchParams.get('scope') || 'all').toLowerCase();

    if (scope === 'gtm') {
      const gtm = await readGtmSettings();
      return NextResponse.json({ success: true, data: gtm, settings: gtm });
    }

    if (scope === 'ga4') {
      const ga4 = await readGa4Config();
      return NextResponse.json({ success: true, data: ga4, ga4 });
    }

    const [gtm, ga4] = await Promise.all([readGtmSettings(), readGa4Config()]);
    return NextResponse.json({
      success: true,
      data: { gtm, ga4 },
      gtm,
      ga4,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load admin settings' },
      { status: 500 }
    );
  }
}

async function handleUpsert(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'admin:settings:write', 40, 60_000);
  if (rateLimited) return rateLimited;

  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  const guard = await requireSuperAdmin(req);
  if (guard.error) return guard.error;

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON request body' }, { status: 400 });
  }

  const scope = String(body?.scope || '').toLowerCase();

  try {
    // 1. GTM configuration update
    if (scope === 'gtm' || typeof body?.containerId === 'string') {
      const { settings, persistedTo } = await writeGtmSettings({
        containerId: String(body.containerId || ''),
        isEnabled: body.isEnabled !== undefined ? Boolean(body.isEnabled) : true,
        defaultRule: body.defaultRule === 'exclude_all' ? 'exclude_all' : 'include_all',
        pageRules: Array.isArray(body.pageRules) ? body.pageRules : fallbackGtmSettings.pageRules,
      });

      return NextResponse.json({
        success: true,
        data: settings,
        settings,
        persistedTo,
        message: 'GTM configuration saved successfully',
      });
    }

    // 2. GA4 measurement/property configuration update
    if (scope === 'ga4' || typeof body?.measurementId === 'string' || typeof body?.propertyId === 'string') {
      const { config, persistedTo } = await writeGa4Config(
        {
          measurementId: body.measurementId,
          propertyId: body.propertyId,
          isEnabled: body.isEnabled,
          anonymizeIp: body.anonymizeIp,
          trackSpatialEvents: body.trackSpatialEvents,
        },
        guard.userId
      );

      return NextResponse.json({
        success: true,
        data: config,
        ga4: config,
        persistedTo,
        message: 'GA4 configuration saved successfully',
      });
    }

    return NextResponse.json(
      { success: false, error: 'Specify scope ("gtm" or "ga4") with valid settings fields.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save admin settings' },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleUpsert(req);
}

export async function PUT(req: NextRequest) {
  return handleUpsert(req);
}
