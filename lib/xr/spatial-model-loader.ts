import * as THREE from 'three';

export interface SpatialModelLoadResult {
  ok: boolean;
  root?: THREE.Object3D;
  object?: THREE.Object3D;
  scene?: THREE.Object3D;
  triangles: number;
  meshCount: number;
  format: string;
  error?: string;
}

export class MultiFormatSpatialModelLoader {
  private renderer?: THREE.WebGLRenderer;

  constructor(renderer?: THREE.WebGLRenderer) {
    this.renderer = renderer;
  }

  public async load(
    url: string,
    labelOrProgress?: string | ((pct: number) => void),
    maybeProgress?: (pct: number) => void
  ): Promise<SpatialModelLoadResult> {
    const onProgress =
      typeof labelOrProgress === 'function' ? labelOrProgress : maybeProgress;
    const ext = url.split('?')[0].split('.').pop()?.toLowerCase() || 'glb';
    try {
      onProgress?.(10);
      let root: THREE.Object3D | null = null;

      if (ext === 'glb' || ext === 'gltf') {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(url, (ev) => {
          if (ev.total > 0) onProgress?.(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
        });
        root = gltf.scene;
      } else if (ext === 'obj') {
        const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
        const loader = new OBJLoader();
        root = await loader.loadAsync(url);
      } else if (ext === 'fbx') {
        const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
        const loader = new FBXLoader();
        root = await loader.loadAsync(url);
      } else if (ext === 'stl') {
        const { STLLoader } = await import('three/addons/loaders/STLLoader.js');
        const loader = new STLLoader();
        const geom = await loader.loadAsync(url);
        root = new THREE.Mesh(
          geom,
          new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.45, metalness: 0.1 })
        );
      } else if (ext === 'ply') {
        const { PLYLoader } = await import('three/addons/loaders/PLYLoader.js');
        const loader = new PLYLoader();
        const geom = await loader.loadAsync(url);
        geom.computeVertexNormals();
        root = new THREE.Mesh(
          geom,
          new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.5, metalness: 0.05 })
        );
      } else {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(url);
        root = gltf.scene;
      }

      let triangles = 0;
      let meshCount = 0;
      if (root) {
        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            meshCount++;
            const geom = (child as THREE.Mesh).geometry;
            if (geom?.index) {
              triangles += Math.floor(geom.index.count / 3);
            } else if (geom?.attributes?.position) {
              triangles += Math.floor(geom.attributes.position.count / 3);
            }
          }
        });
      }

      onProgress?.(100);
      return {
        ok: Boolean(root),
        root: root || undefined,
        object: root || undefined,
        scene: root || undefined,
        triangles,
        meshCount,
        format: ext,
      };
    } catch (err) {
      return {
        ok: false,
        triangles: 0,
        meshCount: 0,
        format: ext,
        error: err instanceof Error ? err.message : 'Failed to load spatial model',
      };
    }
  }

  public async loadFromUrl(
    url: string,
    labelOrProgress?: string | ((pct: number) => void),
    maybeProgress?: (pct: number) => void
  ) {
    return this.load(url, labelOrProgress, maybeProgress);
  }

  public dispose(): void {
    void this.renderer;
  }
}

export async function decodeHdrOrExrToDataUrl(
  fileOrUrl: File | Blob | string
): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (typeof fileOrUrl === 'string') {
    return fileOrUrl;
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(fileOrUrl);
  });
}
