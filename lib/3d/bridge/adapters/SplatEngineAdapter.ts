/**
 * Gaussian Splat Engine Adapter (SparkJS 2.0 / Three.js)
 *
 * Connects the unified VizSplatEngine (@sparkjsdev/spark + WebGL2 covariance
 * fallback) to the EngineBridge. Replaces legacy SuperSplat/PlayCanvas imports.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  EngineAdapter,
  EngineCommand,
  EngineEvent,
  EngineInitOptions,
  EngineType,
  SceneSnapshot,
  TelemetryMetrics,
  SpatialAlignment,
  AlignmentMarker,
  SplatLodTileDescriptor,
} from '../types';
import { VizSplatEngine } from '@/lib/xr/gaussian-splat-engine';
import { prefetchSplatAsset } from '@/lib/xr/splat-asset-cache';

const DEFAULT_PREFETCH_SPLAT_URL = '/splats/pavilion-site.spz';

export class SplatEngineAdapter implements EngineAdapter {
  public readonly engineType: EngineType = 'splat';
  public isInitialized = false;

  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private splatEngine: VizSplatEngine | null = null;
  private markerGroup: THREE.Group | null = null;
  private alignmentMarkers = new Map<string, THREE.Mesh>();
  private spatialAlignment: SpatialAlignment | null = null;
  private eventHandlers: Set<(event: EngineEvent) => void> = new Set();

  private rafId: number | null = null;
  private renderSuspended = false;
  private lastFrameTs = 0;
  private currentFps = 60;
  private lastCameraEmitTs = 0;

  // Camera-proximity multi-tile LoD scheduler state
  private pendingTiles: SplatLodTileDescriptor[] = [];
  private loadedTileIds = new Set<string>();
  private activeTileId: string | null = null;
  private tileLoadInFlight = false;
  private lastTileEvalTs = 0;

  public async init(options: EngineInitOptions): Promise<void> {
    if (this.isInitialized) return;
    this.container = options.container;
    if (!this.container) return;

    const width = Math.max(this.container.clientWidth || 800, 1);
    const height = Math.max(this.container.clientHeight || 600, 1);

    const renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: options.antialias ?? true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.pixelRatio || 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    if (!options.canvas) {
      this.container.appendChild(renderer.domElement);
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(options.backgroundColor || '#090d16');

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 500);
    camera.position.set(0, 3.2, 9.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 1.8, 0);
    controls.update();

    const grid = new THREE.GridHelper(24, 24, 0x38bdf8, 0x1e293b);
    grid.position.y = -0.02;
    scene.add(grid);

    const markerGroup = new THREE.Group();
    scene.add(markerGroup);

    const gl = renderer.getContext();
    const rendererInfo = gl?.getParameter?.(gl.RENDERER) || '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(String(rendererInfo));

    const splatEngine = new VizSplatEngine(renderer, isSoftwareGl, {
      onDirty: () => {
        if (this.renderer && this.scene && this.camera && !this.renderSuspended) {
          this.renderer.render(this.scene, this.camera);
        }
      },
      onLodTierChange: (lodTelemetry) => {
        this.emit({ type: 'LOD_TIER_CHANGED', payload: lodTelemetry });
      },
    });
    scene.add(splatEngine.rootGroup);

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.markerGroup = markerGroup;
    this.splatEngine = splatEngine;

    controls.addEventListener('change', () => {
      const now = performance.now();
      if (now - this.lastCameraEmitTs < 50) return;
      this.lastCameraEmitTs = now;
      this.emit({ type: 'CAMERA_MOVED', payload: this.readCameraPose() });
    });

    await splatEngine.setVisible(true);

    if (options.initialSnapshot?.environmentUrl) {
      await splatEngine.loadSplatUrl(options.initialSnapshot.environmentUrl);
    } else {
      // Warm persistent cache for bundled splat asset on idle so subsequent loads hit Cache Storage
      void prefetchSplatAsset(DEFAULT_PREFETCH_SPLAT_URL);
    }
    if (options.initialSnapshot?.camera) {
      this.applyCameraPose(options.initialSnapshot.camera);
    }

    this.lastFrameTs = performance.now();
    this.startLoop();

    this.isInitialized = true;
    this.emit({
      type: 'ENGINE_READY',
      payload: {
        engine: 'sparkjs-2.0',
        version: '2.4.0',
      },
    });
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (!this.renderer || !this.scene || !this.camera) return;
      const dtMs = Math.max(1, now - this.lastFrameTs);
      this.lastFrameTs = now;
      this.currentFps = Math.round(this.currentFps * 0.9 + (1000 / dtMs) * 0.1);

      if (!this.renderSuspended) {
        this.controls?.update();
        this.splatEngine?.tick(this.camera, false);
        if (this.pendingTiles.length > 0 && now - this.lastTileEvalTs >= 250) {
          this.lastTileEvalTs = now;
          this.evaluateProximityTileQueue();
        }
        this.renderer.render(this.scene, this.camera);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /**
   * Camera-proximity multi-tile LoD scheduler:
   * - Stage 1: Always prioritizes loading the nearest 'low' resolution base tile
   *   first and prefetches remaining low-res tiles into persistent Cache Storage.
   * - Stage 2: Once base low-res tiles are ready and the camera settles near a
   *   'high' resolution patch (within 2.5x patch radius), streams the closest
   *   high-res patch without stalling navigation.
   */
  private evaluateProximityTileQueue(): void {
    if (!this.camera || !this.splatEngine || this.tileLoadInFlight || this.pendingTiles.length === 0) {
      return;
    }

    const camPos = this.camera.position;
    const distanceToTile = (tile: SplatLodTileDescriptor): number => {
      const dx = camPos.x - tile.center.x;
      const dy = camPos.y - tile.center.y;
      const dz = camPos.z - tile.center.z;
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    };

    const lowResPending = this.pendingTiles
      .filter((t) => t.lod === 'low' && !this.loadedTileIds.has(t.id))
      .sort((a, b) => distanceToTile(a) - distanceToTile(b));

    if (lowResPending.length > 0) {
      const nearestLow = lowResPending[0];
      // Warm remaining low-res tiles in background cache
      for (let i = 1; i < lowResPending.length; i++) {
        void prefetchSplatAsset(lowResPending[i].url);
      }
      this.loadScheduledTile(nearestLow);
      return;
    }

    // Only promote high-res patches once camera motion has settled
    const lodTelemetry = this.splatEngine.getLodTelemetry();
    if (lodTelemetry.cameraSpeed > 2.6) return;

    const highResCandidates = this.pendingTiles
      .filter((t) => {
        if (t.lod !== 'high' || this.activeTileId === t.id) return false;
        const dist = distanceToTile(t);
        return dist <= Math.max(4, t.radius * 2.5);
      })
      .sort((a, b) => distanceToTile(a) - distanceToTile(b));

    if (highResCandidates.length > 0) {
      const nearestHigh = highResCandidates[0];
      if (!this.loadedTileIds.has(nearestHigh.id)) {
        this.loadScheduledTile(nearestHigh);
      }
    }
  }

  private loadScheduledTile(tile: SplatLodTileDescriptor): void {
    if (!this.splatEngine) return;
    this.tileLoadInFlight = true;
    void this.splatEngine
      .loadSplatUrl(tile.url, tile.label || tile.id)
      .then((res) => {
        if (res.ok) {
          this.loadedTileIds.add(tile.id);
          this.activeTileId = tile.id;
          this.emit({
            type: 'SPLAT_TILE_LOADED',
            payload: {
              id: tile.id,
              lod: tile.lod,
              fromCache: Boolean(res.fromCache),
              splatCount: res.splatCount,
            },
          });
        }
      })
      .finally(() => {
        this.tileLoadInFlight = false;
      });
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    for (const mesh of this.alignmentMarkers.values()) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      this.markerGroup?.remove(mesh);
    }
    this.alignmentMarkers.clear();

    this.splatEngine?.dispose();
    this.splatEngine = null;

    this.controls?.dispose();
    this.controls = null;

    if (this.renderer) {
      const dom = this.renderer.domElement;
      this.renderer.dispose();
      if (dom.parentElement) {
        dom.parentElement.removeChild(dom);
      }
      this.renderer = null;
    }

    this.pendingTiles = [];
    this.loadedTileIds.clear();
    this.activeTileId = null;
    this.tileLoadInFlight = false;
    this.scene = null;
    this.camera = null;
    this.markerGroup = null;
    this.container = null;
    this.isInitialized = false;
    this.eventHandlers.clear();
  }

  public resize(width: number, height: number): void {
    if (!this.renderer || !this.camera) return;
    const w = Math.max(width, 1);
    const h = Math.max(height, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public async dispatchCommand(command: EngineCommand): Promise<boolean> {
    if (!this.isInitialized) return false;

    switch (command.type) {
      case 'SET_CAMERA_POSE': {
        if (command.payload) {
          this.applyCameraPose(command.payload);
          return true;
        }
        return false;
      }

      case 'LOAD_SPLAT_URL': {
        if (command.payload?.url && this.splatEngine) {
          this.pendingTiles = [];
          this.loadedTileIds.clear();
          this.activeTileId = null;
          if (command.payload.lowResUrl && command.payload.highResUrl) {
            const res = await this.splatEngine.loadProgressiveSplat({
              lowResUrl: command.payload.lowResUrl,
              highResUrl: command.payload.highResUrl,
              label: command.payload.label,
              highResProximityRadius: command.payload.highResProximityRadius,
            });
            return res.ok;
          }
          const res = await this.splatEngine.loadSplatUrl(
            command.payload.url,
            command.payload.label
          );
          return res.ok;
        }
        return false;
      }

      case 'LOAD_SPLAT_TILES': {
        const tiles = command.payload?.tiles as SplatLodTileDescriptor[] | undefined;
        if (Array.isArray(tiles) && tiles.length > 0 && this.splatEngine) {
          this.pendingTiles = tiles;
          this.loadedTileIds.clear();
          this.activeTileId = null;
          this.evaluateProximityTileQueue();
          return true;
        }
        return false;
      }

      case 'APPLY_SPLAT_TUNING': {
        if (command.payload && this.splatEngine) {
          this.splatEngine.applyTuning(command.payload);
          return true;
        }
        return false;
      }

      case 'RESET_VIEW': {
        if (this.camera && this.controls) {
          this.camera.position.set(0, 3.2, 9.5);
          this.controls.target.set(0, 1.8, 0);
          this.controls.update();
          this.splatEngine?.triggerFlyIn();
          return true;
        }
        return false;
      }

      case 'SELECT_ENTITY':
      case 'SET_ACTIVE_TOOL': {
        return true;
      }

      default:
        return false;
    }
  }

  public onEvent(handler: (event: EngineEvent) => void): () => void {
    this.eventHandlers.add(handler);
    return () => {
      this.eventHandlers.delete(handler);
    };
  }

  public getSceneSnapshot(): SceneSnapshot {
    return {
      id: 'spark-splat-scene',
      version: 1,
      name: 'SparkJS 2.0 Gaussian Splat',
      engine: 'splat',
      camera: this.readCameraPose(),
      entities: [
        {
          id: 'splat-root',
          name: this.splatEngine?.sourceLabel || 'Architectural Gaussian Splat',
          type: 'splat',
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          visible: true,
        },
      ],
      materials: [],
      hotspots: [],
      spatialAlignment: this.spatialAlignment || undefined,
      timestamp: Date.now(),
      updatedAt: new Date().toISOString(),
    };
  }

  public async loadSceneSnapshot(snapshot: SceneSnapshot): Promise<void> {
    if (snapshot.spatialAlignment) {
      this.spatialAlignment = snapshot.spatialAlignment;
    }
    if (snapshot.environmentUrl && this.splatEngine) {
      await this.splatEngine.loadSplatUrl(snapshot.environmentUrl);
    }
    if (snapshot.camera) {
      this.applyCameraPose(snapshot.camera);
    }
    this.emit({ type: 'SCENE_LOADED', payload: { snapshot } });
  }

  public getTelemetry(): TelemetryMetrics {
    const count = this.splatEngine?.splatCount || 0;
    const lod = this.splatEngine?.getLodTelemetry();
    return {
      fps: this.currentFps,
      frameTimeMs: this.currentFps > 0 ? Math.round((1000 / this.currentFps) * 10) / 10 : 16.6,
      drawCalls: this.renderer?.info.render.calls || 1,
      triangles: count * 2,
      splatCount: count,
      webglContextState: 'active',
      lodTier: lod?.tier,
      lodRenderScale: lod?.lodRenderScale,
      lodSplatScale: lod?.lodSplatScale,
      cacheHit: lod?.cacheHit,
    };
  }

  // --- Alignment Methods ---

  setAlignment(alignment: SpatialAlignment): void {
    this.spatialAlignment = alignment;
  }

  addAlignmentMarker(marker: AlignmentMarker): void {
    if (!this.markerGroup) return;
    const pos = marker.worldPosition || marker.worldPoint;
    if (!pos) return;
    this.removeAlignmentMarker(marker.id);

    const geo = new THREE.SphereGeometry(0.14, 16, 16);
    const mat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    this.markerGroup.add(mesh);
    this.alignmentMarkers.set(marker.id, mesh);
  }

  removeAlignmentMarker(markerId: string): void {
    const existing = this.alignmentMarkers.get(markerId);
    if (!existing) return;
    this.markerGroup?.remove(existing);
    existing.geometry.dispose();
    (existing.material as THREE.Material).dispose();
    this.alignmentMarkers.delete(markerId);
  }

  setRenderSuspended(suspended: boolean): void {
    this.renderSuspended = suspended;
  }

  private emit(event: EngineEvent): void {
    this.eventHandlers.forEach((h) => h(event));
  }

  private applyCameraPose(pose: SceneSnapshot['camera']): void {
    if (!this.camera || !this.controls) return;
    if (pose.position) {
      this.camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    }
    if (pose.target) {
      this.controls.target.set(pose.target.x, pose.target.y, pose.target.z);
    }
    if (pose.fov && Number.isFinite(pose.fov)) {
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
    }
    this.controls.update();
  }

  private readCameraPose(): SceneSnapshot['camera'] {
    if (!this.camera || !this.controls) {
      return {
        position: { x: 0, y: 3.2, z: 9.5 },
        target: { x: 0, y: 1.8, z: 0 },
        fov: 55,
      };
    }
    return {
      position: {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
      },
      target: {
        x: this.controls.target.x,
        y: this.controls.target.y,
        z: this.controls.target.z,
      },
      fov: this.camera.fov,
    };
  }
}
