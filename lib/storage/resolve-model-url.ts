import { enforceHttpsAssetUrl } from '@/lib/utils/url';

export const PROCEDURAL_MODEL_URL = 'procedural://architectural-pavilion';
export const DEMO_MODEL_URL = PROCEDURAL_MODEL_URL;

const MISSING_LOCAL_ASSETS = new Set([
  '/assets/bmw-i8.glb',
  '/models/interior.glb',
  '/models/apex-tower-v3-draco.glb',
]);

export function resolveModelUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return DEMO_MODEL_URL;
  const trimmed = url.trim();
  if (!trimmed || MISSING_LOCAL_ASSETS.has(trimmed)) {
    return DEMO_MODEL_URL;
  }
  const secureUrl = enforceHttpsAssetUrl(trimmed);
  return secureUrl || DEMO_MODEL_URL;
}
