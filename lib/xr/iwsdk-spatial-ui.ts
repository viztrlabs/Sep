import * as THREE from 'three';

export type ArchitecturalFinishVariant =
  | 'travertine'
  | 'walnut'
  | 'concrete'
  | 'timber'
  | 'obsidian'
  | 'alabaster'
  | string;

export interface SpatialHudCallbacks {
  onToggleLighting?: () => void;
  onSwitchFinish?: () => void;
  onResetScene?: () => void;
  onRequestRender?: () => void;
  onSelectLighting?: (mode: string) => void;
  onSelectFinish?: (variant: ArchitecturalFinishVariant) => void;
  onTeleport?: (waypointId: string) => void;
  onReset?: () => void;
}

export class SpatialArchitecturalHud {
  public readonly group: THREE.Group;
  private visible = false;
  private callbacks: SpatialHudCallbacks;
  private targets: THREE.Object3D[] = [];
  private hoveredAction: string | null = null;
  private state: Record<string, unknown> = {};

  constructor(
    rendererOrCallbacks?: THREE.WebGLRenderer | SpatialHudCallbacks,
    maybeCallbacks?: SpatialHudCallbacks
  ) {
    if (maybeCallbacks) {
      this.callbacks = maybeCallbacks;
    } else if (
      rendererOrCallbacks &&
      typeof rendererOrCallbacks === 'object' &&
      !('domElement' in rendererOrCallbacks)
    ) {
      this.callbacks = rendererOrCallbacks as SpatialHudCallbacks;
    } else {
      this.callbacks = {};
    }

    this.group = new THREE.Group();
    this.group.name = 'viztr-spatial-architectural-hud';
    this.group.visible = false;

    const panelGeo = new THREE.PlaneGeometry(0.9, 0.44);
    const panelMat = new THREE.MeshBasicMaterial({
      color: 0x0b1120,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const panel = new THREE.Mesh(panelGeo, panelMat);
    panel.renderOrder = 999;
    this.group.add(panel);

    const actions: Array<{ id: string; x: number; color: number }> = [
      { id: 'lighting', x: -0.26, color: 0x38bdf8 },
      { id: 'finish', x: 0, color: 0x63d7e8 },
      { id: 'reset', x: 0.26, color: 0x94a3b8 },
    ];
    for (const act of actions) {
      const btnGeo = new THREE.PlaneGeometry(0.22, 0.1);
      const btnMat = new THREE.MeshBasicMaterial({
        color: act.color,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const btn = new THREE.Mesh(btnGeo, btnMat);
      btn.position.set(act.x, -0.06, 0.01);
      btn.renderOrder = 1000;
      btn.userData = { hudActionId: act.id, actionId: act.id };
      this.group.add(btn);
      this.targets.push(btn);
    }
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible;
    this.callbacks.onRequestRender?.();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setState(state: Record<string, unknown>): void {
    this.state = { ...this.state, ...state };
    this.callbacks.onRequestRender?.();
  }

  public getState(): Record<string, unknown> {
    return { ...this.state };
  }

  public anchorInFrontOf(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    floorY = 0
  ): void {
    const dir = forward.clone();
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    dir.normalize();
    this.group.position.set(
      origin.x + dir.x * 1.4,
      Math.max(floorY + 1.25, origin.y - 0.15),
      origin.z + dir.z * 1.4
    );
    this.group.lookAt(origin.x, this.group.position.y, origin.z);
    this.callbacks.onRequestRender?.();
  }

  public getRaycastTargets(): THREE.Object3D[] {
    return this.group.visible ? this.targets : [];
  }

  public setHoveredAction(actionId: string | null): void {
    if (this.hoveredAction === actionId) return;
    this.hoveredAction = actionId;
    for (const obj of this.targets) {
      const mesh = obj as THREE.Mesh;
      const isHover = obj.userData?.hudActionId === actionId;
      mesh.scale.setScalar(isHover ? 1.06 : 1);
    }
    this.callbacks.onRequestRender?.();
  }

  public handleHit(object: THREE.Object3D): boolean {
    const actionId = object?.userData?.hudActionId || object?.userData?.actionId;
    if (!actionId) return false;
    if (actionId === 'lighting') {
      this.callbacks.onToggleLighting?.();
      return true;
    }
    if (actionId === 'finish') {
      this.callbacks.onSwitchFinish?.();
      return true;
    }
    if (actionId === 'reset') {
      this.callbacks.onResetScene?.();
      this.callbacks.onReset?.();
      return true;
    }
    return false;
  }

  public handleSelect(object: THREE.Object3D): boolean {
    return this.handleHit(object);
  }

  public tick(_dtMs?: number): void {
    // Keep HUD lightweight and deterministic
  }

  public update(camera?: THREE.Camera, _dt?: number): void {
    if (!this.visible || !camera) return;
    this.group.quaternion.copy(camera.quaternion);
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
    this.targets = [];
    this.group.clear();
  }
}

export class SpatialGrabbableManager {
  public readonly propsGroup: THREE.Group;
  private grabbables = new Set<THREE.Object3D>();
  private activeGrab: THREE.Object3D | null = null;
  private hoveredObject: THREE.Object3D | null = null;
  private grabDistance = 1.6;
  private onDirty?: () => void;
  private initialTransforms = new Map<
    THREE.Object3D,
    { pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3 }
  >();
  private finishVariant: ArchitecturalFinishVariant = 'travertine';

  constructor(onDirty?: () => void) {
    this.onDirty = onDirty;
    this.propsGroup = new THREE.Group();
    this.propsGroup.name = 'viztr-grabbable-props';
  }

  public register(object: THREE.Object3D): void {
    this.grabbables.add(object);
    if (!this.initialTransforms.has(object)) {
      this.initialTransforms.set(object, {
        pos: object.position.clone(),
        quat: object.quaternion.clone(),
        scale: object.scale.clone(),
      });
    }
  }

  public unregister(object: THREE.Object3D): void {
    this.grabbables.delete(object);
    this.initialTransforms.delete(object);
    if (this.activeGrab === object) this.activeGrab = null;
    if (this.hoveredObject === object) this.hoveredObject = null;
  }

  public getObjects(): THREE.Object3D[] {
    return Array.from(this.grabbables);
  }

  public switchFinish(variant: ArchitecturalFinishVariant): void {
    this.finishVariant = variant;
    const tint = variant === 'travertine' ? 0xd8d2c5 : 0x6b4f3a;
    this.propsGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (mat && 'color' in mat && mat.color) {
          mat.color.setHex(tint);
        }
      }
    });
    this.onDirty?.();
  }

  public resetAll(): void {
    this.activeGrab = null;
    this.hoveredObject = null;
    for (const [obj, init] of this.initialTransforms.entries()) {
      obj.position.copy(init.pos);
      obj.quaternion.copy(init.quat);
      obj.scale.copy(init.scale);
    }
    this.onDirty?.();
  }

  public isGrabbing(): boolean {
    return this.activeGrab !== null;
  }

  public beginGrab(raycaster: THREE.Raycaster, _controllerYaw?: number): boolean {
    const targets = this.getObjects();
    if (!targets.length) return false;
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return false;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !this.grabbables.has(obj)) {
      obj = obj.parent;
    }
    if (!obj) return false;
    this.activeGrab = obj;
    this.grabDistance = Math.max(0.6, Math.min(8, hits[0].distance));
    this.onDirty?.();
    return true;
  }

  public startGrab(object: THREE.Object3D): void {
    if (this.grabbables.has(object)) {
      this.activeGrab = object;
      this.onDirty?.();
    }
  }

  public updateGrab(raycaster: THREE.Raycaster, controllerYaw?: number): void {
    if (!this.activeGrab) return;
    const nextPos = raycaster.ray.origin
      .clone()
      .addScaledVector(raycaster.ray.direction, this.grabDistance);
    this.activeGrab.position.lerp(nextPos, 0.35);
    if (controllerYaw !== undefined) {
      this.activeGrab.rotation.y = controllerYaw;
    }
    this.onDirty?.();
  }

  public endGrab(): void {
    if (this.activeGrab) {
      this.activeGrab = null;
      this.onDirty?.();
    }
  }

  public updateHoverFromRaycaster(raycaster: THREE.Raycaster): void {
    const targets = this.getObjects();
    if (!targets.length) {
      this.clearHover();
      return;
    }
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) {
      this.clearHover();
      return;
    }
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !this.grabbables.has(obj)) {
      obj = obj.parent;
    }
    if (obj !== this.hoveredObject) {
      this.hoveredObject = obj;
      this.onDirty?.();
    }
  }

  public clearHover(): void {
    if (this.hoveredObject !== null) {
      this.hoveredObject = null;
      this.onDirty?.();
    }
  }

  public tick(_dt?: number): boolean {
    void this.finishVariant;
    return this.activeGrab !== null;
  }

  public update(dt?: number): boolean {
    return this.tick(dt);
  }

  public dispose(): void {
    this.propsGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
    this.propsGroup.clear();
    this.grabbables.clear();
    this.initialTransforms.clear();
    this.activeGrab = null;
    this.hoveredObject = null;
  }
}
