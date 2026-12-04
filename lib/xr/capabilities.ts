export interface DeviceCapabilities {
  webGL2: boolean;
  webGPU: boolean;
  webXR: boolean;
  immersiveVR: boolean;
  immersiveAR: boolean;
  quickLook: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isTouch: boolean;
}

export function isQuickLookSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const a = document.createElement('a');
  return Boolean(a.relList && a.relList.supports && a.relList.supports('ar'));
}

export async function detectCapabilities(): Promise<DeviceCapabilities> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      webGL2: false,
      webGPU: false,
      webXR: false,
      immersiveVR: false,
      immersiveAR: false,
      quickLook: false,
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isTouch: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  let webGL2 = false;
  try {
    const c = document.createElement('canvas');
    webGL2 = Boolean(c.getContext('webgl2'));
  } catch {
    webGL2 = false;
  }

  const webGPU = 'gpu' in navigator;
  const xr = (navigator as any).xr;
  const webXR = Boolean(xr && typeof xr.isSessionSupported === 'function');

  let immersiveVR = false;
  let immersiveAR = false;
  if (webXR) {
    try {
      immersiveVR = await xr.isSessionSupported('immersive-vr');
    } catch {}
    try {
      immersiveAR = await xr.isSessionSupported('immersive-ar');
    } catch {}
  }

  return {
    webGL2,
    webGPU,
    webXR,
    immersiveVR,
    immersiveAR,
    quickLook: isQuickLookSupported() || isIOS,
    isIOS,
    isAndroid,
    isMobile,
    isTouch,
  };
}

export function canRequestXR(caps: DeviceCapabilities | null | undefined): boolean {
  return Boolean(caps && (caps.immersiveVR || caps.immersiveAR));
}

export function arFallbackMode(
  caps: DeviceCapabilities | null | undefined
): 'webxr-ar' | 'quicklook' | 'scene-viewer' | 'orbit-3d' {
  if (!caps) return 'orbit-3d';
  if (caps.immersiveAR) return 'webxr-ar';
  if (caps.quickLook || caps.isIOS) return 'quicklook';
  if (caps.isAndroid) return 'scene-viewer';
  return 'orbit-3d';
}

export function launchQuickLook(usdzUrl: string): boolean {
  if (typeof document === 'undefined' || !usdzUrl) return false;
  const a = document.createElement('a');
  a.setAttribute('rel', 'ar');
  a.setAttribute('href', usdzUrl);
  const img = document.createElement('img');
  a.appendChild(img);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}

export async function requestARSession(): Promise<any | null> {
  const xr = typeof navigator !== 'undefined' ? (navigator as any).xr : null;
  if (!xr?.requestSession) return null;
  try {
    return await xr.requestSession('immersive-ar', {
      optionalFeatures: ['hit-test', 'dom-overlay', 'local-floor'],
    });
  } catch {
    return null;
  }
}

export async function requestVRSession(): Promise<any | null> {
  const xr = typeof navigator !== 'undefined' ? (navigator as any).xr : null;
  if (!xr?.requestSession) return null;
  try {
    return await xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
  } catch {
    return null;
  }
}
