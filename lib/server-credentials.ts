import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { decryptSecret } from '@/lib/security/crypto';

export interface ActiveGa4Config {
  propertyId: string;
  serviceAccountEmail: string;
  privateKey: string;
}

const settingsCache = new Map<string, { value: unknown; expiresAt: number }>();

export function clearSettingsCache(key?: string): void {
  if (key) {
    settingsCache.delete(key);
  } else {
    settingsCache.clear();
  }
}

export async function getActiveGa4Credentials(): Promise<ActiveGa4Config | null> {
  const cached = settingsCache.get('ga4_credentials');
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value as ActiveGa4Config | null;
  }

  if (!isSupabaseAdminConfigured()) {
    return null;
  }

  try {
    const { data, error } = await getSupabaseAdmin()
      .from('ga4_credentials')
      .select('property_id, service_account_email, encrypted_private_key')
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data?.encrypted_private_key) {
      return null;
    }

    const privateKey = data.encrypted_private_key.startsWith('enc:v1:')
      ? decryptSecret(data.encrypted_private_key)
      : data.encrypted_private_key;

    const config: ActiveGa4Config = {
      propertyId: data.property_id,
      serviceAccountEmail: data.service_account_email,
      privateKey,
    };

    settingsCache.set('ga4_credentials', {
      value: config,
      expiresAt: Date.now() + 60_000,
    });

    return config;
  } catch {
    return null;
  }
}
