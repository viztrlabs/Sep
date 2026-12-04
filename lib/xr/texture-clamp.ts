import type * as THREE from 'three';

export function clampTextureToMaxGpuSize(
  texture: THREE.Texture,
  renderer?: THREE.WebGLRenderer | null,
  maxAllowed: number = 4096
): THREE.Texture {
  if (!texture) return texture;
  const gpuMax = renderer?.capabilities?.maxTextureSize || maxAllowed;
  const limit = Math.min(gpuMax, maxAllowed);
  const img = texture.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (
    typeof document !== 'undefined' &&
    img &&
    'width' in img &&
    'height' in img &&
    (img.width > limit || img.height > limit)
  ) {
    const scale = Math.min(limit / img.width, limit / img.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img as CanvasImageSource, 0, 0, canvas.width, canvas.height);
      texture.image = canvas;
      texture.needsUpdate = true;
    }
  }
  return texture;
}
