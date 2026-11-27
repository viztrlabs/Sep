export interface DeviceCapabilities {
  webgl: boolean;
  webxr: boolean;
  ar: boolean;
  vr: boolean;
  quickLook: boolean;
  mobile: boolean;
}

export function isQuickLookSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const a = document.createElement('a');
  return Boolean(a.relList?.supports?.('ar'));
}

export async function canRequestXR(mode: 'immersive-vr' | 'immersive-ar'): Promise<boolean> {
  if (typeof navigator === 'undefined' || !(navigator as any).xr) return false;
  try {
    return await (navigator as any).xr.isSessionSupported(mode);
  } catch {
    return false;
  }
}

export async function detectCapabilities(): Promise<DeviceCapabilities> {
  const [ar, vr] = await Promise.all([canRequestXR('immersive-ar'), canRequestXR('immersive-vr')]);
  return {
    webgl: typeof window !== 'undefined' && 'WebGLRenderingContext' in window,
    webxr: typeof navigator !== 'undefined' && 'xr' in navigator,
    ar,
    vr,
    quickLook: isQuickLookSupported(),
    mobile: typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
  };
}

export function arFallbackMode(): 'quicklook' | 'sceneviewer' | 'web' {
  if (isQuickLookSupported()) return 'quicklook';
  return 'web';
}

export function launchQuickLook(usdzUrl: string) {
  if (typeof document === 'undefined' || !usdzUrl) return;
  const a = document.createElement('a');
  a.rel = 'ar';
  a.href = usdzUrl;
  a.click();
}

export async function requestARSession(init?: any): Promise<any> {
  if (typeof navigator === 'undefined' || !(navigator as any).xr) return null;
  return (navigator as any).xr.requestSession('immersive-ar', init || { optionalFeatures: ['hit-test', 'local-floor'] });
}

export async function requestVRSession(init?: any): Promise<any> {
  if (typeof navigator === 'undefined' || !(navigator as any).xr) return null;
  return (navigator as any).xr.requestSession('immersive-vr', init || { optionalFeatures: ['local-floor', 'bounded-floor'] });
}
