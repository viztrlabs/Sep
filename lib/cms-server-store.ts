import fs from 'node:fs/promises';
import path from 'node:path';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export interface StoredCMSConfig {
  themeCustomization?: Record<string, unknown>;
  formSettings?: Record<string, unknown>;
  socialLinks?: Array<Record<string, unknown>>;
  navigationMenu?: Array<Record<string, unknown>>;
  pages?: Array<Record<string, unknown>>;
  blogPosts?: Array<Record<string, unknown>>;
  services?: Array<Record<string, unknown>>;
  packages?: Array<Record<string, unknown>>;
  projects?: Array<Record<string, unknown>>;
  testimonials?: Array<Record<string, unknown>>;
  mediaItems?: Array<Record<string, unknown>>;
  builderElements?: Array<Record<string, unknown>>;
  updatedAt: string;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const CMS_CONFIG_FILE = path.join(DATA_DIR, 'cms-config.json');

let memoryCMSConfig: StoredCMSConfig | null = null;

async function readLocalCMSConfig(): Promise<StoredCMSConfig | null> {
  if (memoryCMSConfig) return memoryCMSConfig;
  try {
    const raw = await fs.readFile(CMS_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredCMSConfig;
    memoryCMSConfig = parsed;
    return parsed;
  } catch {
    return null;
  }
}

async function writeLocalCMSConfig(config: StoredCMSConfig): Promise<void> {
  memoryCMSConfig = config;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CMS_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors in constrained environments
  }
}

export async function getServerCMSConfig(): Promise<{
  source: 'supabase' | 'local' | 'defaults';
  data: StoredCMSConfig | null;
}> {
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
          const merged = {
            ...(data.value as Record<string, unknown>),
            updatedAt: (data.updated_at as string) || new Date().toISOString(),
          } as StoredCMSConfig;
          return { source: 'supabase', data: merged };
        }
      }
    }

    const local = await readLocalCMSConfig();
    if (local) {
      return { source: 'local', data: local };
    }

    return { source: 'defaults', data: null };
  } catch {
    const local = await readLocalCMSConfig();
    return { source: local ? 'local' : 'defaults', data: local };
  }
}

export async function saveServerCMSConfig(
  patch: Omit<StoredCMSConfig, 'updatedAt'>
): Promise<{
  persistedToSupabase: boolean;
  data: StoredCMSConfig;
}> {
  const existingResult = await getServerCMSConfig();
  const existing = existingResult.data || (await readLocalCMSConfig());
  const updatedAt = new Date().toISOString();

  const mergedThemeCustomization =
    patch.themeCustomization || existing?.themeCustomization
      ? {
          ...(existing?.themeCustomization || {}),
          ...(patch.themeCustomization || {}),
          colorPalette: {
            ...((existing?.themeCustomization?.colorPalette as Record<string, unknown> | undefined) || {}),
            ...((patch.themeCustomization?.colorPalette as Record<string, unknown> | undefined) || {}),
          },
          typography: {
            ...((existing?.themeCustomization?.typography as Record<string, unknown> | undefined) || {}),
            ...((patch.themeCustomization?.typography as Record<string, unknown> | undefined) || {}),
          },
        }
      : undefined;

  const nextConfig: StoredCMSConfig = {
    ...(existing || {}),
    ...patch,
    ...(mergedThemeCustomization ? { themeCustomization: mergedThemeCustomization } : {}),
    updatedAt,
  };

  await writeLocalCMSConfig(nextConfig);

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

  return { persistedToSupabase, data: nextConfig };
}
