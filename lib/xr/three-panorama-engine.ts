'use client';

import * as THREE from 'three';
import { clampTextureToMaxGpuSize } from '@/lib/xr/texture-clamp';

export interface PanoramaCoords {
  yaw: number;   // radians, 0 = -Z, +PI/2 = +X
  pitch: number; // radians, +PI/2 = up (+Y), -PI/2 = down (-Y)
}

export interface PanoramaViewParams extends PanoramaCoords {
  fov: number; // vertical FOV in radians
}

export interface PanoramaEngineLimits {
  minFovRad?: number;
  maxFovRad?: number;
  minPitchRad?: number;
  maxPitchRad?: number;
}

export interface ThreePanoramaHotspotHandle {
  id: string;
  el: HTMLElement;
  yaw: number;
  pitch: number;
}

const DEFAULT_MIN_FOV = THREE.MathUtils.degToRad(32);
const DEFAULT_MAX_FOV = THREE.MathUtils.degToRad(115);
const DEFAULT_MIN_PITCH = THREE.MathUtils.degToRad(-85);
const DEFAULT_MAX_PITCH = THREE.MathUtils.degToRad(85);

export function yawPitchToVector(yaw: number, pitch: number, out = new THREE.Vector3()): THREE.Vector3 {
  const cosP = Math.cos(pitch);
  return out.set(Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP);
}

export function vectorToYawPitch(dir: THREE.Vector3): PanoramaCoords {
  const n = dir.clone().normalize();
  return {
    yaw: Math.atan2(n.x, -n.z),
    pitch: Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)),
  };
}

/**
 * Unified Three.js 360° Equirectangular Panorama Engine (SPHR pattern).
 * Replaces Marzipano across Virtual Tour, Landing Dashboard, Tour Builder,
 * and EngineBridge without adding a second WebGL engine.
 */
export class ThreePanoramaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sphereGeo: THREE.SphereGeometry;
  private sphereMat: THREE.MeshBasicMaterial;
  private sphereMesh: THREE.Mesh;
  private textureLoader: THREE.TextureLoader;
  private currentTexture: THREE.Texture | null = null;
  private hotspotOverlay: HTMLDivElement;

  private yaw = 0;
  private pitch = 0;
  private fov = THREE.MathUtils.degToRad(80);
  private targetYaw = 0;
  private targetPitch = 0;
  private targetFov = THREE.MathUtils.degToRad(80);
  private limits: Required<PanoramaEngineLimits>;

  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  private autorotateEnabled = false;
  private autorotateSpeedRad = 0;
  private lastInteractionTs = 0;
  private rafId: number | null = null;
  private lastFrameTs = 0;
  private disposed = false;

  private hotspots = new Map<string, ThreePanoramaHotspotHandle>();
  private hotspotSeq = 0;
  private viewListeners = new Set<(view: PanoramaViewParams) => void>();
  private contextRestoredListeners = new Set<() => void>();
  private resizeObserver: ResizeObserver | null = null;

  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialView?: Partial<PanoramaViewParams>,
    limits?: PanoramaEngineLimits
  ) {
    this.container = container;
    this.limits = {
      minFovRad: limits?.minFovRad ?? DEFAULT_MIN_FOV,
      maxFovRad: limits?.maxFovRad ?? DEFAULT_MAX_FOV,
      minPitchRad: limits?.minPitchRad ?? DEFAULT_MIN_PITCH,
      maxPitchRad: limits?.maxPitchRad ?? DEFAULT_MAX_PITCH,
    };

    const computedPos = window.getComputedStyle(container).position;
    if (computedPos === 'static') {
      container.style.position = 'relative';
    }

    const width = Math.max(container.clientWidth || 640, 1);
    const height = Math.max(container.clientHeight || 360, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d16);

    this.fov = THREE.MathUtils.clamp(
      initialView?.fov ?? THREE.MathUtils.degToRad(80),
      this.limits.minFovRad,
      this.limits.maxFovRad
    );
    this.yaw = initialView?.yaw ?? 0;
    this.pitch = THREE.MathUtils.clamp(
      initialView?.pitch ?? 0,
      this.limits.minPitchRad,
      this.limits.maxPitchRad
    );
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.targetFov = this.fov;

    this.camera = new THREE.PerspectiveCamera(
      THREE.MathUtils.radToDeg(this.fov),
      width / height,
      0.1,
      1100
    );
    this.camera.position.set(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Inverted equirectangular sphere rotated so UV u=0.5 faces -Z (yaw=0)
    this.sphereGeo = new THREE.SphereGeometry(500, 60, 40);
    this.sphereGeo.scale(-1, 1, 1);
    this.sphereMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      depthWrite: false,
    });
    this.sphereMesh = new THREE.Mesh(this.sphereGeo, this.sphereMat);
    this.sphereMesh.rotation.y = Math.PI / 2;
    this.scene.add(this.sphereMesh);

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous');

    // DOM overlay layer for 3D-projected hotspots & alignment markers
    this.hotspotOverlay = document.createElement('div');
    this.hotspotOverlay.style.position = 'absolute';
    this.hotspotOverlay.style.inset = '0';
    this.hotspotOverlay.style.overflow = 'hidden';
    this.hotspotOverlay.style.pointerEvents = 'none';
    this.hotspotOverlay.style.zIndex = '10';
    this.container.appendChild(this.hotspotOverlay);

    this.bindEvents();
    this.applyCameraOrientation();
    this.lastFrameTs = performance.now();
    this.startLoop();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
  }

  private pointerDownPos = { x: 0, y: 0 };

  private handlePointerDown = (e: PointerEvent) => {
    this.lastInteractionTs = performance.now();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic event
    }
    if (this.activePointers.size === 1) {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (this.activePointers.size === 2) {
      this.isDragging = false;
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) {
      if (!this.isDragging && this.floorRingVisuals.length > 0) {
        const hit = this.raycastFloorRing(e.clientX, e.clientY);
        this.setHoveredFloorRing(hit?.id ?? null);
      }
      return;
    }
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist && this.lastPinchDist > 4 && dist > 4) {
        const factor = this.lastPinchDist / dist;
        this.targetFov = THREE.MathUtils.clamp(
          this.targetFov * factor,
          this.limits.minFovRad,
          this.limits.maxFovRad
        );
      }
      this.lastPinchDist = dist;
      this.lastInteractionTs = performance.now();
      return;
    }

    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const width = Math.max(this.container.clientWidth || 640, 1);
    const scale = this.fov / width;
    this.targetYaw -= dx * scale * 1.15;
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch + dy * scale * 1.15,
      this.limits.minPitchRad,
      this.limits.maxPitchRad
    );
    this.lastInteractionTs = performance.now();
  };

  private handlePointerUp = (e: PointerEvent) => {
    const distMoved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (distMoved < 6 && this.floorRingVisuals.length > 0) {
      const hitRing = this.raycastFloorRing(e.clientX, e.clientY);
      if (hitRing) {
        this.dollyToDisc(hitRing, (targetRoomId) => {
          this.floorRingClickListeners.forEach((cb) => cb(targetRoomId));
        });
      }
    }
    this.activePointers.delete(e.pointerId);
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }
    if (this.activePointers.size === 0) {
      this.isDragging = false;
    }
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.07 : 0.93;
    this.targetFov = THREE.MathUtils.clamp(
      this.targetFov * factor,
      this.limits.minFovRad,
      this.limits.maxFovRad
    );
    this.lastInteractionTs = performance.now();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  private handleContextRestored = () => {
    this.contextRestoredListeners.forEach((cb) => cb());
    if (!this.disposed && this.rafId === null) {
      this.startLoop();
    }
  };

  private startLoop() {
    const tick = (now: number) => {
      if (this.disposed) return;
      const dt = Math.min((now - this.lastFrameTs) / 1000, 0.1);
      this.lastFrameTs = now;

      if (
        this.autorotateEnabled &&
        !this.isDragging &&
        now - this.lastInteractionTs > 3000
      ) {
        this.targetYaw += this.autorotateSpeedRad * dt;
      }

      const prevYaw = this.yaw;
      const prevPitch = this.pitch;
      const prevFov = this.fov;

      const damp = 1 - Math.exp(-14 * dt);
      this.yaw += (this.targetYaw - this.yaw) * damp;
      this.pitch += (this.targetPitch - this.pitch) * damp;
      this.fov += (this.targetFov - this.fov) * damp;

      const changed =
        Math.abs(this.yaw - prevYaw) > 1e-5 ||
        Math.abs(this.pitch - prevPitch) > 1e-5 ||
        Math.abs(this.fov - prevFov) > 1e-5;

      this.applyCameraOrientation();
      this.updateRingsAnimation(now);
      this.renderer.render(this.scene, this.camera);
      this.updateHotspotPositions();

      if (changed) {
        this.notifyViewListeners();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private applyCameraOrientation() {
    const degFov = THREE.MathUtils.radToDeg(this.fov);
    if (Math.abs(this.camera.fov - degFov) > 0.001) {
      this.camera.fov = degFov;
      this.camera.updateProjectionMatrix();
    }
    yawPitchToVector(this.yaw, this.pitch, this.tmpDir);
    this.camera.lookAt(this.tmpDir);
    this.camera.updateMatrixWorld();
  }

  private notifyViewListeners() {
    const snapshot = this.getView();
    this.viewListeners.forEach((cb) => cb(snapshot));
  }

  private createProceduralGridTexture(label?: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(99, 215, 232, 0.25)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= canvas.width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y <= canvas.height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(99, 215, 232, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      if (label) {
        ctx.fillStyle = '#63D7E8';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, canvas.width / 2, canvas.height / 2 - 18);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  public loadImage(url: string, label?: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.disposed) {
        resolve();
        return;
      }

      let settled = false;
      const applyFallbackGrid = (reason?: string) => {
        if (settled || this.disposed) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (reason) console.warn(`[TourEngine] ${reason}`);
        const gridTex = this.createProceduralGridTexture(label || url);
        const prev = this.currentTexture;
        this.currentTexture = gridTex;
        this.sphereMat.map = gridTex;
        this.sphereMat.needsUpdate = true;
        if (prev) prev.dispose();
        this.renderer.render(this.scene, this.camera);
        resolve();
      };

      if (!url || url.trim() === '') {
        applyFallbackGrid();
        return;
      }

      const timer = setTimeout(() => {
        applyFallbackGrid(`Texture load timed out (4s) for ${url}. Falling back to procedural grid.`);
      }, 4000);

      const loadWithFallback = (targetUrl: string, allowSupabaseRetry: boolean) => {
        this.textureLoader.load(
          targetUrl,
          (tex) => {
            if (settled) {
              tex.dispose();
              return;
            }
            settled = true;
            clearTimeout(timer);
            if (this.disposed) {
              tex.dispose();
              resolve();
              return;
            }
            const safeTex = clampTextureToMaxGpuSize(tex, this.renderer);
            safeTex.colorSpace = THREE.SRGBColorSpace;
            safeTex.minFilter = THREE.LinearFilter;
            safeTex.magFilter = THREE.LinearFilter;
            safeTex.generateMipmaps = false;

            const prev = this.currentTexture;
            this.currentTexture = safeTex;
            this.sphereMat.map = safeTex;
            this.sphereMat.needsUpdate = true;
            if (prev) prev.dispose();
            this.renderer.render(this.scene, this.camera);
            resolve();
          },
          undefined,
          () => {
            if (allowSupabaseRetry && targetUrl.startsWith('/uploads/')) {
              const filename = targetUrl.replace(/^\/uploads\//, '');
              const supabaseUrl = `https://naludjmicbqcagrlsrba.supabase.co/storage/v1/object/public/viztr-assets/${filename}`;
              loadWithFallback(supabaseUrl, false);
              return;
            }
            applyFallbackGrid(`Texture load failed for ${targetUrl}. Falling back to procedural grid.`);
          }
        );
      };

      loadWithFallback(url, true);
    });
  }

  private measurementLine: THREE.Line | null = null;
  private floorRingClickListeners = new Set<(targetRoomId: string) => void>();

  public onFloorRingClick(listener: (targetRoomId: string) => void): () => void {
    this.floorRingClickListeners.add(listener);
    return () => {
      this.floorRingClickListeners.delete(listener);
    };
  }

  public raycastFloorRing(clientX: number, clientY: number) {
    if (this.disposed || this.floorRingVisuals.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const v of this.floorRingVisuals) {
      targets.push(v.coreMesh, v.borderMesh);
    }
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    return (
      this.floorRingVisuals.find(
        (v) => v.coreMesh === hits[0].object || v.borderMesh === hits[0].object
      ) ?? null
    );
  }

  private floorRingVisuals: Array<{
    id: string;
    group: THREE.Group;
    coreMesh: THREE.Mesh;
    borderMesh: THREE.Mesh;
    rippleMesh: THREE.Mesh;
    selectionOutlineMesh: THREE.Mesh;
    targetRoomId: string;
    targetYaw: number;
    targetPitch: number;
  }> = [];

  public createFloorRing(
    position: THREE.Vector3,
    targetRoomId: string,
    targetYaw = 0,
    targetPitch = 0,
    id = `ring-${Date.now()}`
  ): THREE.Group {
    const ringGroup = new THREE.Group();
    ringGroup.position.copy(position);
    ringGroup.position.y = -1.6;

    const coreGeo = new THREE.CircleGeometry(0.36, 48);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.rotation.x = -Math.PI / 2;

    const borderGeo = new THREE.RingGeometry(0.34, 0.38, 48);
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    borderMesh.rotation.x = -Math.PI / 2;

    const rippleGeo = new THREE.RingGeometry(0.38, 0.42, 48);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
    rippleMesh.rotation.x = -Math.PI / 2;
    rippleMesh.visible = false;

    const outlineGeo = new THREE.RingGeometry(0.42, 0.48, 48);
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const selectionOutlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
    selectionOutlineMesh.rotation.x = -Math.PI / 2;
    selectionOutlineMesh.visible = false;

    ringGroup.add(coreMesh, borderMesh, rippleMesh, selectionOutlineMesh);
    this.scene.add(ringGroup);

    this.floorRingVisuals.push({
      id,
      group: ringGroup,
      coreMesh,
      borderMesh,
      rippleMesh,
      selectionOutlineMesh,
      targetRoomId,
      targetYaw,
      targetPitch,
    });

    return ringGroup;
  }

  public setHoveredFloorRing(ringId: string | null): void {
    for (const r of this.floorRingVisuals) {
      const isHov = ringId !== null && r.id === ringId;
      r.group.scale.set(isHov ? 1.08 : 1, 1, isHov ? 1.08 : 1);
      (r.coreMesh.material as THREE.MeshBasicMaterial).opacity = isHov ? 0.6 : 0.3;
    }
    if (!this.disposed) {
      this.renderer.domElement.style.cursor = ringId ? 'pointer' : '';
    }
  }

  public dollyToDisc(
    disc: { group: THREE.Group; targetRoomId: string },
    onSceneSwitch: (targetRoomId: string) => void
  ): void {
    if (this.disposed) return;
    const startPos = this.camera.position.clone();
    const targetPos = new THREE.Vector3(
      disc.group.position.x * 0.75,
      startPos.y,
      disc.group.position.z * 0.75
    );
    const duration = 650;
    const startTime = performance.now();
    let crossfaded = false;

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const animateDolly = (now: number) => {
      if (this.disposed) return;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeInOutCubic(progress);

      this.camera.position.lerpVectors(startPos, targetPos, eased);

      if (progress >= 0.6 && !crossfaded) {
        crossfaded = true;
        onSceneSwitch(disc.targetRoomId);
      }

      if (progress < 1) {
        requestAnimationFrame(animateDolly);
      } else {
        this.camera.position.set(0, 0, 0);
      }
    };

    requestAnimationFrame(animateDolly);
  }

  public setSelectedFloorRing(ringId: string | null): void {
    for (const r of this.floorRingVisuals) {
      const isSel = ringId !== null && r.id === ringId;
      r.selectionOutlineMesh.visible = isSel;
      r.group.scale.set(isSel ? 1.2 : 1, 1, isSel ? 1.2 : 1);
      (r.borderMesh.material as THREE.MeshBasicMaterial).color.setHex(
        isSel ? 0xf59e0b : 0xffffff
      );
    }
  }

  public clearFloorRings(): void {
    for (const item of this.floorRingVisuals) {
      this.scene.remove(item.group);
      item.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    }
    this.floorRingVisuals = [];
  }

  public syncSceneFloorRings(
    hotspots: Array<{ id?: string; targetSceneId?: string; yaw: number; pitch: number }>
  ): void {
    this.clearFloorRings();
    for (const h of hotspots) {
      if (!h.targetSceneId) continue;
      const radius = 2.5;
      const x = Math.sin(h.yaw) * radius;
      const z = -Math.cos(h.yaw) * radius;
      this.createFloorRing(
        new THREE.Vector3(x, -1.6, z),
        h.targetSceneId,
        h.yaw,
        h.pitch,
        h.id
      );
    }
  }

  private updateRingsAnimation(nowMs: number): void {
    if (this.floorRingVisuals.length === 0) return;
    const wave = (nowMs * 0.0012) % 1;
    const scale = 1 + wave * 0.6;
    const opacity = 0.55 * (1 - wave);
    for (const item of this.floorRingVisuals) {
      item.rippleMesh.scale.set(scale, scale, 1);
      (item.rippleMesh.material as THREE.MeshBasicMaterial).opacity = opacity;
    }
  }

  public setCameraMode(mode: 'walkthrough' | 'dollhouse' | 'floorplan') {
    if (this.disposed) return;
    if (mode === 'walkthrough') {
      this.camera.position.set(0, 0, 0);
      this.setView({ fov: (75 * Math.PI) / 180 }, true);
    } else if (mode === 'dollhouse') {
      this.camera.position.set(0, 16, 24);
      this.camera.lookAt(0, 0, 0);
      this.setView({ fov: (35 * Math.PI) / 180 }, true);
    } else if (mode === 'floorplan') {
      this.camera.position.set(0, 30, 0);
      this.targetPitch = -Math.PI / 2;
      this.pitch = -Math.PI / 2;
      this.camera.lookAt(0, 0, 0);
    }
    this.renderer.render(this.scene, this.camera);
  }

  public raycastFloor(clientX: number, clientY: number): THREE.Vector3 | null {
    if (this.disposed) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.6);
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(floorPlane, target);
  }

  public raycastSphere(clientX: number, clientY: number): [number, number, number] | null {
    if (this.disposed) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const hits = raycaster.intersectObjects(this.scene.children, false);
    if (hits.length > 0) {
      const p = hits[0].point;
      return [p.x, p.y, p.z];
    }
    return null;
  }

  public setMeasurementLine(
    p1: [number, number, number] | null,
    p2: [number, number, number] | null
  ) {
    if (this.measurementLine) {
      this.scene.remove(this.measurementLine);
      this.measurementLine.geometry.dispose();
      (this.measurementLine.material as THREE.Material).dispose();
      this.measurementLine = null;
    }
    if (p1 && p2) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(p1[0], p1[1], p1[2]),
        new THREE.Vector3(p2[0], p2[1], p2[2]),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0x63d7e8 });
      this.measurementLine = new THREE.Line(geo, mat);
      this.scene.add(this.measurementLine);
    }
    if (!this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public getView(): PanoramaViewParams {
    return { yaw: this.yaw, pitch: this.pitch, fov: this.fov };
  }

  public glideTo(targetYaw: number, targetPitch = 0): Promise<void> {
    return new Promise((resolve) => {
      this.targetYaw = targetYaw;
      this.targetPitch = targetPitch;
      this.targetFov = Math.max(this.limits.minFovRad, this.fov * 0.82);
      setTimeout(() => {
        this.targetFov = this.fov;
        resolve();
      }, 280);
    });
  }

  public setView(params: Partial<PanoramaViewParams>, immediate = true) {
    if (params.yaw !== undefined && Number.isFinite(params.yaw)) {
      this.targetYaw = params.yaw;
      if (immediate) this.yaw = params.yaw;
    }
    if (params.pitch !== undefined && Number.isFinite(params.pitch)) {
      const clamped = THREE.MathUtils.clamp(
        params.pitch,
        this.limits.minPitchRad,
        this.limits.maxPitchRad
      );
      this.targetPitch = clamped;
      if (immediate) this.pitch = clamped;
    }
    if (params.fov !== undefined && Number.isFinite(params.fov)) {
      const clampedFov = THREE.MathUtils.clamp(
        params.fov,
        this.limits.minFovRad,
        this.limits.maxFovRad
      );
      this.targetFov = clampedFov;
      if (immediate) this.fov = clampedFov;
    }
    this.applyCameraOrientation();
    this.updateHotspotPositions();
    this.notifyViewListeners();
  }

  public lookTo(params: Partial<PanoramaViewParams>) {
    this.setView(params, false);
  }

  public zoomBy(factor: number) {
    this.targetFov = THREE.MathUtils.clamp(
      this.targetFov * factor,
      this.limits.minFovRad,
      this.limits.maxFovRad
    );
    this.lastInteractionTs = performance.now();
  }

  public setLimits(limits: PanoramaEngineLimits) {
    this.limits = {
      minFovRad: limits.minFovRad ?? this.limits.minFovRad,
      maxFovRad: limits.maxFovRad ?? this.limits.maxFovRad,
      minPitchRad: limits.minPitchRad ?? this.limits.minPitchRad,
      maxPitchRad: limits.maxPitchRad ?? this.limits.maxPitchRad,
    };
    this.targetFov = THREE.MathUtils.clamp(
      this.targetFov,
      this.limits.minFovRad,
      this.limits.maxFovRad
    );
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch,
      this.limits.minPitchRad,
      this.limits.maxPitchRad
    );
  }

  public setAutorotate(enabled: boolean, speedRadPerSec = THREE.MathUtils.degToRad(3)) {
    this.autorotateEnabled = enabled;
    this.autorotateSpeedRad = speedRadPerSec;
    if (enabled) {
      this.lastInteractionTs = 0;
    }
  }

  public coordinatesToScreen(yaw: number, pitch: number): { x: number; y: number } | null {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return null;

    yawPitchToVector(yaw, pitch, this.tmpDir);
    this.camera.getWorldDirection(this.tmpForward);
    if (this.tmpDir.dot(this.tmpForward) <= 0.02) {
      return null;
    }

    this.tmpProj.copy(this.tmpDir).multiplyScalar(100).project(this.camera);
    if (this.tmpProj.z > 1) return null;

    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * width,
      y: (-this.tmpProj.y * 0.5 + 0.5) * height,
    };
  }

  public screenToCoordinates(x: number, y: number): PanoramaCoords | null {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return null;

    const ndcX = (x / width) * 2 - 1;
    const ndcY = -(y / height) * 2 + 1;
    this.tmpProj.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return vectorToYawPitch(this.tmpProj);
  }

  public createHotspot(el: HTMLElement, coords: PanoramaCoords): ThreePanoramaHotspotHandle {
    const id = `pano-hs-${++this.hotspotSeq}`;
    el.style.position = 'absolute';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.pointerEvents = 'auto';
    el.style.willChange = 'transform';
    this.hotspotOverlay.appendChild(el);
    const handle: ThreePanoramaHotspotHandle = { id, el, yaw: coords.yaw, pitch: coords.pitch };
    this.hotspots.set(id, handle);
    this.updateHotspotPositions();
    return handle;
  }

  public destroyHotspot(handle: ThreePanoramaHotspotHandle | HTMLElement) {
    if (handle instanceof HTMLElement) {
      for (const [id, entry] of this.hotspots.entries()) {
        if (entry.el === handle) {
          entry.el.remove();
          this.hotspots.delete(id);
          return;
        }
      }
      handle.remove();
      return;
    }
    const existing = this.hotspots.get(handle.id);
    if (existing) {
      existing.el.remove();
      this.hotspots.delete(handle.id);
    }
  }

  public getHotspots(): ThreePanoramaHotspotHandle[] {
    return Array.from(this.hotspots.values());
  }

  public clearHotspots() {
    this.hotspots.forEach((h) => h.el.remove());
    this.hotspots.clear();
  }

  private updateHotspotPositions() {
    if (this.hotspots.size === 0) return;
    for (const h of this.hotspots.values()) {
      const pos = this.coordinatesToScreen(h.yaw, h.pitch);
      if (!pos) {
        h.el.style.display = 'none';
      } else {
        h.el.style.display = '';
        h.el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    }
  }

  public onViewChange(listener: (view: PanoramaViewParams) => void): () => void {
    this.viewListeners.add(listener);
    return () => {
      this.viewListeners.delete(listener);
    };
  }

  public onContextRestored(listener: () => void): () => void {
    this.contextRestoredListeners.add(listener);
    return () => {
      this.contextRestoredListeners.delete(listener);
    };
  }

  public resize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth || 1, 1);
    const height = Math.max(this.container.clientHeight || 1, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.updateHotspotPositions();
  }

  public destroy() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearHotspots();
    this.clearFloorRings();
    this.hotspotOverlay.remove();
    this.viewListeners.clear();
    this.contextRestoredListeners.clear();

    this.currentTexture?.dispose();
    this.currentTexture = null;
    this.sphereGeo.dispose();
    this.sphereMat.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
