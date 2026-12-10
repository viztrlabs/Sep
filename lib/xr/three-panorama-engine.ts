import * as THREE from 'three';
import { isSoftwareWebGL } from '@/lib/xr/webgl-lifecycle';
import { WebGLPerfSampler } from '@/lib/xr/webgl-perf-monitor';
import type { WebGLPerfSnapshot } from '@/lib/xr/universal-state';
import { evaluateCameraJumpCurve } from '@/lib/xr/sphr-lighting-motion';

export interface PanoramaView {
  yaw: number;
  pitch: number;
  fov: number;
}

export interface ThreePanoramaEngineOptions {
  minFovRad?: number;
  maxFovRad?: number;
  minPitchRad?: number;
  maxPitchRad?: number;
  enableDamping?: boolean;
  onWebGLContextLost?: () => void;
  onWebGLContextRestored?: () => void;
  onPerfSample?: (snapshot: WebGLPerfSnapshot) => void;
}

export interface ThreePanoramaHotspotHandle {
  id: string;
  element: HTMLElement;
  yaw: number;
  pitch: number;
  destroy: () => void;
}

export class ThreePanoramaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sphere: THREE.Mesh;
  private sphereMat: THREE.MeshBasicMaterial;
  private overlayRoot: HTMLDivElement;

  private view: PanoramaView;
  private targetView: PanoramaView;
  private minFovRad: number;
  private maxFovRad: number;
  private minPitchRad: number;
  private maxPitchRad: number;

  private rafId: number | null = null;
  private disposed = false;
  private dragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private autorotateSpeedRadPerSec = 0;
  private dollyTransition: {
    startMs: number;
    durationMs: number;
    from: PanoramaView;
    to: PanoramaView;
  } | null = null;

  private hotspots = new Map<string, ThreePanoramaHotspotHandle>();
  private viewListeners = new Set<(view: PanoramaView) => void>();
  private floorRingClickListeners = new Set<(targetRoomId: string) => void>();
  private contextLostListeners = new Set<() => void>();
  private contextRestoredListeners = new Set<() => void>();
  private options: ThreePanoramaEngineOptions;
  private perfSampler: WebGLPerfSampler;
  private floorRingGroup: THREE.Group;
  private floorRings = new Map<string, { mesh: THREE.Mesh; targetRoomId: string }>();
  private measurementLine: THREE.Line | null = null;
  private cameraMode: 'walkthrough' | 'dollhouse' | 'floorplan' = 'walkthrough';

  constructor(
    container: HTMLElement,
    initialView: Partial<PanoramaView> = {},
    options: ThreePanoramaEngineOptions = {}
  ) {
    this.container = container;
    this.options = options;
    this.minFovRad = options.minFovRad ?? (30 * Math.PI) / 180;
    this.maxFovRad = options.maxFovRad ?? (120 * Math.PI) / 180;
    this.maxPitchRad = options.maxPitchRad ?? (85 * Math.PI) / 180;
    this.minPitchRad = options.minPitchRad ?? -this.maxPitchRad;

    this.view = {
      yaw: initialView.yaw ?? 0,
      pitch: initialView.pitch ?? 0,
      fov: initialView.fov ?? Math.PI / 2,
    };
    this.targetView = { ...this.view };

    const width = Math.max(container.clientWidth || 800, 1);
    const height = Math.max(container.clientHeight || 600, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      (this.view.fov * 180) / Math.PI,
      width / height,
      0.1,
      1000
    );

    const geom = new THREE.SphereGeometry(500, 60, 40);
    geom.scale(-1, 1, 1);
    this.sphereMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    this.sphere = new THREE.Mesh(geom, this.sphereMat);
    this.scene.add(this.sphere);

    this.floorRingGroup = new THREE.Group();
    this.scene.add(this.floorRingGroup);

    // Overlay DOM container for hotspots
    this.overlayRoot = document.createElement('div');
    this.overlayRoot.style.position = 'absolute';
    this.overlayRoot.style.inset = '0';
    this.overlayRoot.style.pointerEvents = 'none';
    this.overlayRoot.style.overflow = 'hidden';

    const softwareGl = isSoftwareWebGL();
    this.perfSampler = new WebGLPerfSampler(softwareGl, options.onPerfSample);
    if (typeof window !== 'undefined' && typeof WebGLRenderingContext !== 'undefined') {
      try {
        this.renderer = new THREE.WebGLRenderer({ antialias: !softwareGl, alpha: false });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGl ? 1 : 2));
        this.renderer.setSize(width, height);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.renderer.domElement.style.display = 'block';
        container.appendChild(this.renderer.domElement);

        this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
        window.addEventListener('pointermove', this.onPointerMove);
        window.addEventListener('pointerup', this.onPointerUp);
        this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: false });
        this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostEvent, false);
        this.renderer.domElement.addEventListener(
          'webglcontextrestored',
          this.onContextRestoredEvent,
          false
        );
      } catch {
        this.renderer = null;
      }
    }

    container.appendChild(this.overlayRoot);
    this.startLoop();
  }

  private onContextLostEvent = (e: Event) => {
    e.preventDefault();
    if (this.disposed) return;
    this.options.onWebGLContextLost?.();
    this.contextLostListeners.forEach((cb) => cb());
  };

  private onContextRestoredEvent = () => {
    if (this.disposed) return;
    this.options.onWebGLContextRestored?.();
    this.contextRestoredListeners.forEach((cb) => cb());
  };

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.dollyTransition = null;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const sens = 0.004 * (this.view.fov / (Math.PI / 2));
    this.targetView.yaw -= dx * sens;
    this.targetView.pitch = Math.max(
      this.minPitchRad,
      Math.min(this.maxPitchRad, this.targetView.pitch - dy * sens)
    );
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    this.dragging = false;
    if (moved <= 6 && this.renderer && e.target === this.renderer.domElement) {
      const hit = this.raycastFloorRing(e.clientX, e.clientY);
      if (hit) {
        this.floorRingClickListeners.forEach((cb) => cb(hit.targetRoomId));
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.08 : 0.92;
    this.zoomBy(factor);
  };

  private startLoop(): void {
    const softwareGl = isSoftwareWebGL();
    let last = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let lastSoftwareRender = 0;
    const step = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(step);
      if (softwareGl && now - lastSoftwareRender < 65) return;
      lastSoftwareRender = now;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      if (this.dollyTransition) {
        const elapsed = now - this.dollyTransition.startMs;
        const t = Math.min(1, elapsed / this.dollyTransition.durationMs);
        const { progress: ease, velocity } = evaluateCameraJumpCurve(t);
        const { from, to } = this.dollyTransition;
        this.targetView.yaw = from.yaw + (to.yaw - from.yaw) * ease;
        this.targetView.pitch = from.pitch + (to.pitch - from.pitch) * ease;
        this.targetView.fov = from.fov + (to.fov - from.fov) * ease;
        this.view = { ...this.targetView };
        if (this.renderer) {
          this.renderer.domElement.style.filter =
            velocity > 0.04 ? `blur(${(velocity * 2.1).toFixed(2)}px)` : '';
        }
        if (t >= 1) {
          this.dollyTransition = null;
          if (this.renderer) {
            this.renderer.domElement.style.filter = '';
          }
        }
      } else {
        if (this.autorotateSpeedRadPerSec !== 0 && !this.dragging) {
          this.targetView.yaw += this.autorotateSpeedRadPerSec * dt;
        }
        this.view.yaw += (this.targetView.yaw - this.view.yaw) * 0.25;
        this.view.pitch += (this.targetView.pitch - this.view.pitch) * 0.25;
        this.view.fov += (this.targetView.fov - this.view.fov) * 0.25;
      }

      const prevYaw = this.camera.rotation.y;

      this.camera.fov = (this.view.fov * 180) / Math.PI;
      this.camera.updateProjectionMatrix();

      const lookX = Math.cos(this.view.pitch) * Math.sin(this.view.yaw);
      const lookY = Math.sin(this.view.pitch);
      const lookZ = -Math.cos(this.view.pitch) * Math.cos(this.view.yaw);
      this.camera.lookAt(lookX, lookY, lookZ);

      this.updateHotspotPositions();
      if (this.renderer) {
        this.renderer.render(this.scene, this.camera);
        this.perfSampler.recordFrame(now, this.renderer, this.scene);
      }

      if (Math.abs(this.camera.rotation.y - prevYaw) > 1e-5 || this.dollyTransition) {
        this.emitViewChange();
      } else if (
        Math.abs(this.targetView.yaw - this.view.yaw) > 1e-4 ||
        Math.abs(this.targetView.pitch - this.view.pitch) > 1e-4 ||
        Math.abs(this.targetView.fov - this.view.fov) > 1e-4
      ) {
        this.emitViewChange();
      }
    };
    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(step);
    }
  }

  private emitViewChange(): void {
    const snapshot = { ...this.view };
    this.viewListeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {
        // ignore listener error
      }
    });
  }

  private updateHotspotPositions(): void {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 600;
    const vec = new THREE.Vector3();

    this.hotspots.forEach((h) => {
      const r = 100;
      vec.set(
        r * Math.cos(h.pitch) * Math.sin(h.yaw),
        r * Math.sin(h.pitch),
        -r * Math.cos(h.pitch) * Math.cos(h.yaw)
      );
      vec.project(this.camera);
      const visible = vec.z < 1;
      h.element.style.display = visible ? '' : 'none';
      if (visible) {
        const x = (vec.x * 0.5 + 0.5) * width;
        const y = (-vec.y * 0.5 + 0.5) * height;
        h.element.style.position = 'absolute';
        h.element.style.left = `${x}px`;
        h.element.style.top = `${y}px`;
        h.element.style.transform = 'translate(-50%, -50%)';
        h.element.style.pointerEvents = 'auto';
      }
    });
  }

  public async loadImage(url: string, _label?: string): Promise<void> {
    if (!url || this.disposed) return;
    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        url,
        (tex) => {
          if (this.disposed) {
            tex.dispose();
            resolve();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          const prev = this.sphereMat.map;
          this.sphereMat.map = tex;
          this.sphereMat.color.setHex(0xffffff);
          this.sphereMat.needsUpdate = true;
          prev?.dispose();
          resolve();
        },
        undefined,
        () => resolve()
      );
    });
  }

  public setLimits(limits: {
    minFovRad?: number;
    maxFovRad?: number;
    minPitchRad?: number;
    maxPitchRad?: number;
  }): void {
    if (limits.minFovRad !== undefined) this.minFovRad = limits.minFovRad;
    if (limits.maxFovRad !== undefined) this.maxFovRad = limits.maxFovRad;
    if (limits.minPitchRad !== undefined) this.minPitchRad = limits.minPitchRad;
    if (limits.maxPitchRad !== undefined) this.maxPitchRad = limits.maxPitchRad;
  }

  public setView(next: Partial<PanoramaView>, immediate = false): void {
    if (next.yaw !== undefined) this.targetView.yaw = next.yaw;
    if (next.pitch !== undefined) {
      this.targetView.pitch = Math.max(this.minPitchRad, Math.min(this.maxPitchRad, next.pitch));
    }
    if (next.fov !== undefined) {
      this.targetView.fov = Math.max(this.minFovRad, Math.min(this.maxFovRad, next.fov));
    }
    if (immediate) {
      this.view = { ...this.targetView };
      this.emitViewChange();
    }
  }

  public lookTo(next: Partial<PanoramaView>, durationMs = 650): void {
    const to: PanoramaView = {
      yaw: next.yaw ?? this.view.yaw,
      pitch: Math.max(
        this.minPitchRad,
        Math.min(this.maxPitchRad, next.pitch ?? this.view.pitch)
      ),
      fov: Math.max(this.minFovRad, Math.min(this.maxFovRad, next.fov ?? this.view.fov)),
    };
    this.dollyTransition = {
      startMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      durationMs: Math.max(120, durationMs),
      from: { ...this.view },
      to,
    };
  }

  public getView(): PanoramaView {
    return { ...this.view };
  }

  public zoomBy(factor: number): void {
    this.setView({ fov: this.targetView.fov * factor });
  }

  public setAutorotate(enabled: boolean, speedDegPerSec = 6): void {
    this.autorotateSpeedRadPerSec = enabled ? (speedDegPerSec * Math.PI) / 180 : 0;
  }

  public setCameraMode(mode: 'walkthrough' | 'dollhouse' | 'floorplan'): void {
    this.cameraMode = mode;
    void this.cameraMode;
  }

  public onViewChange(cb: (view: PanoramaView) => void): () => void {
    this.viewListeners.add(cb);
    return () => {
      this.viewListeners.delete(cb);
    };
  }

  public onFloorRingClick(cb: (targetRoomId: string) => void): () => void {
    this.floorRingClickListeners.add(cb);
    return () => {
      this.floorRingClickListeners.delete(cb);
    };
  }

  public onContextRestored(cb: () => void): () => void {
    this.contextRestoredListeners.add(cb);
    return () => {
      this.contextRestoredListeners.delete(cb);
    };
  }

  public coordinatesToScreen(yaw: number, pitch: number): { x: number; y: number } | null {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 600;
    const r = 100;
    const vec = new THREE.Vector3(
      r * Math.cos(pitch) * Math.sin(yaw),
      r * Math.sin(pitch),
      -r * Math.cos(pitch) * Math.cos(yaw)
    );
    vec.project(this.camera);
    if (vec.z >= 1) return null;
    return {
      x: (vec.x * 0.5 + 0.5) * width,
      y: (-vec.y * 0.5 + 0.5) * height,
    };
  }

  public createHotspot(
    element: HTMLElement,
    coords: { yaw: number; pitch: number }
  ): ThreePanoramaHotspotHandle {
    const id = `hs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    this.overlayRoot.appendChild(element);
    const handle: ThreePanoramaHotspotHandle = {
      id,
      element,
      yaw: coords.yaw,
      pitch: coords.pitch,
      destroy: () => this.destroyHotspot(handle),
    };
    this.hotspots.set(id, handle);
    this.updateHotspotPositions();
    return handle;
  }

  public destroyHotspot(handle: ThreePanoramaHotspotHandle): void {
    if (!handle) return;
    this.hotspots.delete(handle.id);
    if (handle.element?.parentNode === this.overlayRoot) {
      this.overlayRoot.removeChild(handle.element);
    }
  }

  public screenToCoordinates(x: number, y: number): { yaw: number; pitch: number } | null {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndcX = ((x - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((y - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const dir = raycaster.ray.direction.clone().normalize();
    const pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    const yaw = Math.atan2(dir.x, -dir.z);
    return { yaw, pitch };
  }

  public raycastSphere(clientX: number, clientY: number): [number, number, number] | null {
    const coords = this.screenToCoordinates(clientX, clientY);
    if (!coords) return null;
    const r = 10;
    return [
      r * Math.cos(coords.pitch) * Math.sin(coords.yaw),
      r * Math.sin(coords.pitch),
      -r * Math.cos(coords.pitch) * Math.cos(coords.yaw),
    ];
  }

  public setMeasurementLine(
    p1: [number, number, number] | null,
    p2: [number, number, number] | null
  ): void {
    if (this.measurementLine) {
      this.scene.remove(this.measurementLine);
      this.measurementLine.geometry.dispose();
      (this.measurementLine.material as THREE.Material).dispose();
      this.measurementLine = null;
    }
    if (!p1 || !p2) return;
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...p1),
      new THREE.Vector3(...p2),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0x63d7e8 });
    this.measurementLine = new THREE.Line(geom, mat);
    this.scene.add(this.measurementLine);
  }

  public syncSceneFloorRings(
    hotspots: Array<{ id?: string; targetSceneId?: string; yaw: number; pitch: number }>
  ): void {
    this.clearFloorRings();
    for (const h of hotspots) {
      if (!h.targetSceneId) continue;
      const ringGeo = new THREE.RingGeometry(0.18, 0.25, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x63d7e8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      const dist = 4;
      mesh.position.set(Math.sin(h.yaw) * dist, -1.4, -Math.cos(h.yaw) * dist);
      mesh.rotation.x = -Math.PI / 2;
      const id = h.id || `ring-${h.targetSceneId}`;
      this.floorRingGroup.add(mesh);
      this.floorRings.set(id, { mesh, targetRoomId: h.targetSceneId });
    }
  }

  public clearFloorRings(): void {
    this.floorRings.forEach(({ mesh }) => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    this.floorRings.clear();
    this.floorRingGroup.clear();
  }

  public setHoveredFloorRing(_ringId: string | null): void {
    // Visual highlight optional
  }

  public setSelectedFloorRing(_ringId: string | null): void {
    // Visual highlight optional
  }

  public raycastFloorRing(
    clientX: number,
    clientY: number
  ): { id: string; targetRoomId: string } | null {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height || this.floorRings.size === 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const entries = Array.from(this.floorRings.entries());
    const hits = raycaster.intersectObjects(
      entries.map(([, v]) => v.mesh),
      false
    );
    if (!hits.length) return null;
    const found = entries.find(([, v]) => v.mesh === hits[0].object);
    return found ? { id: found[0], targetRoomId: found[1].targetRoomId } : null;
  }

  public resize(width?: number, height?: number): void {
    const w = Math.max(width ?? this.container.clientWidth ?? 800, 1);
    const h = Math.max(height ?? this.container.clientHeight ?? 600, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer?.setSize(w, h);
    this.updateHotspotPositions();
  }

  public destroy(): void {
    this.disposed = true;
    this.perfSampler.reset();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.renderer.domElement.removeEventListener('wheel', this.onWheel);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostEvent);
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.onContextRestoredEvent
      );
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      try {
        this.renderer.forceContextLoss();
      } catch {
        // Safe no-op if context already lost
      }
      this.renderer.dispose();
      this.renderer = null;
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.clearFloorRings();
    this.setMeasurementLine(null, null);
    this.sphere.geometry.dispose();
    this.sphereMat.map?.dispose();
    this.sphereMat.dispose();
    if (this.overlayRoot.parentNode === this.container) {
      this.container.removeChild(this.overlayRoot);
    }
    this.hotspots.clear();
    this.viewListeners.clear();
    this.floorRingClickListeners.clear();
    this.contextLostListeners.clear();
    this.contextRestoredListeners.clear();
  }
}
