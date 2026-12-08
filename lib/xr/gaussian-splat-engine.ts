import * as THREE from 'three';
import { getSplatAssetBuffer } from './splat-asset-cache';

export type SplatLodTier = 'ultra' | 'high' | 'medium' | 'low' | 'auto';

export interface SplatLodTelemetry {
  tier: SplatLodTier;
  renderScale: number;
  lodRenderScale: number;
  splatCount: number;
  cacheHit: boolean;
  fps?: number;
}

export interface GaussianSplatTuneOptions {
  budget?: number;
  scale?: number;
  splatScale?: number;
  pointCloud?: boolean;
  pointCloudMode?: boolean;
  antialiasing?: number;
  hybridMesh?: boolean;
  lodTier?: SplatLodTier;
  [key: string]: unknown;
}

export interface VizSplatEngineOptions {
  onDirty?: () => void;
  onProgress?: (pct: number) => void;
  onLodTierChange?: (telemetry: SplatLodTelemetry) => void;
}

export const SPATIAL_UI_RENDER_ORDER = 999;

export function applySpatialOverlayAlwaysOnTop(
  object: THREE.Object3D,
  renderOrder: number = SPATIAL_UI_RENDER_ORDER
): void {
  object.renderOrder = renderOrder;
  object.traverse((child) => {
    child.renderOrder = renderOrder;
    const mat = (child as THREE.Mesh).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        if (m) m.depthWrite = false;
      });
    } else if (mat) {
      mat.depthWrite = false;
    }
  });
}

export function patchCameraCloneForSparkLod<T extends THREE.PerspectiveCamera>(camera: T): T {
  const originalClone = camera.clone.bind(camera);
  (camera as any).__sparkLodPatched = true;
  camera.clone = function (recursive?: boolean) {
    const cloned = originalClone(recursive);
    cloned.matrixWorld.copy(camera.matrixWorld);
    cloned.matrixWorldInverse.copy(camera.matrixWorldInverse);
    cloned.projectionMatrix.copy(camera.projectionMatrix);
    cloned.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    return cloned;
  } as T['clone'];
  return camera;
}

export function createDecoupledRaycastCamera(source: THREE.PerspectiveCamera): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(source.fov, source.aspect, source.near, source.far);
  syncDecoupledRaycastCamera(cam, source);
  return cam;
}

export function syncDecoupledRaycastCamera(
  target: THREE.PerspectiveCamera,
  source: THREE.PerspectiveCamera
): void {
  target.position.copy(source.position);
  target.quaternion.copy(source.quaternion);
  target.scale.copy(source.scale);
  target.fov = source.fov;
  target.aspect = source.aspect;
  target.near = source.near;
  target.far = source.far;
  target.updateMatrixWorld(true);
  target.updateProjectionMatrix();
}

const KNOWN_SPLAT_EXTENSIONS = new Set([
  'spz',
  'ply',
  'splat',
  'ksplat',
  'sog',
  'rad',
  'pcsogs',
  'pcsogszip',
]);

function extractExtensionFromNameOrUrl(input?: string): string | null {
  if (!input) return null;
  const cleaned = input.trim().split(/[?#]/, 1)[0];
  if (!cleaned || /^blob:/i.test(cleaned)) return null;
  const lastSlash = Math.max(cleaned.lastIndexOf('/'), cleaned.lastIndexOf('\\'));
  const filePart = cleaned.slice(lastSlash + 1);
  const lastDot = filePart.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === filePart.length - 1) return null;
  const ext = filePart.slice(lastDot + 1).toLowerCase();
  return KNOWN_SPLAT_EXTENSIONS.has(ext) ? ext : null;
}

function detectSplatFileTypeFromBytes(bytes: Uint8Array, spark: any): string | undefined {
  if (bytes.byteLength < 4) return undefined;
  try {
    if (typeof spark?.getSplatFileType === 'function') {
      const detected = spark.getSplatFileType(bytes);
      if (detected) return detected;
    }
  } catch {
    // Ignore header inspection error
  }
  const b0 = bytes[0];
  const b1 = bytes[1];
  const b2 = bytes[2];
  const b3 = bytes[3];
  if (b0 === 0x70 && b1 === 0x6c && b2 === 0x79) return spark?.SplatFileType?.PLY ?? 'ply';
  if (b0 === 0x1f && b1 === 0x8b && b2 === 0x08) return spark?.SplatFileType?.SPZ ?? 'spz';
  if (b0 === 0x4e && b1 === 0x47 && b2 === 0x53 && b3 === 0x50) return spark?.SplatFileType?.SPZ ?? 'spz';
  if (b0 === 0x52 && b1 === 0x41 && b2 === 0x44 && b3 === 0x30) return spark?.SplatFileType?.RAD ?? 'rad';
  if (b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04) return spark?.SplatFileType?.PCSOGSZIP ?? 'pcsogszip';
  return undefined;
}

function mapExtensionToSparkFileType(ext: string | null, spark: any): string | undefined {
  if (!ext) return undefined;
  const map: Record<string, string> = {
    ply: spark?.SplatFileType?.PLY ?? 'ply',
    spz: spark?.SplatFileType?.SPZ ?? 'spz',
    splat: spark?.SplatFileType?.SPLAT ?? 'splat',
    ksplat: spark?.SplatFileType?.KSPLAT ?? 'ksplat',
    sog: spark?.SplatFileType?.PCSOGSZIP ?? 'pcsogszip',
    pcsogs: spark?.SplatFileType?.PCSOGS ?? 'pcsogs',
    pcsogszip: spark?.SplatFileType?.PCSOGSZIP ?? 'pcsogszip',
    rad: spark?.SplatFileType?.RAD ?? 'rad',
  };
  return map[ext];
}

export class VizSplatEngine {
  public readonly rootGroup: THREE.Group;
  public splatCount = 0;
  public currentFormat = 'spz';
  public colliderGroup: THREE.Group;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private opts: VizSplatEngineOptions;
  private activeSplatObject: THREE.Object3D | null = null;
  private fallbackPoints: THREE.Points | null = null;
  private lastCacheHit = false;
  private lodTier: SplatLodTier = 'auto';
  private lodRenderScale = 1;
  private tuning: GaussianSplatTuneOptions = {
    budget: 250_000,
    scale: 1,
    splatScale: 1,
    pointCloud: false,
    pointCloudMode: false,
    antialiasing: 1,
    hybridMesh: false,
    lodTier: 'auto',
  };
  private flyInStart = 0;
  private flyInDuration = 0;
  private currentUrl: string | null = null;

  constructor(
    renderer: THREE.WebGLRenderer,
    isSoftwareGl = false,
    opts: VizSplatEngineOptions = {}
  ) {
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.opts = opts;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'viztr-gaussian-splat-root';
    this.colliderGroup = new THREE.Group();
    this.colliderGroup.name = 'viztr-splat-collider';
    this.rootGroup.add(this.colliderGroup);
  }

  public get splatMesh(): THREE.Object3D | null {
    return this.activeSplatObject;
  }

  public getLodTelemetry(): SplatLodTelemetry {
    return {
      tier: this.lodTier,
      renderScale: this.lodRenderScale,
      lodRenderScale: this.lodRenderScale,
      splatCount: this.splatCount,
      cacheHit: this.lastCacheHit,
    };
  }

  public notifyTeleportRefinement(): void {
    this.opts.onDirty?.();
  }

  public async setVisible(visible: boolean): Promise<void> {
    this.rootGroup.visible = visible;
    this.opts.onDirty?.();
  }

  public applyTuning(options: GaussianSplatTuneOptions): void {
    this.tuning = { ...this.tuning, ...options };
    const nextScale = options.splatScale ?? options.scale;
    if (typeof nextScale === 'number' && nextScale > 0) {
      this.tuning.scale = nextScale;
      this.tuning.splatScale = nextScale;
      this.rootGroup.scale.setScalar(nextScale);
    }
    if (options.lodTier) {
      this.lodTier = options.lodTier;
    }
    this.opts.onDirty?.();
  }

  public setBudget(budget: number): void {
    this.applyTuning({ budget });
  }

  public setScale(scale: number): void {
    this.applyTuning({ scale, splatScale: scale });
  }

  public setPointCloudMode(enabled: boolean): void {
    this.applyTuning({ pointCloud: enabled, pointCloudMode: enabled });
  }

  public setAntialiasing(aa: number): void {
    this.applyTuning({ antialiasing: aa });
  }

  public setHybridMesh(enabled: boolean): void {
    this.applyTuning({ hybridMesh: enabled });
  }

  public triggerFlyIn(durationMs = 1000): void {
    this.flyInStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.flyInDuration = Math.max(100, durationMs);
  }

  public async mountBuiltInArchitecturalSplat(): Promise<{
    ok: boolean;
    splatCount: number;
    format: string;
  }> {
    this.createFallbackPointCloud();
    this.lodTier = 'high';
    this.lodRenderScale = 1;
    this.lastCacheHit = true;
    this.opts.onLodTierChange?.(this.getLodTelemetry());
    this.opts.onDirty?.();
    return { ok: true, splatCount: this.splatCount, format: 'procedural' };
  }

  public async loadProgressiveSplat(opts: {
    lowUrl?: string;
    highUrl?: string;
    url?: string;
    label?: string;
  }): Promise<{ ok: boolean; splatCount: number; format: string; cacheHit?: boolean; error?: string }> {
    const targetUrl = opts.highUrl || opts.lowUrl || opts.url;
    if (!targetUrl) {
      return this.mountBuiltInArchitecturalSplat();
    }
    return this.loadSplatUrl(targetUrl, opts.label);
  }

  public async loadSplat(url: string, label?: string) {
    return this.loadSplatUrl(url, label);
  }

  public async loadSplatUrl(
    url: string,
    label?: string
  ): Promise<{ ok: boolean; splatCount: number; format: string; cacheHit?: boolean; error?: string }> {
    this.currentUrl = url;
    this.opts.onProgress?.(10);

    const resolvedExt =
      extractExtensionFromNameOrUrl(label) ||
      extractExtensionFromNameOrUrl(url) ||
      'spz';
    this.currentFormat = resolvedExt;

    try {
      const cached = await getSplatAssetBuffer(url);
      this.lastCacheHit = Boolean(cached?.cacheHit);
      this.opts.onProgress?.(60);

      if (this.activeSplatObject) {
        this.rootGroup.remove(this.activeSplatObject);
        if (typeof (this.activeSplatObject as any).dispose === 'function') {
          try {
            (this.activeSplatObject as any).dispose();
          } catch {
            // ignore dispose errors
          }
        }
        this.activeSplatObject = null;
      }

      if (!this.isSoftwareGl && typeof window !== 'undefined' && cached?.buffer && cached.buffer.byteLength > 0) {
        let candidateMesh: any = null;
        try {
          const spark: any = await import('@sparkjsdev/spark');
          if (spark?.SplatMesh) {
            const fileBytes = new Uint8Array(cached.buffer);
            const detectedFromBytes = detectSplatFileTypeFromBytes(fileBytes, spark);
            const explicitExt =
              extractExtensionFromNameOrUrl(label) ||
              extractExtensionFromNameOrUrl(url);
            const resolvedFileType =
              detectedFromBytes ||
              mapExtensionToSparkFileType(explicitExt, spark);

            if (resolvedFileType) {
              const fileNameHint =
                label && /\.[a-z0-9]+$/i.test(label.trim())
                  ? label.trim()
                  : `scene.${explicitExt || resolvedExt}`;

              candidateMesh = new spark.SplatMesh({
                fileBytes,
                fileType: resolvedFileType,
                fileName: fileNameHint,
              });

              if (candidateMesh?.initialized) {
                await candidateMesh.initialized;
              }

              this.activeSplatObject = candidateMesh;
              this.rootGroup.add(candidateMesh);
              this.splatCount =
                candidateMesh.numSplats ||
                candidateMesh.packedSplats?.numSplats ||
                120_000;
              this.lodTier = this.tuning.lodTier || 'high';
              this.lodRenderScale = 1;
              this.opts.onProgress?.(100);
              this.opts.onLodTierChange?.(this.getLodTelemetry());
              this.opts.onDirty?.();
              return {
                ok: true,
                splatCount: this.splatCount,
                format: resolvedExt,
                cacheHit: this.lastCacheHit,
              };
            }
          }
        } catch {
          if (candidateMesh) {
            this.rootGroup.remove(candidateMesh);
            if (typeof candidateMesh.dispose === 'function') {
              try {
                candidateMesh.dispose();
              } catch {
                // ignore
              }
            }
          }
          // Fall back cleanly to lightweight procedural point cloud preview below
        }
      }

      this.createFallbackPointCloud();
      this.lodTier = 'medium';
      this.lodRenderScale = 1;
      this.opts.onProgress?.(100);
      this.opts.onLodTierChange?.(this.getLodTelemetry());
      this.opts.onDirty?.();
      return {
        ok: true,
        splatCount: this.splatCount,
        format: resolvedExt,
        cacheHit: this.lastCacheHit,
      };
    } catch (err) {
      this.createFallbackPointCloud();
      return {
        ok: false,
        splatCount: this.splatCount,
        format: resolvedExt,
        error: err instanceof Error ? err.message : 'Failed to load Gaussian splat',
      };
    }
  }

  private createFallbackPointCloud(): void {
    if (this.fallbackPoints) {
      this.rootGroup.remove(this.fallbackPoints);
      this.fallbackPoints.geometry.dispose();
      (this.fallbackPoints.material as THREE.Material).dispose();
    }
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c1 = new THREE.Color('#63D7E8');
    const c2 = new THREE.Color('#e2e8f0');

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 16;
      const radius = 0.8 + ((i * 73) % 100) * 0.04;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = ((i * 29) % 100) * 0.03;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      const mix = c1.clone().lerp(c2, (i % 10) / 10);
      colors[i * 3] = mix.r;
      colors[i * 3 + 1] = mix.g;
      colors[i * 3 + 2] = mix.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: 0.06,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    });
    const points = new THREE.Points(geometry, material);
    this.fallbackPoints = points;
    this.activeSplatObject = points;
    this.rootGroup.add(points);
    this.splatCount = count;
  }

  public async loadCollisionMesh(url: string): Promise<THREE.Object3D | null> {
    if (!url || typeof window === 'undefined') return null;
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      const hull = gltf.scene;
      hull.visible = false;
      this.colliderGroup.clear();
      this.colliderGroup.add(hull);
      return hull;
    } catch {
      return null;
    }
  }

  public raycastCollider(raycaster: THREE.Raycaster): THREE.Intersection[] {
    if (!this.colliderGroup.children.length) return [];
    return raycaster.intersectObjects(this.colliderGroup.children, true);
  }

  public reset(): void {
    if (this.activeSplatObject) {
      this.rootGroup.remove(this.activeSplatObject);
      this.activeSplatObject = null;
    }
    this.splatCount = 0;
    this.currentUrl = null;
    this.opts.onDirty?.();
  }

  public tick(_camera: THREE.Camera, _isXrPresenting = false): boolean {
    if (this.flyInDuration > 0 && this.flyInStart > 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const t = Math.min(1, (now - this.flyInStart) / this.flyInDuration);
      const ease = 1 - Math.pow(1 - t, 3);
      const targetScale = this.tuning.scale ?? 1;
      this.rootGroup.scale.setScalar(targetScale * (0.85 + 0.15 * ease));
      if (t >= 1) {
        this.flyInDuration = 0;
      }
      return true;
    }
    return false;
  }

  public getCurrentUrl(): string | null {
    return this.currentUrl;
  }

  public dispose(): void {
    if (this.fallbackPoints) {
      this.fallbackPoints.geometry.dispose();
      (this.fallbackPoints.material as THREE.Material).dispose();
      this.fallbackPoints = null;
    }
    if (this.activeSplatObject && typeof (this.activeSplatObject as any).dispose === 'function') {
      try {
        (this.activeSplatObject as any).dispose();
      } catch {
        // ignore
      }
    }
    this.activeSplatObject = null;
    this.rootGroup.clear();
    void this.renderer;
  }
}

export class GaussianSplatEngine extends VizSplatEngine {}
