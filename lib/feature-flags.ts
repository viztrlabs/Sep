export interface FeatureFlag {
  key: string;
  name: string;
  description?: string;
  enabled: boolean;
  category?: string;
  environment?: string;
}

export const featureFlags: Record<string, boolean> = {
  CREATOR_V2: true,
  HOME_V2_ANIM: true,
  HOME_V2_CREATOR: true,
  HOME_V2_CTA: true,
  HOME_V2_HERO: true,
  HOME_V2_SOLUTIONS: true,
  HOME_V2_STUDIO: true,
  HOME_V2_XR: true,
  NAV_V2: true,
  PRICING_V2: true,
  SAAS_APP: true,
  SOLUTIONS_PAGES: true,
  SUPER_ADMIN_CONSOLIDATION: true,
};

export function isFeatureEnabled(key: string): boolean {
  const envKey = `NEXT_PUBLIC_FLAG_${key.toUpperCase()}`;
  const envVal = typeof process !== 'undefined' ? process.env?.[envKey] : undefined;
  if (envVal === 'true' || envVal === '1') return true;
  if (envVal === 'false' || envVal === '0') return false;
  return featureFlags[key] ?? true;
}

export function isEnabledServer(key: string): boolean {
  return isFeatureEnabled(key);
}
