/**
 * Three.js SPHR 360° Panorama Engine Adapter
 *
 * Connects the unified ThreePanoramaEngine to the EngineBridge under the
 * existing 'marzipano' adapter slot so all tour bridge consumers seamlessly
 * use Three.js without bundling the standalone marzipano dependency.
 */

import {
  EngineAdapter,
  EngineCommand,
  EngineEvent,
  EngineInitOptions,
  EngineType,
  SceneSnapshot,
  TelemetryMetrics,
  HotspotData,
  SpatialAlignment,
  AlignmentMarker,
} from '../types';
import { IDENTITY_ALIGNMENT, yawPitchToDirection } from '../spatial';
import {
  ThreePanoramaEngine,
  type ThreePanoramaHotspotHandle,
} from '@/lib/xr/three-panorama-engine';

export class MarzipanoEngineAdapter implements EngineAdapter {
  public readonly engineType: EngineType = 'marzipano';
  public isInitialized = false;

  private container: HTMLElement | null = null;
  private engine: ThreePanoramaEngine | null = null;
  private spatialAlignment = IDENTITY_ALIGNMENT;
  private hotspots: Map<string, { data: HotspotData; handle: ThreePanoramaHotspotHandle }> =
    new Map();
  private alignmentMarkers: Map<string, ThreePanoramaHotspotHandle> = new Map();
  private eventHandlers: Set<(event: EngineEvent) => void> = new Set();
  private viewChangeUnsub: (() => void) | null = null;

  public async init(options: EngineInitOptions): Promise<void> {
    if (this.isInitialized) return;
    this.container = options.container;
    if (!this.container) return;

    this.engine = new ThreePanoramaEngine(
      this.container,
      {
        yaw: 0,
        pitch: 0,
        fov: (60 * Math.PI) / 180,
      },
      {
        minFovRad: (35 * Math.PI) / 180,
        maxFovRad: (120 * Math.PI) / 180,
      }
    );

    const samplePanoUrl =
      options.initialSnapshot?.environmentUrl ||
      'https://images.unsplash.com/photo-1557683316-973673baf926?w=2048&q=80';

    try {
      await this.engine.loadImage(samplePanoUrl);
    } catch {
      // Allow initialization even if remote sample panorama is offline
    }

    this.viewChangeUnsub = this.engine.onViewChange((v) => {
      const yawDeg = (v.yaw * 180) / Math.PI;
      const pitchDeg = (v.pitch * 180) / Math.PI;
      const fovDeg = (v.fov * 180) / Math.PI;

      this.emit({
        type: 'CAMERA_MOVED',
        payload: {
          position: { x: 0, y: 0, z: 0 },
          target: yawPitchToDirection(yawDeg, pitchDeg),
          yaw: yawDeg,
          pitch: pitchDeg,
          fov: fovDeg,
        },
      });
    });

    if (options.initialSnapshot?.hotspots) {
      options.initialSnapshot.hotspots.forEach((h) => this.addHotspot(h));
    }

    this.isInitialized = true;
    this.emit({
      type: 'ENGINE_READY',
      payload: { engine: 'three-sphr-panorama', version: '2.0.0' },
    });
  }

  public destroy(): void {
    if (this.viewChangeUnsub) {
      this.viewChangeUnsub();
      this.viewChangeUnsub = null;
    }

    this.hotspots.clear();
    this.alignmentMarkers.clear();

    if (this.engine) {
      try {
        this.engine.destroy();
      } catch {
        /* cleanup */
      }
      this.engine = null;
    }

    this.container = null;
    this.isInitialized = false;
    this.eventHandlers.clear();
  }

  public resize(_width: number, _height: number): void {
    this.engine?.resize();
  }

  public async dispatchCommand(command: EngineCommand): Promise<boolean> {
    if (!this.isInitialized || !this.engine) return false;

    switch (command.type) {
      case 'SET_CAMERA_POSE': {
        const { yaw, pitch, fov } = command.payload;
        this.engine.setView(
          {
            ...(yaw !== undefined ? { yaw: (yaw * Math.PI) / 180 } : {}),
            ...(pitch !== undefined ? { pitch: (pitch * Math.PI) / 180 } : {}),
            ...(fov !== undefined ? { fov: (fov * Math.PI) / 180 } : {}),
          },
          true
        );
        return true;
      }

      case 'ADD_HOTSPOT': {
        this.addHotspot(command.payload);
        return true;
      }

      case 'UPDATE_HOTSPOT': {
        const { id, patch } = command.payload;
        const entry = this.hotspots.get(id);
        if (entry) {
          entry.data = { ...entry.data, ...patch };
          if (patch.yaw !== undefined && patch.pitch !== undefined) {
            this.engine.destroyHotspot(entry.handle);
            this.createHotspotElement(entry.data);
          }
          return true;
        }
        return false;
      }

      case 'DELETE_HOTSPOT': {
        const entry = this.hotspots.get(command.payload.id);
        if (entry) {
          this.engine.destroyHotspot(entry.handle);
          this.hotspots.delete(command.payload.id);
          return true;
        }
        return false;
      }

      case 'RESET_VIEW': {
        this.engine.setView({ yaw: 0, pitch: 0, fov: (60 * Math.PI) / 180 }, true);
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
    const hotspots = Array.from(this.hotspots.values()).map((h) => h.data);
    const v = this.engine?.getView();
    const yawDeg = v ? (v.yaw * 180) / Math.PI : 0;
    const pitchDeg = v ? (v.pitch * 180) / Math.PI : 0;
    const fovDeg = v ? (v.fov * 180) / Math.PI : 60;

    return {
      id: 'sphr-tour-scene',
      version: 1,
      name: '360 Virtual Tour',
      engine: 'marzipano',
      camera: {
        position: { x: 0, y: 0, z: 0 },
        target: yawPitchToDirection(yawDeg, pitchDeg),
        yaw: yawDeg,
        pitch: pitchDeg,
        fov: fovDeg,
      },
      entities: [],
      materials: [],
      hotspots,
      spatialAlignment: this.spatialAlignment,
      updatedAt: new Date().toISOString(),
    };
  }

  public async loadSceneSnapshot(snapshot: SceneSnapshot): Promise<void> {
    this.spatialAlignment = snapshot.spatialAlignment || IDENTITY_ALIGNMENT;

    if (this.engine) {
      this.hotspots.forEach(({ handle }) => this.engine!.destroyHotspot(handle));
    }
    this.hotspots.clear();

    if (snapshot.environmentUrl && this.engine) {
      try {
        await this.engine.loadImage(snapshot.environmentUrl);
      } catch {
        // Keep existing texture if image fails to load
      }
    }

    if (snapshot.hotspots) {
      snapshot.hotspots.forEach((h) => this.addHotspot(h));
    }

    if (snapshot.camera && this.engine) {
      this.engine.setView(
        {
          yaw: ((snapshot.camera.yaw || 0) * Math.PI) / 180,
          pitch: ((snapshot.camera.pitch || 0) * Math.PI) / 180,
          fov: ((snapshot.camera.fov || 60) * Math.PI) / 180,
        },
        true
      );
    }

    this.emit({ type: 'SCENE_LOADED', payload: { snapshot } });
  }

  public getTelemetry(): TelemetryMetrics {
    return {
      fps: 60,
      frameTimeMs: 16.6,
      drawCalls: 1,
      triangles: 4800,
      webglContextState: 'active',
    };
  }

  private addHotspot(data: HotspotData) {
    if (!this.engine) return;
    this.createHotspotElement(data);
  }

  private createHotspotElement(data: HotspotData) {
    if (!this.engine) return;
    const el = document.createElement('div');
    el.className = 'sphr-hotspot-pin cursor-pointer transition-transform hover:scale-125';
    el.style.width = '32px';
    el.style.height = '32px';
    el.style.borderRadius = '50%';
    el.style.backgroundColor = data.color || '#dbfcff';
    el.style.border = '2px solid white';
    el.style.boxShadow = '0 0 10px rgba(0,0,0,0.5)';
    el.title = data.title;

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.emit({
        type: 'HOTSPOT_SELECTED',
        payload: { hotspotId: data.id },
      });
    });

    const handle = this.engine.createHotspot(el, {
      yaw: ((data.yaw || 0) * Math.PI) / 180,
      pitch: ((data.pitch || 0) * Math.PI) / 180,
    });
    this.hotspots.set(data.id, { data, handle });
  }

  // --- Alignment Methods ---

  setAlignment(alignment: SpatialAlignment): void {
    this.spatialAlignment = alignment;
  }

  addAlignmentMarker(marker: AlignmentMarker): void {
    if (!this.engine) return;
    const el = document.createElement('div');
    el.className = 'alignment-marker';
    el.style.width = '16px';
    el.style.height = '16px';
    el.style.borderRadius = '50%';
    el.style.backgroundColor = '#f59e0b';
    el.style.border = '2px solid white';
    el.style.boxShadow = '0 0 8px rgba(245,158,11,0.5)';
    el.style.pointerEvents = 'none';
    el.title = marker.label || `Marker ${marker.id}`;
    el.dataset.markerId = marker.id;

    const handle = this.engine.createHotspot(el, {
      yaw: (marker.yaw * Math.PI) / 180,
      pitch: (marker.pitch * Math.PI) / 180,
    });
    this.alignmentMarkers.set(marker.id, handle);
  }

  removeAlignmentMarker(markerId: string): void {
    const handle = this.alignmentMarkers.get(markerId);
    if (handle && this.engine) {
      this.engine.destroyHotspot(handle);
      this.alignmentMarkers.delete(markerId);
    }
  }

  setAlignmentOverlayVisibility(visible: boolean): void {
    for (const handle of this.alignmentMarkers.values()) {
      handle.el.style.visibility = visible ? 'visible' : 'hidden';
    }
  }

  beginAlignmentPointPick(markerId: string): void {
    if (!this.engine || !this.container) return;
    const container = this.container;
    const onClick = (e: MouseEvent) => {
      if (!this.engine) return;
      const rect = container.getBoundingClientRect();
      const coords = this.engine.screenToCoordinates(e.clientX - rect.left, e.clientY - rect.top);
      if (coords) {
        const yaw = (coords.yaw * 180) / Math.PI;
        const pitch = (coords.pitch * 180) / Math.PI;
        const direction = yawPitchToDirection(yaw, pitch);
        this.emit({
          type: 'ALIGNMENT_POINT_PICKED',
          payload: { markerId, yaw, pitch, worldPoint: direction },
        });
      }
      container.removeEventListener('click', onClick);
    };
    container.addEventListener('click', onClick, { once: true });
  }

  private emit(event: EngineEvent): void {
    this.eventHandlers.forEach((h) => h(event));
  }
}
