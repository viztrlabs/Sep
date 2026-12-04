import { PRODUCTION_BASE_URL } from '@/lib/utils/url';

export const NORDIC_PAVILION_GLB_PATH = '/models/nordic-pavilion.glb';
export const NORDIC_PAVILION_USDZ_PATH = '/models/nordic-pavilion.usdz';

export const ANDROID_SCENE_VIEWER_INTENT_URL =
  `intent://arvr.google.com/scene-viewer/1.0?file=${PRODUCTION_BASE_URL}/models/nordic-pavilion.glb&mode=ar_preferred&title=Nordic+Cliffside+Pavilion#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${PRODUCTION_BASE_URL}/ar-launch;end;`;

export interface ARPlatformCapabilities {
  isIOS: boolean;
  supportsQuickLook: boolean;
  isAndroid: boolean;
  isMobile: boolean;
}

export function detectARPlatform(): ARPlatformCapabilities {
  if (typeof navigator === 'undefined') {
    return { isIOS: false, supportsQuickLook: false, isAndroid: false, isMobile: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (typeof document !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobile|Tablet/i.test(ua);

  let supportsQuickLook = false;
  if (typeof document !== 'undefined') {
    const a = document.createElement('a');
    supportsQuickLook = Boolean(a.relList && a.relList.supports && a.relList.supports('ar'));
  }

  return {
    isIOS,
    supportsQuickLook: supportsQuickLook || isIOS,
    isAndroid,
    isMobile,
  };
}
