import type * as THREE from 'three';
import type { WebGLPerfSnapshot } from '@/lib/xr/universal-state';

const FRAME_HISTORY_LIMIT = 40;
const SAMPLE_EMIT_INTERVAL_MS = 350;
const FRAME_DROP_THRESHOLD_MS = 22.2; // < ~45 FPS considered a frame drop

const TEXTURE_SLOTS = [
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
] as const;

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function estimateTextureBytes(texture: THREE.Texture | null | undefined): number {
  if (!texture) return 0;
  const img = texture.image as
    | {
        width?: number;
        height?: number;
        videoWidth?: number;
        videoHeight?: number;
        data?: { byteLength?: number };
      }
    | Array<{ width?: number; height?: number }>
    | undefined;

  if (!img) return 0;

  if (Array.isArray(img)) {
    return img.reduce((acc, face) => {
      const w = face?.width || 256;
      const h = face?.height || 256;
      return acc + w * h * 4;
    }, 0);
  }

  if (img.data && typeof img.data.byteLength === 'number' && img.data.byteLength > 0) {
    return texture.generateMipmaps ? Math.round(img.data.byteLength * 1.33) : img.data.byteLength;
  }

  const w = img.width || img.videoWidth || 0;
  const h = img.height || img.videoHeight || 0;
  if (w <= 0 || h <= 0) return 0;

  // Approximate RGBA8 (4 BPP) + optional mipchain (1.33x)
  const raw = w * h * 4;
  return texture.generateMipmaps ? Math.round(raw * 1.33) : raw;
}

function estimateGeometryBytes(geometry: THREE.BufferGeometry | null | undefined): number {
  if (!geometry) return 0;
  let total = 0;
  const attrs = geometry.attributes as Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  for (const key of Object.keys(attrs)) {
    const attr = attrs[key];
    const arr = (attr as { array?: ArrayBufferView })?.array;
    if (arr && typeof arr.byteLength === 'number') {
      total += arr.byteLength;
    }
  }
  const indexArr = (geometry.index as { array?: ArrayBufferView } | null)?.array;
  if (indexArr && typeof indexArr.byteLength === 'number') {
    total += indexArr.byteLength;
  }
  return total;
}

export interface WebGLPerfRecordOptions {
  pmremTarget?: THREE.WebGLRenderTarget | null;
  extraGeometryBytes?: number;
  extraTextureBytes?: number;
}

/**
 * Lightweight frame-time & Three.js WebGL heap sampler.
 * Measures real render-loop delta times and periodically summarizes GPU geometry/texture heap sizes.
 */
export class WebGLPerfSampler {
  private readonly isSoftwareGl: boolean;
  private readonly onSample?: (snapshot: WebGLPerfSnapshot) => void;
  private lastFrameTs = 0;
  private lastEmitTs = 0;
  private frameHistory: number[] = [];
  private worstFrameTimeMs = 0;
  private dropCount = 0;

  constructor(
    isSoftwareGl: boolean,
    onSample?: (snapshot: WebGLPerfSnapshot) => void
  ) {
    this.isSoftwareGl = isSoftwareGl;
    this.onSample = onSample;
  }

  public recordFrame(
    nowMs: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    options?: WebGLPerfRecordOptions
  ): void {
    if (this.lastFrameTs === 0) {
      this.lastFrameTs = nowMs;
      return;
    }

    const rawDt = nowMs - this.lastFrameTs;
    const dtMs = Math.max(0.5, Math.min(rawDt, 500));
    this.frameHistory.push(Number(dtMs.toFixed(1)));
    if (this.frameHistory.length > FRAME_HISTORY_LIMIT) {
      this.frameHistory.shift();
    }
    if (dtMs > this.worstFrameTimeMs) {
      this.worstFrameTimeMs = Number(dtMs.toFixed(1));
    }
    // Flag frame drops (skip initial SwiftShader 65ms cap warning unless > 110ms)
    const threshold = this.isSoftwareGl ? 110 : FRAME_DROP_THRESHOLD_MS;
    if (dtMs > threshold) {
      this.dropCount += 1;
    }
    this.lastFrameTs = nowMs;

    if (!this.onSample) return;
    if (this.lastEmitTs !== 0 && nowMs - this.lastEmitTs < SAMPLE_EMIT_INTERVAL_MS) {
      return;
    }
    this.lastEmitTs = nowMs;
    this.onSample(this.captureSnapshot(nowMs, renderer, scene, options));
  }

  public captureSnapshot(
    nowMs: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    options?: WebGLPerfRecordOptions
  ): WebGLPerfSnapshot {
    const history = this.frameHistory;
    const latestMs = history.length > 0 ? history[history.length - 1] : 16.7;
    const avgMs =
      history.length > 0
        ? history.reduce((sum, v) => sum + v, 0) / history.length
        : 16.7;
    const fps = avgMs > 0 ? Math.min(240, Math.max(1, Math.round(1000 / avgMs))) : 60;

    const seenGeom = new Set<string>();
    const seenTex = new Set<string>();
    let geometryBytes = options?.extraGeometryBytes ?? 0;
    let textureBytes = options?.extraTextureBytes ?? 0;

    scene.traverse((obj) => {
      const renderable = obj as THREE.Mesh;
      if (renderable.geometry && !seenGeom.has(renderable.geometry.uuid)) {
        seenGeom.add(renderable.geometry.uuid);
        geometryBytes += estimateGeometryBytes(renderable.geometry);
      }

      const matCandidate = renderable.material;
      const mats = Array.isArray(matCandidate) ? matCandidate : matCandidate ? [matCandidate] : [];
      for (const mat of mats) {
        const record = mat as unknown as Record<string, unknown>;
        for (const slot of TEXTURE_SLOTS) {
          const tex = record[slot] as THREE.Texture | undefined;
          if (tex && tex.uuid && !seenTex.has(tex.uuid)) {
            seenTex.add(tex.uuid);
            textureBytes += estimateTextureBytes(tex);
          }
        }
      }
    });

    if (scene.environment && !seenTex.has(scene.environment.uuid)) {
      seenTex.add(scene.environment.uuid);
      textureBytes += estimateTextureBytes(scene.environment);
    }

    if (options?.pmremTarget) {
      const target = options.pmremTarget;
      const pmremBytes = target.width * target.height * 8; // HalfFloat/RGBA PMREM atlas
      if (!seenTex.has(target.texture.uuid)) {
        seenTex.add(target.texture.uuid);
        textureBytes += pmremBytes;
      }
    }

    // Add realistic baseline attribution for driver-tracked resources not directly traversed
    const infoMem = renderer.info.memory;
    const infoRender = renderer.info.render;
    const untrackedGeometries = Math.max(0, infoMem.geometries - seenGeom.size);
    const untrackedTextures = Math.max(0, infoMem.textures - seenTex.size);
    geometryBytes += untrackedGeometries * 16_384;
    textureBytes += untrackedTextures * 262_144;

    const perfMem = (
      typeof performance !== 'undefined'
        ? (performance as unknown as {
            memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number };
          }).memory
        : undefined
    );

    return {
      fps,
      frameTimeMs: Number(latestMs.toFixed(1)),
      avgFrameTimeMs: Number(avgMs.toFixed(1)),
      worstFrameTimeMs: Number(this.worstFrameTimeMs.toFixed(1)),
      dropCount: this.dropCount,
      frameHistoryMs: [...history],
      geometries: infoMem.geometries,
      textures: infoMem.textures,
      programs: renderer.info.programs?.length ?? 0,
      drawCalls: infoRender.calls,
      triangles: infoRender.triangles,
      points: infoRender.points,
      geometryBytes,
      textureBytes,
      totalGpuBytes: geometryBytes + textureBytes,
      jsHeapBytes: typeof perfMem?.usedJSHeapSize === 'number' ? perfMem.usedJSHeapSize : null,
      jsHeapLimitBytes:
        typeof perfMem?.jsHeapSizeLimit === 'number' ? perfMem.jsHeapSizeLimit : null,
      isSoftwareGl: this.isSoftwareGl,
      updatedAt: nowMs,
    };
  }

  public reset(): void {
    this.lastFrameTs = 0;
    this.lastEmitTs = 0;
    this.frameHistory = [];
    this.worstFrameTimeMs = 0;
    this.dropCount = 0;
  }
}
