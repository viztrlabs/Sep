import * as THREE from 'three';

/**
 * Ensures an equirectangular or panorama texture does not exceed the WebGL
 * context's maxTextureSize. If oversized, downscales onto an offscreen canvas
 * and returns a THREE.CanvasTexture while disposing the original texture.
 */
export function clampTextureToMaxGpuSize(
  texture: THREE.Texture,
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const maxTexSize = renderer.capabilities?.maxTextureSize || 4096;
  const img = texture.image as
    | { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }
    | undefined;

  if (!img || typeof document === 'undefined') {
    return texture;
  }

  const width = img.naturalWidth || img.width || 0;
  const height = img.naturalHeight || img.height || 0;

  if (width <= maxTexSize && height <= maxTexSize) {
    return texture;
  }

  const scale = Math.min(maxTexSize / width, maxTexSize / height);
  const targetW = Math.max(1, Math.floor(width * scale));
  const targetH = Math.max(1, Math.floor(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return texture;
  }

  ctx.drawImage(texture.image as CanvasImageSource, 0, 0, targetW, targetH);
  texture.dispose();

  const clamped = new THREE.CanvasTexture(canvas);
  clamped.colorSpace = THREE.SRGBColorSpace;
  clamped.minFilter = THREE.LinearFilter;
  clamped.magFilter = THREE.LinearFilter;
  clamped.needsUpdate = true;
  return clamped;
}
