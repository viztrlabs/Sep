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

export interface SpatialNavigationConfig {
  reticleColor: string;
  reticleOuterRadius: number;
  reticleOpacity: number;
  showChevron: boolean;
  snapRadiusMeters: number;
  snapScaleMultiplier: number;
  dollyDurationMs: number;
  clickAnywhereWalk: boolean;
}

export const DEFAULT_SPATIAL_NAVIGATION_CONFIG: SpatialNavigationConfig = {
  reticleColor: '#38bdf8',
  reticleOuterRadius: 0.28,
  reticleOpacity: 0.85,
  showChevron: true,
  snapRadiusMeters: 1.4,
  snapScaleMultiplier: 1.28,
  dollyDurationMs: 650,
  clickAnywhereWalk: true,
};

export type SpatialNavigationPresetKey = 'matterport' | 'snappy' | 'cinematic';

export const SPATIAL_NAVIGATION_PRESETS: Record<
  SpatialNavigationPresetKey,
  { label: string; config: SpatialNavigationConfig }
> = {
  matterport: {
    label: 'Matterport',
    config: { ...DEFAULT_SPATIAL_NAVIGATION_CONFIG },
  },
  snappy: {
    label: 'Snappy',
    config: {
      reticleColor: '#38bdf8',
      reticleOuterRadius: 0.24,
      reticleOpacity: 0.9,
      showChevron: true,
      snapRadiusMeters: 1.8,
      snapScaleMultiplier: 1.35,
      dollyDurationMs: 320,
      clickAnywhereWalk: true,
    },
  },
  cinematic: {
    label: 'Cinematic',
    config: {
      reticleColor: '#ffffff',
      reticleOuterRadius: 0.32,
      reticleOpacity: 0.72,
      showChevron: false,
      snapRadiusMeters: 1.1,
      snapScaleMultiplier: 1.2,
      dollyDurationMs: 1100,
      clickAnywhereWalk: true,
    },
  },
};

export function matchSpatialNavigationPreset(
  cfg: SpatialNavigationConfig
): SpatialNavigationPresetKey | 'custom' {
  for (const key of ['matterport', 'snappy', 'cinematic'] as const) {
    const p = SPATIAL_NAVIGATION_PRESETS[key].config;
    if (
      cfg.reticleColor.toLowerCase() === p.reticleColor.toLowerCase() &&
      Math.abs(cfg.reticleOuterRadius - p.reticleOuterRadius) < 0.005 &&
      Math.abs(cfg.reticleOpacity - p.reticleOpacity) < 0.01 &&
      cfg.showChevron === p.showChevron &&
      Math.abs(cfg.snapRadiusMeters - p.snapRadiusMeters) < 0.05 &&
      Math.abs(cfg.snapScaleMultiplier - p.snapScaleMultiplier) < 0.01 &&
      cfg.dollyDurationMs === p.dollyDurationMs &&
      cfg.clickAnywhereWalk === p.clickAnywhereWalk
    ) {
      return key;
    }
  }
  return 'custom';
}

export interface TileSourceDescriptor {
  mode: 'cube_tiles' | 'equirectangular';
  baseUrl?: string;
  tileUrlTemplate?: string;
  previewUrl?: string;
  equirectangularUrl?: string;
  levelSize?: number;
  tileSize?: number;
  maxLevel?: number;
  resolveTileUrl?: (relativePath: string) => Promise<string> | string;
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
  private cubeGroup: THREE.Group | null = null;
  private cubeMats: THREE.MeshBasicMaterial[] = [];
  private tileLoadToken = 0;
  private dollhouseGroup: THREE.Group | null = null;
  private clippingPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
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
  private floorRings = new Map<
    string,
    { mesh: THREE.Mesh; targetRoomId: string; label?: string; worldPos: THREE.Vector3; yaw: number }
  >();
  private measurementLine: THREE.Line | null = null;
  private cameraMode: 'walkthrough' | 'dollhouse' | 'floorplan' = 'walkthrough';

  // Analytical room envelope & magnetic 3D reticle
  private roomHalfW = 5.0;
  private roomHalfD = 5.0;
  private readonly roomHeight = 3.0;
  private readonly eyeHeight = 1.6;
  private reticleGroup: THREE.Group;
  private reticleVisualRoot: THREE.Group;
  private reticleInnerMat: THREE.MeshBasicMaterial;
  private reticleHaloMat: THREE.MeshBasicMaterial;
  private reticleChevronMesh: THREE.Mesh;
  private navConfig: SpatialNavigationConfig = { ...DEFAULT_SPATIAL_NAVIGATION_CONFIG };
  private reticlePos = new THREE.Vector3(0, 0.015, -2.5);
  private reticleTargetPos = new THREE.Vector3(0, 0.015, -2.5);
  private reticleTargetQuat = new THREE.Quaternion();
  private reticleScale = 1.0;
  private reticleTargetScale = 1.0;
  private reticleVisible = false;
  private snappedNode: {
    id: string;
    targetRoomId: string;
    label?: string;
    worldPos: THREE.Vector3;
    yaw: number;
  } | null = null;
  private lastFloorHitPos: THREE.Vector3 | null = null;
  private reticleHoverListeners = new Set<
    (
      info: {
        targetRoomId: string;
        label?: string;
        screenX: number;
        screenY: number;
      } | null
    ) => void
  >();

  // Zero-GLB dual-panorama parallax walk state
  private parallaxMesh: THREE.Mesh | null = null;
  private parallaxMat: THREE.ShaderMaterial | null = null;
  private parallaxActive = false;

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
    this.camera.position.set(0, this.eyeHeight, 0);

    const geom = new THREE.SphereGeometry(500, 60, 40);
    geom.scale(-1, 1, 1);
    this.sphereMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    this.sphere = new THREE.Mesh(geom, this.sphereMat);
    this.sphere.position.set(0, this.eyeHeight, 0);
    this.scene.add(this.sphere);

    this.floorRingGroup = new THREE.Group();
    this.scene.add(this.floorRingGroup);

    // Build SpatialCursorReticle (inner puck + outer ring + directional chevron)
    this.reticleGroup = new THREE.Group();
    this.reticleVisualRoot = new THREE.Group();
    const innerGeo = new THREE.CircleGeometry(0.11, 32);
    innerGeo.rotateX(-Math.PI / 2);
    this.reticleInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: this.navConfig.reticleOpacity * 0.52,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    const innerMesh = new THREE.Mesh(innerGeo, this.reticleInnerMat);
    innerMesh.renderOrder = 20;

    const outerGeo = new THREE.RingGeometry(0.18, 0.24, 32);
    outerGeo.rotateX(-Math.PI / 2);
    this.reticleHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.navConfig.reticleColor),
      transparent: true,
      opacity: this.navConfig.reticleOpacity,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, this.reticleHaloMat);
    outerMesh.renderOrder = 20;

    const chevronGeo = new THREE.RingGeometry(0.28, 0.34, 32, 1, -Math.PI / 2 - 0.45, 0.9);
    chevronGeo.rotateX(-Math.PI / 2);
    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: this.navConfig.reticleOpacity * 0.82,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    this.reticleChevronMesh = new THREE.Mesh(chevronGeo, chevronMat);
    this.reticleChevronMesh.renderOrder = 20;
    this.reticleChevronMesh.visible = this.navConfig.showChevron;

    this.reticleVisualRoot.add(innerMesh, outerMesh, this.reticleChevronMesh);
    this.reticleVisualRoot.scale.setScalar(this.navConfig.reticleOuterRadius / 0.28);
    this.reticleGroup.add(this.reticleVisualRoot);
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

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
        this.renderer.localClippingEnabled = true;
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

  private raycastAnalyticalEnvelope(
    clientX: number,
    clientY: number
  ): { point: THREE.Vector3; normal: THREE.Vector3 } | null {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const { origin, direction } = raycaster.ray;

    const hw = this.roomHalfW;
    const hd = this.roomHalfD;
    const h = this.roomHeight;

    const planes: Array<{ normal: THREE.Vector3; constant: number }> = [
      { normal: new THREE.Vector3(0, 1, 0), constant: 0 },       // floor y = 0
      { normal: new THREE.Vector3(0, -1, 0), constant: h },      // ceiling y = 3.0
      { normal: new THREE.Vector3(-1, 0, 0), constant: hw },     // right wall x = +hw
      { normal: new THREE.Vector3(1, 0, 0), constant: hw },      // left wall x = -hw
      { normal: new THREE.Vector3(0, 0, -1), constant: hd },     // back wall z = +hd
      { normal: new THREE.Vector3(0, 0, 1), constant: hd },      // front wall z = -hd
    ];

    let bestT = Infinity;
    let bestHit: { point: THREE.Vector3; normal: THREE.Vector3 } | null = null;

    for (const p of planes) {
      const denom = direction.dot(p.normal);
      if (denom >= -1e-4) continue;
      const t = -(origin.dot(p.normal) + p.constant) / denom;
      if (t <= 0.1 || t >= bestT) continue;
      const pt = origin.clone().addScaledVector(direction, t);
      if (
        pt.x >= -hw - 0.05 &&
        pt.x <= hw + 0.05 &&
        pt.y >= -0.05 &&
        pt.y <= h + 0.05 &&
        pt.z >= -hd - 0.05 &&
        pt.z <= hd + 0.05
      ) {
        bestT = t;
        bestHit = { point: pt, normal: p.normal };
      }
    }

    return bestHit;
  }

  private emitReticleHover(clientX: number, clientY: number): void {
    if (!this.snappedNode) {
      this.reticleHoverListeners.forEach((cb) => cb(null));
      return;
    }
    const rect = this.container.getBoundingClientRect();
    this.reticleHoverListeners.forEach((cb) =>
      cb({
        targetRoomId: this.snappedNode!.targetRoomId,
        label: this.snappedNode!.label,
        screenX: clientX - rect.left,
        screenY: clientY - rect.top,
      })
    );
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) {
      if (this.cameraMode !== 'walkthrough' || this.parallaxActive) {
        this.reticleVisible = false;
        this.reticleGroup.visible = false;
        return;
      }
      const hit = this.raycastAnalyticalEnvelope(e.clientX, e.clientY);
      if (!hit) {
        this.reticleVisible = false;
        this.reticleGroup.visible = false;
        this.snappedNode = null;
        this.lastFloorHitPos = null;
        this.emitReticleHover(e.clientX, e.clientY);
        return;
      }

      this.reticleVisible = true;
      this.reticleGroup.visible = true;
      this.reticleTargetQuat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hit.normal);

      const isFloor = hit.normal.y > 0.9;
      this.lastFloorHitPos = isFloor ? hit.point.clone() : null;

      let closestNode: {
        id: string;
        targetRoomId: string;
        label?: string;
        worldPos: THREE.Vector3;
        yaw: number;
      } | null = null;
      let minDist = this.navConfig.snapRadiusMeters;

      if (isFloor) {
        for (const [id, entry] of this.floorRings.entries()) {
          const d = Math.hypot(hit.point.x - entry.worldPos.x, hit.point.z - entry.worldPos.z);
          if (d < minDist) {
            minDist = d;
            closestNode = { id, ...entry };
          }
        }
      }

      if (closestNode) {
        this.snappedNode = closestNode;
        this.reticleTargetPos.set(closestNode.worldPos.x, 0.02, closestNode.worldPos.z);
        this.reticleTargetScale = this.navConfig.snapScaleMultiplier;
        this.reticleHaloMat.color.set(this.navConfig.reticleColor);
      } else {
        this.snappedNode = null;
        this.reticleTargetPos.copy(hit.point).addScaledVector(hit.normal, 0.015);
        this.reticleTargetScale = 1.0;
        this.reticleHaloMat.color.set(this.navConfig.reticleColor);
      }
      this.emitReticleHover(e.clientX, e.clientY);
      return;
    }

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
    if (moved <= 4 && this.renderer && e.target === this.renderer.domElement && !this.parallaxActive) {
      if (this.snappedNode) {
        this.floorRingClickListeners.forEach((cb) => cb(this.snappedNode!.targetRoomId));
        return;
      }
      const hit = this.raycastFloorRing(e.clientX, e.clientY);
      if (hit) {
        this.floorRingClickListeners.forEach((cb) => cb(hit.targetRoomId));
        return;
      }
      // Click-anywhere-to-walk on floor within ±35° of a reachable node
      if (!this.navConfig.clickAnywhereWalk) return;
      const envHit = this.raycastAnalyticalEnvelope(e.clientX, e.clientY);
      if (envHit && envHit.normal.y > 0.9 && this.floorRings.size > 0) {
        const clickYaw = Math.atan2(envHit.point.x, -envHit.point.z);
        const maxAngle = (35 * Math.PI) / 180;
        let bestTarget: string | null = null;
        let bestDiff = maxAngle;
        for (const entry of this.floorRings.values()) {
          let diff = Math.abs(clickYaw - entry.yaw) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < bestDiff) {
            bestDiff = diff;
            bestTarget = entry.targetRoomId;
          }
        }
        if (bestTarget) {
          this.floorRingClickListeners.forEach((cb) => cb(bestTarget!));
        }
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
      this.camera.lookAt(
        this.camera.position.x + lookX,
        this.camera.position.y + lookY,
        this.camera.position.z + lookZ
      );

      // Smoothly damp 3D SpatialCursorReticle position, normal orientation & magnetic scale
      if (this.reticleVisible) {
        this.reticlePos.x = THREE.MathUtils.damp(this.reticlePos.x, this.reticleTargetPos.x, 16, dt);
        this.reticlePos.y = THREE.MathUtils.damp(this.reticlePos.y, this.reticleTargetPos.y, 16, dt);
        this.reticlePos.z = THREE.MathUtils.damp(this.reticlePos.z, this.reticleTargetPos.z, 16, dt);
        this.reticleScale = THREE.MathUtils.damp(this.reticleScale, this.reticleTargetScale, 14, dt);
        this.reticleGroup.position.copy(this.reticlePos);
        this.reticleGroup.quaternion.slerp(this.reticleTargetQuat, Math.min(1, dt * 18));
        const pulse = this.snappedNode ? 1 + Math.sin(now * 0.008) * 0.06 : 1;
        this.reticleGroup.scale.setScalar(this.reticleScale * pulse);
      }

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
    if (this.disposed) return;
    const targetUrl = url?.trim() || '/images/viztr/hero-pavilion.jpg';
    this.tileLoadToken += 1;
    if (this.cubeGroup) this.cubeGroup.visible = false;
    this.sphere.visible = true;
    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      const applyTex = (tex: THREE.Texture) => {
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
      };
      loader.load(
        targetUrl,
        applyTex,
        undefined,
        (err) => {
          console.warn(`[ThreePanoramaEngine] Failed to load panorama texture "${targetUrl}":`, err);
          if (targetUrl !== '/images/viztr/hero-pavilion.jpg') {
            loader.load('/images/viztr/hero-pavilion.jpg', applyTex, undefined, () => resolve());
          } else {
            resolve();
          }
        }
      );
    });
  }

  private ensureCubeBox(): void {
    if (this.cubeGroup) return;
    // Build 6 explicit inward-facing planes matching Pano2VR cf_0..cf_5:
    // 0: Front (-Z), 1: Right (+X), 2: Back (+Z), 3: Left (-X), 4: Top (+Y), 5: Bottom (-Y)
    const size = 100;
    const half = size / 2;
    const faceConfigs: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
      { pos: [0, 0, -half], rot: [0, 0, 0] },                // cf_0: Front (-Z)
      { pos: [half, 0, 0], rot: [0, -Math.PI / 2, 0] },     // cf_1: Right (+X)
      { pos: [0, 0, half], rot: [0, Math.PI, 0] },          // cf_2: Back (+Z)
      { pos: [-half, 0, 0], rot: [0, Math.PI / 2, 0] },     // cf_3: Left (-X)
      { pos: [0, half, 0], rot: [Math.PI / 2, 0, 0] },      // cf_4: Top (+Y)
      { pos: [0, -half, 0], rot: [-Math.PI / 2, 0, 0] },    // cf_5: Bottom (-Y)
    ];

    const group = new THREE.Group();
    this.cubeMats = faceConfigs.map((cfg) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.FrontSide,
        depthWrite: false,
      });
      const geo = new THREE.PlaneGeometry(size, size);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...cfg.pos);
      mesh.rotation.set(...cfg.rot);
      group.add(mesh);
      return mat;
    });

    group.visible = false;
    group.position.set(0, this.eyeHeight, 0);
    this.cubeGroup = group;
    this.scene.add(group);
  }

  private async resolveDescriptorUrl(
    tileSource: TileSourceDescriptor,
    relPath: string
  ): Promise<string> {
    const clean = relPath.replace(/^\/+/, '');
    if (tileSource.resolveTileUrl) {
      return await tileSource.resolveTileUrl(clean);
    }
    const base = (tileSource.baseUrl || '').replace(/\/+$/, '');
    return base ? `${base}/${clean}` : `/${clean}`;
  }

  private loadHtmlImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  /**
   * Two-stage Pano2VR cube-face tile pyramid loader:
   * Stage 1 renders low-res l_0 / preview immediately;
   * Stage 2 prioritizes frustum-visible cube faces (cf_0..cf_5) at high-res.
   */
  public async loadCubeTilePyramid(tileSource: TileSourceDescriptor): Promise<boolean> {
    if (this.disposed) return false;

    if (tileSource.mode === 'equirectangular') {
      if (tileSource.equirectangularUrl) {
        const resolved = await this.resolveDescriptorUrl(tileSource, tileSource.equirectangularUrl);
        await this.loadImage(resolved);
        return true;
      }
      return false;
    }

    const token = ++this.tileLoadToken;
    this.ensureCubeBox();
    this.sphere.visible = false;
    if (this.cubeGroup) this.cubeGroup.visible = true;

    const template = tileSource.tileUrlTemplate || 'tiles/node1/cf_%c/l_%l/c_%x/tile_%y.jpg';
    const maxLevel = Math.max(0, tileSource.maxLevel ?? 1);
    const tileSize = tileSource.tileSize ?? 512;
    const gridCount = Math.max(1, Math.min(4, Math.round((tileSource.levelSize ?? 1024) / tileSize)));

    // Direct 1:1 mapping into cubeMats[0..5] built in Pano2VR order:
    // 0: Front (-Z), 1: Right (+X), 2: Back (+Z), 3: Left (-X), 4: Top (+Y), 5: Bottom (-Y)
    const faceNormals = [
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, -1, 0),
    ];

    const configureCubeTexture = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
    };

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    let loadedTiles = 0;

    // Stage 1: Load l_0 (or l_1 fallback) single-tile-per-face preview immediately
    await Promise.all(
      [0, 1, 2, 3, 4, 5].map(async (cf) => {
        for (const lvl of ['0', '1']) {
          const rel = template
            .replace(/%c/g, String(cf))
            .replace(/%l/g, lvl)
            .replace(/%x/g, '0')
            .replace(/%y/g, '0');
          const url = await this.resolveDescriptorUrl(tileSource, rel);
          if (!url || token !== this.tileLoadToken || this.disposed) continue;
          const ok = await new Promise<boolean>((res) => {
            loader.load(
              url,
              (tex) => {
                if (token !== this.tileLoadToken || this.disposed) {
                  tex.dispose();
                  res(false);
                  return;
                }
                configureCubeTexture(tex);
                const mat = this.cubeMats[cf];
                if (mat) {
                  const prev = mat.map;
                  mat.map = tex;
                  mat.needsUpdate = true;
                  prev?.dispose();
                }
                loadedTiles += 1;
                res(true);
              },
              undefined,
              () => res(false)
            );
          });
          if (ok) break;
        }
      })
    );

    if (token !== this.tileLoadToken || this.disposed) return loadedTiles > 0;

    if (maxLevel > 0) {
      // Stage 2: Frustum-prioritized high-res cube-face composition
      this.camera.updateMatrixWorld();
      const frustum = new THREE.Frustum();
      const projScreenMatrix = new THREE.Matrix4().multiplyMatrices(
        this.camera.projectionMatrix,
        this.camera.matrixWorldInverse
      );
      frustum.setFromProjectionMatrix(projScreenMatrix);

      const orderedFaces = [0, 1, 2, 3, 4, 5].sort((a, b) => {
        const aVis = frustum.containsPoint(faceNormals[a].clone().multiplyScalar(10)) ? 0 : 1;
        const bVis = frustum.containsPoint(faceNormals[b].clone().multiplyScalar(10)) ? 0 : 1;
        return aVis - bVis;
      });

      for (const cf of orderedFaces) {
        if (token !== this.tileLoadToken || this.disposed) return loadedTiles > 0;
        const canvas = document.createElement('canvas');
        canvas.width = tileSize * gridCount;
        canvas.height = tileSize * gridCount;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        let loadedAny = false;
        const jobs: Array<Promise<void>> = [];
        for (let gx = 0; gx < gridCount; gx++) {
          for (let gy = 0; gy < gridCount; gy++) {
            jobs.push(
              (async () => {
                const rel = template
                  .replace(/%c/g, String(cf))
                  .replace(/%l/g, String(maxLevel))
                  .replace(/%x/g, String(gx))
                  .replace(/%y/g, String(gy));
                const url = await this.resolveDescriptorUrl(tileSource, rel);
                if (!url || token !== this.tileLoadToken || this.disposed) return;
                const img = await this.loadHtmlImage(url);
                if (img && token === this.tileLoadToken && !this.disposed) {
                  ctx.drawImage(img, gx * tileSize, gy * tileSize, tileSize, tileSize);
                  loadedAny = true;
                  loadedTiles += 1;
                }
              })()
            );
          }
        }

        await Promise.all(jobs);
        if (!loadedAny || token !== this.tileLoadToken || this.disposed) continue;

        const tex = new THREE.CanvasTexture(canvas);
        configureCubeTexture(tex);
        tex.needsUpdate = true;

        const mat = this.cubeMats[cf];
        if (mat) {
          const prev = mat.map;
          mat.map = tex;
          mat.needsUpdate = true;
          prev?.dispose();
        }
      }
    }

    if (loadedTiles === 0) {
      console.info('[ThreePanoramaEngine] No cube tiles loaded; restoring equirectangular sphere.');
      if (this.cubeGroup) this.cubeGroup.visible = false;
      this.sphere.visible = true;
      if (tileSource.equirectangularUrl) {
        await this.loadImage(tileSource.equirectangularUrl);
      }
      return false;
    }

    return true;
  }

  /**
   * Background-warms low-res preview tiles for neighboring rooms.
   */
  public async prefetchNeighborTiles(tileSources: TileSourceDescriptor[]): Promise<void> {
    if (this.disposed) return;
    for (const src of tileSources.slice(0, 4)) {
      if (src.mode === 'cube_tiles') {
        const template = src.tileUrlTemplate || 'tiles/node1/cf_%c/l_%l/c_%x/tile_%y.jpg';
        const rel = template
          .replace(/%c/g, '0')
          .replace(/%l/g, '0')
          .replace(/%x/g, '0')
          .replace(/%y/g, '0');
        const url = await this.resolveDescriptorUrl(src, rel);
        if (url) void this.loadHtmlImage(url);
      } else if (src.equirectangularUrl) {
        const url = await this.resolveDescriptorUrl(src, src.equirectangularUrl);
        if (url) void this.loadHtmlImage(url);
      }
    }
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
    if (mode === 'walkthrough') {
      if (this.dollhouseGroup) this.dollhouseGroup.visible = false;
      this.sphere.visible = !(this.cubeGroup && this.cubeGroup.visible);
      if (this.cubeGroup) this.cubeGroup.visible = this.cubeMats.some((m) => Boolean(m.map));
      this.camera.position.set(0, this.eyeHeight, 0);
      this.setLimits({ minPitchRad: (-85 * Math.PI) / 180, maxPitchRad: (85 * Math.PI) / 180 });
      this.setView({ pitch: 0, fov: (75 * Math.PI) / 180 });
    } else if (mode === 'dollhouse') {
      if (this.dollhouseGroup) {
        this.dollhouseGroup.visible = true;
        this.sphere.visible = false;
        if (this.cubeGroup) this.cubeGroup.visible = false;
        this.camera.position.set(8, 8, 8);
      }
      this.setLimits({ minPitchRad: (-85 * Math.PI) / 180, maxPitchRad: (85 * Math.PI) / 180 });
      this.setView({ pitch: -0.65, fov: (65 * Math.PI) / 180 });
    } else {
      if (this.dollhouseGroup) {
        this.dollhouseGroup.visible = true;
        this.sphere.visible = false;
        if (this.cubeGroup) this.cubeGroup.visible = false;
        this.camera.position.set(0, 18, 0.01);
      }
      this.setLimits({ minPitchRad: (-89 * Math.PI) / 180, maxPitchRad: (89 * Math.PI) / 180 });
      this.setView({ pitch: -1.48, fov: (35 * Math.PI) / 180 });
    }
  }

  public async loadDollhouseMesh(glbUrl: string): Promise<boolean> {
    if (!glbUrl || this.disposed) return false;
    try {
      const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]);
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
      loader.setDRACOLoader(draco);

      const gltf = await loader.loadAsync(glbUrl);
      if (this.disposed) return false;

      if (this.dollhouseGroup) {
        this.scene.remove(this.dollhouseGroup);
      }
      this.dollhouseGroup = gltf.scene;
      this.dollhouseGroup.visible = this.cameraMode !== 'walkthrough';
      this.dollhouseGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            m.clippingPlanes = [this.clippingPlane];
          });
        }
      });
      this.scene.add(this.dollhouseGroup);
      draco.dispose();
      return true;
    } catch (err) {
      console.warn('[ThreePanoramaEngine] Failed to load dollhouse GLB:', err);
      return false;
    }
  }

  public setFloorClipHeight(yMeters: number): void {
    this.clippingPlane.constant = yMeters;
  }

  public raycastFloorOrDollhouse(clientX: number, clientY: number): [number, number, number] | null {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    if (this.dollhouseGroup && this.dollhouseGroup.visible) {
      const hits = raycaster.intersectObject(this.dollhouseGroup, true);
      if (hits.length > 0) {
        const p = hits[0].point;
        return [p.x, p.y, p.z];
      }
    }

    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.6);
    const out = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(floorPlane, out) && out.length() < 40) {
      return [out.x, out.y, out.z];
    }
    return this.raycastSphere(clientX, clientY);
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
    hotspots: Array<{ id?: string; targetSceneId?: string; yaw: number; pitch: number; label?: string }>
  ): void {
    this.clearFloorRings();
    let maxDist = 4.5;
    for (const h of hotspots) {
      if (!h.targetSceneId) continue;
      const ringGeo = new THREE.RingGeometry(0.16, 0.24, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      const absPitch = Math.max(0.18, Math.abs(h.pitch || -0.35));
      const dist = Math.max(1.8, Math.min(6.5, this.eyeHeight / Math.tan(absPitch)));
      if (dist > maxDist) maxDist = dist;

      const worldPos = new THREE.Vector3(
        Math.sin(h.yaw) * dist,
        0.02,
        -Math.cos(h.yaw) * dist
      );
      mesh.position.copy(worldPos);
      mesh.rotation.x = -Math.PI / 2;
      const id = h.id || `ring-${h.targetSceneId}`;
      this.floorRingGroup.add(mesh);
      this.floorRings.set(id, {
        mesh,
        targetRoomId: h.targetSceneId,
        label: h.label,
        worldPos,
        yaw: h.yaw,
      });
    }
    this.roomHalfW = Math.max(3.0, Math.min(7.5, maxDist + 1.2));
    this.roomHalfD = this.roomHalfW;
  }

  public onReticleHover(
    cb: (
      info: {
        targetRoomId: string;
        label?: string;
        screenX: number;
        screenY: number;
      } | null
    ) => void
  ): () => void {
    this.reticleHoverListeners.add(cb);
    return () => {
      this.reticleHoverListeners.delete(cb);
    };
  }

  /**
   * Zero-.glb dual-panorama parallax walk ("Waao" transition):
   * Captures current & target panoramas into GPU cube render targets, then blends
   * world-projected rays on an analytical room box while dollying the camera.
   */
  public async transitionToNode(
    offsetXZ: [number, number],
    loadNext: () => Promise<void>
  ): Promise<void> {
    if (this.disposed || !this.renderer || this.parallaxActive) {
      await loadNext();
      return;
    }

    this.parallaxActive = true;
    const rtFrom = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: false });
    let rtTo: THREE.WebGLCubeRenderTarget | null = null;
    let boxGeo: THREE.BoxGeometry | null = null;
    let shaderMat: THREE.ShaderMaterial | null = null;
    let boxMesh: THREE.Mesh | null = null;

    const prevReticle = this.reticleGroup.visible;
    const prevRings = this.floorRingGroup.visible;
    this.reticleGroup.visible = false;
    this.floorRingGroup.visible = false;

    try {
      const cubeCamFrom = new THREE.CubeCamera(0.1, 1000, rtFrom);
      cubeCamFrom.position.set(0, this.eyeHeight, 0);
      cubeCamFrom.update(this.renderer, this.scene);

      await loadNext();
      if (this.disposed || !this.renderer) {
        return;
      }

      rtTo = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: false });
      const cubeCamTo = new THREE.CubeCamera(0.1, 1000, rtTo);
      cubeCamTo.position.set(0, this.eyeHeight, 0);
      cubeCamTo.update(this.renderer, this.scene);

      const [dx, dz] = offsetXZ;
      const w = Math.max(this.roomHalfW * 2, Math.abs(dx) * 2 + 4);
      const d = Math.max(this.roomHalfD * 2, Math.abs(dz) * 2 + 4);

      boxGeo = new THREE.BoxGeometry(w, this.roomHeight, d);
      shaderMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uCubeFrom: { value: rtFrom.texture },
          uCubeTo: { value: rtTo.texture },
          uPosFrom: { value: new THREE.Vector3(0, this.eyeHeight, 0) },
          uPosTo: { value: new THREE.Vector3(dx, this.eyeHeight, dz) },
          uMix: { value: 0 },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform samplerCube uCubeFrom;
          uniform samplerCube uCubeTo;
          uniform vec3 uPosFrom;
          uniform vec3 uPosTo;
          uniform float uMix;
          varying vec3 vWorldPos;
          void main() {
            vec3 dirFrom = normalize(vWorldPos - uPosFrom);
            vec3 dirTo = normalize(vWorldPos - uPosTo);
            vec4 colFrom = textureCube(uCubeFrom, dirFrom);
            vec4 colTo = textureCube(uCubeTo, dirTo);
            gl_FragColor = mix(colFrom, colTo, smoothstep(0.0, 1.0, uMix));
          }
        `,
      });

      boxMesh = new THREE.Mesh(boxGeo, shaderMat);
      boxMesh.position.set(dx * 0.5, this.roomHeight * 0.5, dz * 0.5);
      this.parallaxMesh = boxMesh;
      this.parallaxMat = shaderMat;
      this.scene.add(boxMesh);

      const prevSphereVis = this.sphere.visible;
      const prevCubeVis = this.cubeGroup?.visible ?? false;
      this.sphere.visible = false;
      if (this.cubeGroup) this.cubeGroup.visible = false;

      const startMs = performance.now();
      const duration = Math.max(250, Math.min(1400, this.navConfig.dollyDurationMs));
      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const activeShaderMat = shaderMat;
      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          if (this.disposed) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startMs) / duration);
          const e = easeInOutCubic(t);
          activeShaderMat.uniforms.uMix.value = e;
          this.camera.position.set(dx * e, this.eyeHeight, dz * e);
          if (t < 1) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

      this.sphere.visible = prevSphereVis;
      if (this.cubeGroup) this.cubeGroup.visible = prevCubeVis;
    } catch (err) {
      console.info('[ThreePanoramaEngine] Parallax transition fallback:', err);
    } finally {
      if (boxMesh) this.scene.remove(boxMesh);
      boxGeo?.dispose();
      shaderMat?.dispose();
      try {
        rtFrom.dispose();
      } catch {}
      try {
        rtTo?.dispose();
      } catch {}
      this.parallaxMesh = null;
      this.parallaxMat = null;
      this.camera.position.set(0, this.eyeHeight, 0);
      this.reticleGroup.visible = prevReticle;
      this.floorRingGroup.visible = prevRings;
      this.parallaxActive = false;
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

  public getNavigationConfig(): SpatialNavigationConfig {
    return { ...this.navConfig };
  }

  public setNavigationConfig(partial: Partial<SpatialNavigationConfig>): void {
    this.navConfig = {
      ...this.navConfig,
      ...partial,
      reticleOuterRadius: Math.max(
        0.15,
        Math.min(0.55, partial.reticleOuterRadius ?? this.navConfig.reticleOuterRadius)
      ),
      reticleOpacity: Math.max(
        0.2,
        Math.min(1.0, partial.reticleOpacity ?? this.navConfig.reticleOpacity)
      ),
      snapRadiusMeters: Math.max(
        0.4,
        Math.min(3.0, partial.snapRadiusMeters ?? this.navConfig.snapRadiusMeters)
      ),
      snapScaleMultiplier: Math.max(
        1.0,
        Math.min(1.6, partial.snapScaleMultiplier ?? this.navConfig.snapScaleMultiplier)
      ),
      dollyDurationMs: Math.max(
        250,
        Math.min(1400, partial.dollyDurationMs ?? this.navConfig.dollyDurationMs)
      ),
    };

    this.reticleHaloMat.color.set(this.navConfig.reticleColor);
    this.reticleHaloMat.opacity = this.navConfig.reticleOpacity;
    this.reticleInnerMat.opacity = this.navConfig.reticleOpacity * 0.52;
    (this.reticleChevronMesh.material as THREE.MeshBasicMaterial).opacity =
      this.navConfig.reticleOpacity * 0.82;
    this.reticleChevronMesh.visible = this.navConfig.showChevron;
    this.reticleVisualRoot.scale.setScalar(this.navConfig.reticleOuterRadius / 0.28);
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
    this.reticleHoverListeners.clear();
    this.reticleGroup.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      }
    });
    if (this.parallaxMesh) {
      this.scene.remove(this.parallaxMesh);
      this.parallaxMesh.geometry.dispose();
      this.parallaxMat?.dispose();
    }
    this.setMeasurementLine(null, null);
    this.sphere.geometry.dispose();
    this.sphereMat.map?.dispose();
    this.sphereMat.dispose();
    if (this.cubeGroup) {
      this.cubeGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
      for (const m of this.cubeMats) {
        m.map?.dispose();
        m.dispose();
      }
      this.cubeMats = [];
      this.scene.remove(this.cubeGroup);
      this.cubeGroup = null;
    }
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
