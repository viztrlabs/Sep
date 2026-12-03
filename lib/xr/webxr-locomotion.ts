import * as THREE from 'three';
import {
  applySpatialOverlayAlwaysOnTop,
  SPATIAL_UI_RENDER_ORDER,
} from '@/lib/xr/gaussian-splat-engine';
import type { LocomotionMode, LocomotionOptions } from '@/types/spatial';

export type { LocomotionMode, LocomotionOptions };

/**
 * Core WebXR locomotion & collision system following the `iwsdk` dual-model pattern:
 * uses an invisible `.glb` collision hull for wall sliding, 30-point parabolic
 * teleportation, 45° snap turning, and floor/stair height snapping (`stepClimbHeight`).
 */
export class WebXRLocomotionSystem {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraRig: THREE.Group;
  private collisionMesh: THREE.Object3D | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly downVector = new THREE.Vector3(0, -1, 0);

  private readonly moveSpeed: number;
  private readonly snapTurnAngle: number;
  private readonly eyeHeight: number;
  private readonly stepClimbHeight: number;
  private readonly enableTeleport: boolean;
  private readonly enableSmoothLocomotion: boolean;
  private snapCooldown = false;

  private teleportArcMesh: THREE.Line | null = null;
  private teleportMarker: THREE.Mesh | null = null;
  private isTeleportActive = false;
  private teleportTarget: THREE.Vector3 | null = null;

  constructor(
    camera: THREE.PerspectiveCamera,
    cameraRig: THREE.Group,
    options: LocomotionOptions = {}
  ) {
    this.camera = camera;
    this.cameraRig = cameraRig;
    this.moveSpeed = options.moveSpeed ?? 2.2;
    this.snapTurnAngle = options.snapTurnAngle ?? Math.PI / 4;
    this.eyeHeight = options.eyeHeight ?? 1.6;
    this.stepClimbHeight = options.stepClimbHeight ?? 0.35;
    this.enableTeleport = options.enableTeleport ?? true;
    this.enableSmoothLocomotion = options.enableSmoothLocomotion ?? true;

    this.initTeleportVisuals();
  }

  public setCollisionMesh(mesh: THREE.Object3D | null): void {
    this.collisionMesh = mesh;
    if (this.collisionMesh) {
      this.collisionMesh.visible = false;
      this.collisionMesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of mats) {
            if (!mat) continue;
            mat.transparent = true;
            mat.opacity = 0;
            mat.depthWrite = false;
          }
        }
      });
    }
  }

  public getEyeHeight(): number {
    return this.eyeHeight;
  }

  private initTeleportVisuals(): void {
    const discGeo = new THREE.RingGeometry(0.25, 0.32, 32);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x26d0ce,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.teleportMarker = new THREE.Mesh(discGeo, discMat);
    this.teleportMarker.rotation.x = -Math.PI / 2;
    this.teleportMarker.visible = false;
    applySpatialOverlayAlwaysOnTop(this.teleportMarker, SPATIAL_UI_RENDER_ORDER);
    this.cameraRig.parent?.add(this.teleportMarker);

    const arcGeo = new THREE.BufferGeometry();
    const arcMat = new THREE.LineBasicMaterial({ color: 0x63d7e8 });
    this.teleportArcMesh = new THREE.Line(arcGeo, arcMat);
    this.teleportArcMesh.visible = false;
    applySpatialOverlayAlwaysOnTop(this.teleportArcMesh, SPATIAL_UI_RENDER_ORDER);
    this.cameraRig.parent?.add(this.teleportArcMesh);
  }

  /**
   * Main per-frame update loop called inside WebXR requestAnimationFrame.
   */
  public update(delta: number, xrSession: XRSession | null): void {
    if (xrSession && xrSession.inputSources) {
      this.handleXRControllerInputs(delta, xrSession);
    }
    this.snapToFloor();
  }

  private handleXRControllerInputs(delta: number, session: XRSession): void {
    for (const source of session.inputSources) {
      if (!source.gamepad) continue;
      const axes = source.gamepad.axes;
      const stickX = axes[2] ?? axes[0] ?? 0;
      const stickY = axes[3] ?? axes[1] ?? 0;

      if (source.handedness === 'left' && this.enableSmoothLocomotion) {
        if (Math.abs(stickX) > 0.15 || Math.abs(stickY) > 0.15) {
          this.applySmoothSlide(stickX, stickY, delta);
        }
      }

      if (source.handedness === 'right') {
        if (Math.abs(stickX) > 0.75 && !this.snapCooldown) {
          const direction = stickX > 0 ? -1 : 1;
          this.cameraRig.rotateY(direction * this.snapTurnAngle);
          this.snapCooldown = true;
          setTimeout(() => {
            this.snapCooldown = false;
          }, 250);
        }

        if (this.enableTeleport) {
          if (stickY < -0.7) {
            this.startTeleportArc();
          } else if (this.isTeleportActive && stickY > -0.2) {
            this.commitTeleport();
          }
        }
      }
    }
  }

  /**
   * Smooth omnidirectional slide projected onto camera horizontal heading with wall-slide rejection.
   */
  public applySmoothSlide(inputX: number, inputY: number, delta: number): void {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3()
      .crossVectors(forward, new THREE.Vector3(0, 1, 0))
      .normalize();

    const moveVector = new THREE.Vector3()
      .addScaledVector(forward, -inputY)
      .addScaledVector(right, inputX);

    if (moveVector.lengthSq() === 0) return;
    moveVector.normalize().multiplyScalar(this.moveSpeed * delta);

    if (this.collisionMesh) {
      const horizontalRay = new THREE.Raycaster(
        this.cameraRig.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
        moveVector.clone().normalize(),
        0.1,
        moveVector.length() + 0.35
      );
      const hits = horizontalRay.intersectObject(this.collisionMesh, true);
      if (hits.length > 0) {
        const normal = hits[0].face?.normal
          ? hits[0].face.normal.clone()
          : new THREE.Vector3(0, 1, 0);
        moveVector.projectOnPlane(normal);
      }
    }

    this.cameraRig.position.add(moveVector);
  }

  private startTeleportArc(): void {
    if (!this.collisionMesh) return;
    this.isTeleportActive = true;

    const points: THREE.Vector3[] = [];
    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);

    const worldDir = new THREE.Vector3();
    this.camera.getWorldDirection(worldDir);

    let currentPos = origin.clone();
    const velocity = worldDir.clone().multiplyScalar(12);
    const gravity = new THREE.Vector3(0, -9.8, 0);
    const subDelta = 0.035;
    let hitIntersection: THREE.Intersection | null = null;

    for (let i = 0; i < 30; i++) {
      points.push(currentPos.clone());
      const nextPos = currentPos.clone().addScaledVector(velocity, subDelta);
      velocity.addScaledVector(gravity, subDelta);

      const segDir = nextPos.clone().sub(currentPos);
      const segLen = segDir.length();
      if (segLen > 0) {
        const segmentRay = new THREE.Raycaster(
          currentPos,
          segDir.normalize(),
          0,
          segLen
        );
        const hits = segmentRay.intersectObject(this.collisionMesh, true);
        if (hits.length > 0 && hits[0].point) {
          hitIntersection = hits[0];
          points.push(hits[0].point.clone());
          break;
        }
      }
      currentPos = nextPos;
    }

    if (this.teleportArcMesh) {
      this.teleportArcMesh.geometry.setFromPoints(points);
      this.teleportArcMesh.visible = true;
    }

    if (hitIntersection && this.teleportMarker) {
      this.teleportTarget = hitIntersection.point.clone();
      this.teleportMarker.position
        .copy(hitIntersection.point)
        .add(new THREE.Vector3(0, 0.02, 0));
      this.teleportMarker.visible = true;
    } else if (this.teleportMarker) {
      this.teleportMarker.visible = false;
      this.teleportTarget = null;
    }
  }

  private commitTeleport(): void {
    if (this.teleportTarget) {
      this.cameraRig.position.set(
        this.teleportTarget.x,
        this.teleportTarget.y,
        this.teleportTarget.z
      );
    }
    this.isTeleportActive = false;
    this.teleportTarget = null;
    if (this.teleportArcMesh) this.teleportArcMesh.visible = false;
    if (this.teleportMarker) this.teleportMarker.visible = false;
  }

  private snapToFloor(): void {
    if (!this.collisionMesh) return;
    const rayOrigin = this.cameraRig.position
      .clone()
      .add(new THREE.Vector3(0, this.stepClimbHeight + 0.5, 0));
    this.raycaster.set(rayOrigin, this.downVector);
    this.raycaster.far = 4.0;

    const hits = this.raycaster.intersectObject(this.collisionMesh, true);
    if (hits.length > 0 && hits[0].point) {
      this.cameraRig.position.y = hits[0].point.y;
    }
  }

  public dispose(): void {
    if (this.teleportMarker) {
      this.teleportMarker.parent?.remove(this.teleportMarker);
      this.teleportMarker.geometry.dispose();
      (this.teleportMarker.material as THREE.Material).dispose();
      this.teleportMarker = null;
    }
    if (this.teleportArcMesh) {
      this.teleportArcMesh.parent?.remove(this.teleportArcMesh);
      this.teleportArcMesh.geometry.dispose();
      (this.teleportArcMesh.material as THREE.Material).dispose();
      this.teleportArcMesh = null;
    }
  }
}

export interface WebXRLocomotionOptions {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  domElement: HTMLElement;
  raycastFloor?: (raycaster: THREE.Raycaster) => THREE.Vector3 | null;
  eyeHeightMeters?: number;
  walkSpeedMetersPerSec?: number;
  onSessionChange?: (presenting: boolean) => void;
}

/**
 * Hybrid Desktop/Mobile (Orbit + WASD Walk locked at y = 1.6m) & Immersive WebXR
 * wrapper delegating XR locomotion, wall-sliding, and parabolic teleportation to `WebXRLocomotionSystem`.
 */
export class WebXRLocomotionManager {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly domElement: HTMLElement;
  private readonly raycastFloor?: (raycaster: THREE.Raycaster) => THREE.Vector3 | null;
  private readonly eyeHeight: number;
  private readonly walkSpeed: number;
  private readonly onSessionChange?: (presenting: boolean) => void;

  public readonly rigGroup = new THREE.Group();
  public readonly xrSystem: WebXRLocomotionSystem;
  private mode: LocomotionMode = 'orbit';
  private yaw = 0;
  private pitch = -0.08;
  private orbitTarget = new THREE.Vector3(0, 1.2, 0);
  private orbitRadius = 5.5;

  private readonly keysPressed = new Set<string>();
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private xrSession: XRSession | null = null;
  private isDisposed = false;

  constructor(opts: WebXRLocomotionOptions) {
    this.camera = opts.camera;
    this.renderer = opts.renderer;
    this.scene = opts.scene;
    this.domElement = opts.domElement;
    this.raycastFloor = opts.raycastFloor;
    this.eyeHeight = opts.eyeHeightMeters ?? 1.6;
    this.walkSpeed = opts.walkSpeedMetersPerSec ?? 2.2;
    this.onSessionChange = opts.onSessionChange;

    this.rigGroup.name = 'viztr-webxr-rig';
    this.scene.add(this.rigGroup);

    this.xrSystem = new WebXRLocomotionSystem(this.camera, this.rigGroup, {
      moveSpeed: this.walkSpeed,
      eyeHeight: this.eyeHeight,
    });

    this.bindInputListeners();
    this.applyCameraTransform();
  }

  public setCollisionMesh(mesh: THREE.Object3D | null): void {
    this.xrSystem.setCollisionMesh(mesh);
  }

  public setMode(mode: LocomotionMode): void {
    this.mode = mode;
    if (mode === 'walk') {
      this.camera.position.y = this.eyeHeight;
      this.pitch = Math.max(-0.6, Math.min(0.6, this.pitch));
    }
    this.applyCameraTransform();
  }

  public getMode(): LocomotionMode {
    return this.mode;
  }

  public async isXRSupported(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      return false;
    }
    try {
      return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  public async enterXRSession(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.xr) return false;
    if (this.xrSession) return true;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      this.xrSession = session;
      this.renderer.xr.enabled = true;
      await this.renderer.xr.setSession(session);
      this.onSessionChange?.(true);

      session.addEventListener('end', () => {
        this.xrSession = null;
        this.onSessionChange?.(false);
      });
      return true;
    } catch {
      return false;
    }
  }

  public async exitXRSession(): Promise<void> {
    if (!this.xrSession) return;
    try {
      await this.xrSession.end();
    } catch {
      // ignore
    }
  }

  private readonly onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.yaw -= dx * 0.005;
    this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.005));
    this.applyCameraTransform();
  };

  private readonly onPointerUp = () => {
    this.isDragging = false;
  };

  private readonly onWheel = (e: WheelEvent) => {
    if (this.mode !== 'orbit') return;
    e.preventDefault();
    this.orbitRadius = Math.max(1.5, Math.min(24, this.orbitRadius + e.deltaY * 0.004));
    this.applyCameraTransform();
  };

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.keysPressed.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private bindInputListeners(): void {
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private applyCameraTransform(): void {
    if (this.xrSession || this.renderer.xr.isPresenting) return;
    if (this.mode === 'orbit') {
      const cosPitch = Math.cos(this.pitch);
      this.camera.position.set(
        this.orbitTarget.x + Math.sin(this.yaw) * cosPitch * this.orbitRadius,
        this.orbitTarget.y - Math.sin(this.pitch) * this.orbitRadius,
        this.orbitTarget.z + Math.cos(this.yaw) * cosPitch * this.orbitRadius
      );
      this.camera.lookAt(this.orbitTarget);
    } else {
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.position.y = this.eyeHeight;
    }
  }

  public tick(dtSec: number): void {
    if (this.isDisposed) return;
    const activeSession = this.xrSession ?? this.renderer.xr.getSession();

    if (activeSession) {
      this.xrSystem.update(dtSec, activeSession);
      return;
    }

    if (this.mode === 'walk' && this.keysPressed.size > 0) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();

      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) move.add(forward);
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) move.sub(forward);
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) move.add(right);
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) move.sub(right);

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(this.walkSpeed * dtSec);
        this.camera.position.add(move);

        if (this.raycastFloor) {
          const downRay = new THREE.Raycaster(
            new THREE.Vector3(
              this.camera.position.x,
              this.camera.position.y + 1.0,
              this.camera.position.z
            ),
            new THREE.Vector3(0, -1, 0)
          );
          const floorHit = this.raycastFloor(downRay);
          this.camera.position.y = (floorHit ? floorHit.y : 0) + this.eyeHeight;
        } else {
          this.camera.position.y = this.eyeHeight;
        }
      }
    }
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.xrSystem.dispose();
    this.scene.remove(this.rigGroup);
    void this.exitXRSession();
  }
}
