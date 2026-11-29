export const NORDIC_PAVILION_USDZ_PATH = '/models/nordic-pavilion.usdz';
export const NORDIC_PAVILION_GLB_PATH = '/models/nordic-pavilion.glb';
export const NORDIC_PAVILION_CANONICAL_GLB_URL =
  'https://viztrs.ai.studio/models/nordic-pavilion.glb';

export const ANDROID_SCENE_VIEWER_INTENT_URL =
  'intent://arvr.google.com/scene-viewer/1.0?file=https://viztrs.ai.studio/models/nordic-pavilion.glb&mode=ar_only#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;end;';

export interface ARPlatformCapabilities {
  isIOS: boolean;
  supportsQuickLook: boolean;
  isAndroid: boolean;
  isMobile: boolean;
}

export function detectARPlatform(): ARPlatformCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      supportsQuickLook: false,
      isAndroid: false,
      isMobile: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  let supportsQuickLook = false;
  try {
    const anchor = document.createElement('a');
    supportsQuickLook = Boolean(anchor.relList && anchor.relList.supports('ar'));
  } catch {
    supportsQuickLook = false;
  }

  return {
    isIOS,
    supportsQuickLook,
    isAndroid,
    isMobile: isIOS || isAndroid || supportsQuickLook,
  };
}
