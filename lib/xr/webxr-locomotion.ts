import * as THREE from 'three';

export type LocomotionMode = 'orbit' | 'walk' | 'teleport' | 'fly' | 'free-fly';

export interface WebXRLocomotionOptions {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  domElement: HTMLElement;
  raycastFloor?: (raycaster: THREE.Raycaster) => THREE.Intersection[];
  eyeHeightMeters?: number;
  onSessionChange?: (presenting: boolean) => void;
}

export class WebXRLocomotionManager {
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private domElement: HTMLElement;
  private eyeHeightMeters: number;
  private mode: LocomotionMode = 'orbit';
  private collisionMesh: THREE.Object3D | null = null;
  private onSessionChange?: (presenting: boolean) => void;
  private keysPressed = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private yaw = 0;
  private pitch = 0;
  private orbitTarget = new THREE.Vector3(0, 1.4, 0);
  private orbitDistance = 6;
  private activeSession: XRSession | null = null;

  constructor(options: WebXRLocomotionOptions) {
    this.camera = options.camera;
    this.renderer = options.renderer;
    this.scene = options.scene;
    this.domElement = options.domElement;
    this.eyeHeightMeters = options.eyeHeightMeters ?? 1.6;
    this.onSessionChange = options.onSessionChange;

    this.camera.position.set(0, this.eyeHeightMeters, this.orbitDistance);
    this.camera.lookAt(this.orbitTarget);

    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    this.yaw -= dx * 0.005;
    this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch - dy * 0.005));
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.orbitDistance = Math.max(1.2, Math.min(40, this.orbitDistance + e.deltaY * 0.005));
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keysPressed.add(e.key.toLowerCase());
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  public setMode(mode: LocomotionMode): void {
    this.mode = mode;
  }

  public getMode(): LocomotionMode {
    return this.mode;
  }

  public setCollisionMesh(mesh: THREE.Object3D | null): void {
    this.collisionMesh = mesh;
    void this.collisionMesh;
  }

  public async isXRSupported(): Promise<boolean> {
    if (typeof navigator === 'undefined') return false;
    const xr = (navigator as unknown as { xr?: XRSystem }).xr;
    if (!xr?.isSessionSupported) return false;
    try {
      return await xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  public async enterXR(): Promise<boolean> {
    if (typeof navigator === 'undefined') return false;
    const xr = (navigator as unknown as { xr?: XRSystem }).xr;
    if (!xr?.requestSession) return false;
    try {
      const session = await xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      this.activeSession = session;
      session.addEventListener('end', () => {
        this.activeSession = null;
        this.onSessionChange?.(false);
      });
      await this.renderer.xr.setSession(session);
      this.onSessionChange?.(true);
      return true;
    } catch {
      return false;
    }
  }

  public async exitXR(): Promise<void> {
    if (this.activeSession) {
      await this.activeSession.end().catch(() => {});
      this.activeSession = null;
      this.onSessionChange?.(false);
    }
  }

  public tick(dtSec: number): void {
    if (this.renderer.xr.isPresenting) return;

    if (this.mode === 'orbit') {
      const x = this.orbitTarget.x + this.orbitDistance * Math.cos(this.pitch) * Math.sin(this.yaw);
      const y = this.orbitTarget.y + this.orbitDistance * Math.sin(this.pitch);
      const z = this.orbitTarget.z + this.orbitDistance * Math.cos(this.pitch) * Math.cos(this.yaw);
      this.camera.position.set(x, Math.max(0.2, y), z);
      this.camera.lookAt(this.orbitTarget);
      return;
    }

    const speed = 3.2 * dtSec;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) {
      this.camera.position.addScaledVector(forward, speed);
    }
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) {
      this.camera.position.addScaledVector(forward, -speed);
    }
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) {
      this.camera.position.addScaledVector(right, -speed);
    }
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) {
      this.camera.position.addScaledVector(right, speed);
    }
    if (this.mode === 'walk' || this.mode === 'teleport') {
      this.camera.position.y = this.eyeHeightMeters;
    }
    const lookTarget = this.camera.position
      .clone()
      .add(
        new THREE.Vector3(
          -Math.cos(this.pitch) * Math.sin(this.yaw),
          Math.sin(this.pitch),
          -Math.cos(this.pitch) * Math.cos(this.yaw)
        )
      );
    this.camera.lookAt(lookTarget);
    void this.scene;
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    void this.exitXR();
  }
}

export class WebXRLocomotionSystem extends WebXRLocomotionManager {}
