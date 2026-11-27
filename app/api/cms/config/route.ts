export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-guard';
import { applyRateLimit } from '@/lib/api/validation';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const SafeUrlSchema = z
  .string()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/') || val.startsWith('#')) return true;
      try {
        const parsed = new URL(val);
        return ['https:', 'http:', 'mailto:'].includes(parsed.protocol);
      } catch {
        return false;
      }
    },
    { message: 'URL must be relative or use http(s)/mailto protocol' }
  );

const CMSConfigPayloadSchema = z.object({
  themeCustomization: z
    .object({
      colorPalette: z
        .object({
          primary: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
          accent: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
          background: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
        })
        .optional(),
      typography: z
        .object({
          headingFont: z.string().min(1).max(80),
          bodyFont: z.string().min(1).max(80),
          headingScale: z.string().min(1).max(40),
        })
        .optional(),
      layoutMode: z.string().min(1).max(60).optional(),
      sectionOrder: z
        .array(
          z.object({
            id: z.string().min(1).max(60),
            name: z.string().min(1).max(100),
            description: z.string().max(240),
            isVisible: z.boolean(),
          })
        )
        .max(25)
        .optional(),
    })
    .optional(),
  formSettings: z
    .object({
      adminNotificationEmail: z.string().email().max(180),
      sendUserAutoReply: z.boolean(),
      approvalWorkflowEnabled: z.boolean(),
      googleFormsEnabled: z.boolean(),
      googleFormsUrl: z
        .string()
        .max(500)
        .refine(
          (val) => {
            if (!val) return true;
            try {
              const parsed = new URL(val);
              return (
                parsed.protocol === 'https:' &&
                (parsed.hostname === 'docs.google.com' || parsed.hostname === 'forms.gle')
              );
            } catch {
              return false;
            }
          },
          { message: 'Google Forms URL must use https://docs.google.com or https://forms.gle' }
        ),
    })
    .optional(),
  socialLinks: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        platform: z.string().min(1).max(64),
        url: SafeUrlSchema,
        handle: z.string().max(120),
        isVisible: z.boolean(),
        order: z.number().int().min(0).max(100),
      })
    )
    .max(20)
    .optional(),
  navigationMenu: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        label: z.string().min(1).max(80),
        url: SafeUrlSchema,
        isExternal: z.boolean(),
        isVisible: z.boolean(),
        order: z.number().int().min(0).max(100),
        badge: z.string().max(40).optional(),
        children: z
          .array(
            z.object({
              id: z.string().min(1).max(64),
              label: z.string().min(1).max(120),
              url: SafeUrlSchema,
              badge: z.string().max(40).optional(),
            })
          )
          .max(20)
          .optional(),
      })
    )
    .max(20)
    .optional(),
  packages: z.array(z.record(z.string(), z.unknown())).max(30).optional(),
  testimonials: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
  builderElements: z.array(z.record(z.string(), z.unknown())).max(80).optional(),
});

type StoredCMSConfig = z.infer<typeof CMSConfigPayloadSchema> & { updatedAt: string };

let memoryCMSConfig: StoredCMSConfig | null = null;

export async function GET() {
  try {
    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        const { data } = await db
          .from('site_settings')
          .select('value, updated_at')
          .eq('key', 'cms_config_v3')
          .maybeSingle();

        if (data?.value && typeof data.value === 'object') {
          return NextResponse.json({
            success: true,
            source: 'supabase',
            data: { ...(data.value as Record<string, unknown>), updatedAt: data.updated_at },
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      source: memoryCMSConfig ? 'memory' : 'defaults',
      data: memoryCMSConfig,
    });
  } catch {
    return NextResponse.json({ success: true, source: 'defaults', data: memoryCMSConfig });
  }
}

export async function PUT(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  const rateLimited = await applyRateLimit(request, { limit: 30, window: '60 s' });
  if (rateLimited) return rateLimited;

  try {
    const raw = await request.json();
    const parsed = CMSConfigPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid CMS payload', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const updatedAt = new Date().toISOString();
    const nextConfig: StoredCMSConfig = {
      ...(memoryCMSConfig || {}),
      ...parsed.data,
      updatedAt,
    };
    memoryCMSConfig = nextConfig;

    let persistedToSupabase = false;
    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        const { error } = await db
          .from('site_settings')
          .upsert(
            {
              key: 'cms_config_v3',
              value: nextConfig,
              updated_at: updatedAt,
            },
            { onConflict: 'key' }
          );
        if (!error) persistedToSupabase = true;
      }
    }

    return NextResponse.json({
      success: true,
      persistedToSupabase,
      data: nextConfig,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to save CMS configuration' },
      { status: 500 }
    );
  }
}
