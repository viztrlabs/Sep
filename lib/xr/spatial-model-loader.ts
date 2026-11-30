import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { extractSpatialExtension } from '@/lib/spatial-assets';

export interface LoadedSpatialMeshResult {
  root: THREE.Object3D;
  format: 'glb' | 'gltf' | 'usdz' | 'obj' | 'fbx';
}

export class MultiFormatSpatialModelLoader {
  private gltfLoader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;
  private ktx2Loader: KTX2Loader | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  private ensureGltfLoader(): GLTFLoader {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();
      this.dracoLoader = new DRACOLoader();
      this.dracoLoader.setDecoderPath(
        'https://cdn.jsdelivr.net/npm/three@0.185.0/examples/jsm/libs/draco/gltf/'
      );
      this.gltfLoader.setDRACOLoader(this.dracoLoader);

      this.ktx2Loader = new KTX2Loader();
      this.ktx2Loader.setTranscoderPath(
        'https://cdn.jsdelivr.net/npm/three@0.185.0/examples/jsm/libs/basis/'
      );
      this.ktx2Loader.detectSupport(this.renderer);
      this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    }
    return this.gltfLoader;
  }

  public async load(
    url: string,
    labelOrFileName?: string,
    onProgress?: (percent: number) => void
  ): Promise<LoadedSpatialMeshResult> {
    const ext = extractSpatialExtension(labelOrFileName || url);
    const reportProgress = (ev: ProgressEvent) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress?.(Math.min(95, Math.round((ev.loaded / ev.total) * 90) + 5));
      }
    };

    onProgress?.(5);

    if (ext === '.obj') {
      const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
      const loader = new OBJLoader();
      const root = await loader.loadAsync(url, reportProgress);
      // Ensure OBJ meshes have a clean PBR fallback material if none assigned
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !obj.material) {
          obj.material = new THREE.MeshStandardMaterial({
            color: '#CFCAC1',
            roughness: 0.72,
            metalness: 0.08,
          });
        }
      });
      onProgress?.(100);
      return { root, format: 'obj' };
    }

    if (ext === '.fbx') {
      const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
      const loader = new FBXLoader();
      const root = await loader.loadAsync(url, reportProgress);
      onProgress?.(100);
      return { root, format: 'fbx' };
    }

    if (ext === '.usdz') {
      const { USDZLoader } = await import('three/addons/loaders/USDZLoader.js');
      const loader = new USDZLoader();
      const root = await loader.loadAsync(url, reportProgress);
      onProgress?.(100);
      return { root, format: 'usdz' };
    }

    const loader = this.ensureGltfLoader();
    const gltf = await loader.loadAsync(url, reportProgress);
    onProgress?.(100);
    return {
      root: gltf.scene,
      format: ext === '.gltf' ? 'gltf' : 'glb',
    };
  }

  public dispose(): void {
    this.dracoLoader?.dispose();
    this.ktx2Loader?.dispose();
    this.dracoLoader = null;
    this.ktx2Loader = null;
    this.gltfLoader = null;
  }
}

/**
 * Decode an HDR (.hdr) or OpenEXR (.exr) still render into a tone-mapped sRGB Data URL
 * so Studio -> Still can mount it seamlessly inside the Clay vs. Final 8K comparison viewport.
 */
export async function decodeHdrOrExrToDataUrl(
  url: string,
  kind: 'exr' | 'hdr'
): Promise<string> {
  let tex: THREE.DataTexture;
  if (kind === 'exr') {
    const { EXRLoader } = await import('three/addons/loaders/EXRLoader.js');
    const loader = new EXRLoader();
    tex = await loader.loadAsync(url);
  } else {
    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
    const loader = new RGBELoader();
    tex = await loader.loadAsync(url);
  }

  const width = Math.min(2048, tex.image.width || 1024);
  const height = Math.min(1024, tex.image.height || 512);
  const srcW = tex.image.width || width;
  const srcH = tex.image.height || height;
  const data = tex.image.data as Float32Array | Uint16Array | Uint8Array;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    tex.dispose();
    throw new Error('2D canvas unavailable for HDR/EXR tone mapping');
  }

  const imgData = ctx.createImageData(width, height);
  const out = imgData.data;

  // ACES Filmic approximation + sRGB gamma encode
  const aces = (x: number) => {
    const a = 2.51;
    const b = 0.03;
    const c = 2.43;
    const d = 0.59;
    const e = 0.14;
    return Math.min(1, Math.max(0, (x * (a * x + b)) / (x * (c * x + d) + e)));
  };

  for (let y = 0; y < height; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y / height) * srcH));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / width) * srcW));
      const si = (sy * srcW + sx) * 4;
      const di = (y * width + x) * 4;

      let r = Number(data[si] ?? 0);
      let g = Number(data[si + 1] ?? 0);
      let b = Number(data[si + 2] ?? 0);

      if (data instanceof Uint8Array) {
        // RGBE exponent decode if needed, or normalized byte
        const exp = data[si + 3];
        if (kind === 'hdr' && exp > 0) {
          const scale = Math.pow(2, exp - 128) / 255;
          r *= scale;
          g *= scale;
          b *= scale;
        } else {
          r /= 255;
          g /= 255;
          b /= 255;
        }
      }

      out[di] = Math.round(Math.pow(aces(r * 1.15), 1 / 2.2) * 255);
      out[di + 1] = Math.round(Math.pow(aces(g * 1.15), 1 / 2.2) * 255);
      out[di + 2] = Math.round(Math.pow(aces(b * 1.15), 1 / 2.2) * 255);
      out[di + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  tex.dispose();
  return canvas.toDataURL('image/jpeg', 0.92);
}
