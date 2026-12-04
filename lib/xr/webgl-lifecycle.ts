import type * as THREE from 'three';

export interface SpatialControlDisposable {
  dispose: () => void;
}

export interface DisposeThreeSceneOptions {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer | null;
  container?: HTMLElement | null;
  controls?: SpatialControlDisposable | null;
  pmremGenerator?: THREE.PMREMGenerator | null;
  pmremTarget?: THREE.WebGLRenderTarget | null;
  forceContextRelease?: boolean;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
  'lightMap',
  'specularMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'transmissionMap',
  'sheenColorMap',
  'sheenRoughnessMap',
] as const;

let cachedSoftwareWebGL: boolean | null = null;

export function isSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  if (cachedSoftwareWebGL !== null) return cachedSoftwareWebGL;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedSoftwareWebGL = true;
      return true;
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    let result = false;
    if (debugInfo) {
      const rendererName = String(
        gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
      );
      result = /SwiftShader|llvmpipe|softpipe/i.test(rendererName);
    }
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Safe no-op
    }
    cachedSoftwareWebGL = result;
    return result;
  } catch {
    cachedSoftwareWebGL = true;
    return true;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function bindWebGLContextEvents(
  canvas: HTMLCanvasElement,
  handlers: {
    isDisposing: () => boolean;
    onContextLost?: () => void;
    onContextRestored?: () => void;
  }
): () => void {
  const handleLost = (event: Event) => {
    event.preventDefault();
    if (handlers.isDisposing()) return;
    handlers.onContextLost?.();
  };

  const handleRestored = () => {
    if (handlers.isDisposing()) return;
    handlers.onContextRestored?.();
  };

  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost, false);
    canvas.removeEventListener('webglcontextrestored', handleRestored, false);
  };
}

export function disposeThreeMaterial(material: THREE.Material | null | undefined): void {
  if (!material) return;
  const record = material as unknown as Record<string, unknown>;
  for (const key of MATERIAL_TEXTURE_KEYS) {
    const candidate = record[key];
    if (candidate && typeof (candidate as THREE.Texture).dispose === 'function') {
      (candidate as THREE.Texture).dispose();
    }
  }
  material.dispose();
}

export function disposeThreeScene({
  scene,
  renderer,
  container,
  controls,
  pmremGenerator,
  pmremTarget,
  forceContextRelease = false,
}: DisposeThreeSceneOptions): void {
  controls?.dispose();

  if (renderer) {
    renderer.setAnimationLoop(null);
  }

  scene.traverse((object) => {
    const meshLike = object as THREE.Mesh;
    if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
      meshLike.geometry.dispose();
    }
    if (meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const mat of meshLike.material) {
          disposeThreeMaterial(mat);
        }
      } else {
        disposeThreeMaterial(meshLike.material);
      }
    }
  });

  if (scene.environment && typeof scene.environment.dispose === 'function') {
    scene.environment.dispose();
  }
  scene.environment = null;
  scene.background = null;
  scene.clear();

  pmremTarget?.dispose();
  pmremGenerator?.dispose();

  if (renderer) {
    const canvas = renderer.domElement;
    if (forceContextRelease) {
      try {
        renderer.forceContextLoss();
      } catch {
        // Safe no-op if context already lost or software fallback active
      }
    }
    renderer.dispose();
    if (container && canvas.parentNode === container) {
      container.removeChild(canvas);
    }
  }
}

export function isValidSpatialAssetUrl(raw?: string | null): raw is string {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
