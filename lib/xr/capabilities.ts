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

export function canRequestXR(caps?: DeviceCapabilities | null): boolean {
  if (caps) {
    return Boolean(caps.immersiveVR || caps.immersiveAR);
  }
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(window.isSecureContext && 'xr' in navigator && (navigator as any).xr?.requestSession);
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

/**
 * Request a WebXR immersive-ar session while preserving the user gesture.
 * Only includes 'dom-overlay' when a valid overlayRoot element is supplied so
 * Chrome/Android never rejects with "dom-overlay requested without domOverlay.root".
 */
export async function requestARSession(overlayRoot?: HTMLElement | null): Promise<any | null> {
  const xr = typeof navigator !== 'undefined' ? (navigator as any).xr : null;
  if (!xr?.requestSession) return null;

  const optionalFeatures = ['hit-test', 'local-floor', 'local'];
  const sessionInit: Record<string, any> = { optionalFeatures };
  if (overlayRoot) {
    optionalFeatures.push('dom-overlay');
    sessionInit.domOverlay = { root: overlayRoot };
  }

  try {
    return await xr.requestSession('immersive-ar', sessionInit);
  } catch {
    // Fallback without dom-overlay/hit-test for devices with limited WebXR AR features
    try {
      return await xr.requestSession('immersive-ar', {
        optionalFeatures: ['local-floor', 'local'],
      });
    } catch {
      return null;
    }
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

export interface CameraPassthroughResult {
  stream: MediaStream | null;
  error: string | null;
}

/**
 * Opens a live device camera stream for Tabletop WebAR camera passthrough.
 * Prefers the rear ('environment') camera on mobile and gracefully falls back
 * to any available camera (e.g., laptop webcam) if environment constraints fail.
 */
export async function startCameraPassthroughStream(
  facingMode: 'environment' | 'user' = 'environment'
): Promise<CameraPassthroughResult> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { stream: null, error: 'Camera is only available in the browser.' };
  }
  if (!window.isSecureContext) {
    return {
      stream: null,
      error: 'Live camera AR requires HTTPS or localhost. Open this page over HTTPS to enable the camera.',
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      error: 'This browser does not expose camera access (getUserMedia). Try Chrome, Safari, or Edge.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    return { stream, error: null };
  } catch (firstErr: any) {
    const name = firstErr?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        stream: null,
        error: 'Camera permission was denied. Allow camera access in your browser settings and try again.',
      };
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return {
        stream: null,
        error: 'Camera is currently in use by another app or tab. Close the other camera app and retry.',
      };
    }
    // Retry with minimal constraint for laptops/desktops without facingMode support
    try {
      const fallbackStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      return { stream: fallbackStream, error: null };
    } catch (fallbackErr: any) {
      const fName = fallbackErr?.name || '';
      if (fName === 'NotFoundError' || fName === 'DevicesNotFoundError') {
        return {
          stream: null,
          error: 'No camera was detected on this device. Scan the QR code to launch Tabletop AR on your phone.',
        };
      }
      if (fName === 'NotAllowedError' || fName === 'PermissionDeniedError') {
        return {
          stream: null,
          error: 'Camera permission was denied. Allow camera access for this site and try again.',
        };
      }
      return {
        stream: null,
        error: fallbackErr?.message || 'Unable to start the live camera feed.',
      };
    }
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        /* ignore */
      }
    });
  } catch {
    /* ignore */
  }
}
