import * as THREE from 'three';
import {
  applySpatialOverlayAlwaysOnTop,
  SPATIAL_UI_RENDER_ORDER,
} from '@/lib/xr/gaussian-splat-engine';

export type ArchitecturalFinishVariant = 'travertine' | 'walnut';
export type SpatialHudActionId = 'toggle-lighting' | 'switch-finish' | 'reset-scene';

export interface SpatialHudState {
  lightingMode: 'twilight' | 'golden' | 'clay';
  finishVariant: ArchitecturalFinishVariant;
}

export interface SpatialHudCallbacks {
  onToggleLighting: () => void;
  onSwitchFinish: () => void;
  onResetScene: () => void;
  onRequestRender?: () => void;
}

interface HudButtonBinding {
  id: SpatialHudActionId;
  hitbox: THREE.Mesh;
  container: { setProperties?: (props: Record<string, unknown>) => void } | null;
  labelNode: { setProperties?: (props: Record<string, unknown>) => void } | null;
  baseBg: string;
}

/**
 * In-World IWSDK 3D Spatial Floating HUD (Obsidian & Neon Cyan glassmorphic panel).
 * Positioned 1.8m in front of the camera at 1.4m eye-level when activated in WebXR / VR mode.
 */
export class SpatialArchitecturalHud {
  public readonly group = new THREE.Group();
  private readonly callbacks: SpatialHudCallbacks;
  private readonly buttonBindings: HudButtonBinding[] = [];
  private readonly hitMeshes: THREE.Mesh[] = [];

  private uiDocument: import('@iwsdk/core').UIKitDocument | null = null;
  private uiRoot: { update?: (deltaMs: number) => void; dispose?: () => void } | null = null;
  private hoveredId: SpatialHudActionId | null = null;
  private state: SpatialHudState = { lightingMode: 'twilight', finishVariant: 'travertine' };
  private isDisposed = false;

  // 2mm bevel glass frame + subtle cyan accent strip
  private readonly bevelFrameMesh: THREE.LineSegments;
  private readonly bevelMat: THREE.LineBasicMaterial;
  private readonly glassBackMesh: THREE.Mesh;
  private readonly glassBackMat: THREE.MeshPhysicalMaterial;

  constructor(renderer: THREE.WebGLRenderer, callbacks: SpatialHudCallbacks) {
    this.callbacks = callbacks;
    this.group.visible = false;
    this.group.name = 'viztr-iwsdk-spatial-hud';

    // Subtle frosted obsidian backing slab with 2mm bevel border rgba(255,255,255,0.12)
    const panelW = 1.24;
    const panelH = 0.44;
    const panelD = 0.004;
    const backGeo = new THREE.BoxGeometry(panelW, panelH, panelD);
    this.glassBackMat = new THREE.MeshPhysicalMaterial({
      color: '#090d16',
      transparent: true,
      opacity: 0.85,
      roughness: 0.18,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      depthWrite: false,
    });
    this.glassBackMesh = new THREE.Mesh(backGeo, this.glassBackMat);
    this.glassBackMesh.position.z = -0.006;
    this.glassBackMesh.renderOrder = 8;
    this.group.add(this.glassBackMesh);

    const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(panelW + 0.004, panelH + 0.004, 0.004));
    this.bevelMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.12,
    });
    this.bevelFrameMesh = new THREE.LineSegments(edgesGeo, this.bevelMat);
    this.bevelFrameMesh.position.z = -0.004;
    this.group.add(this.bevelFrameMesh);

    this.initIWSDKPanel(renderer, panelW, panelH).catch((err) => {
      console.warn('[SpatialArchitecturalHud] UIKit initialization fallback:', err);
    });
  }

  private async initIWSDKPanel(
    renderer: THREE.WebGLRenderer,
    panelW: number,
    panelH: number
  ): Promise<void> {
    const iwsdk = await import('@iwsdk/core');
    if (this.isDisposed) return;

    const { UIKit, UIKitDocument, configureUIKitRenderer } = iwsdk;
    configureUIKitRenderer(renderer);

    const rootContainer = new UIKit.Container({
      width: 620,
      height: 220,
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 20,
      gap: 14,
      backgroundColor: 'rgba(9, 13, 22, 0.85)',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: 'rgba(255, 255, 255, 0.12)',
    });

    const headerRow = new UIKit.Container({
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      width: '100%',
    });

    const titleCol = new UIKit.Container({ flexDirection: 'column', gap: 3 });
    const eyebrow = new UIKit.Text({
      text: 'VIZTR IWSDK · SPATIAL CONTROLS',
      fontSize: 11,
      fontWeight: 'bold',
      letterSpacing: 1.5,
      color: '#00e5ff',
    });
    const heading = new UIKit.Text({
      text: 'Nordic Pavilion · 1:1 Architectural Studio',
      fontSize: 18,
      fontWeight: 'semi-bold',
      color: '#F3F0E9',
    });
    titleCol.add(eyebrow);
    titleCol.add(heading);

    const statusBadge = new UIKit.Container({
      paddingX: 10,
      paddingY: 5,
      borderRadius: 8,
      backgroundColor: '#0c1f2e',
      borderWidth: 1,
      borderColor: 'rgba(0, 229, 255, 0.45)',
    });
    statusBadge.add(
      new UIKit.Text({
        text: 'GRAB READY · 6DOF',
        fontSize: 11,
        fontWeight: 'bold',
        color: '#00e5ff',
      })
    );
    headerRow.add(titleCol);
    headerRow.add(statusBadge);
    rootContainer.add(headerRow);

    const buttonRow = new UIKit.Container({
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'stretch',
      gap: 10,
      width: '100%',
    });

    const defs: Array<{
      id: SpatialHudActionId;
      label: string;
      sub: string;
      hitX: number;
      hitW: number;
    }> = [
      { id: 'toggle-lighting', label: 'Toggle Sun / Twilight', sub: 'Twilight Active', hitX: -0.39, hitW: 0.37 },
      { id: 'switch-finish', label: 'Switch Finish', sub: 'Travertine / Walnut', hitX: 0.0, hitW: 0.39 },
      { id: 'reset-scene', label: 'Reset Scene ↺', sub: 'Restore 1:1 Rig', hitX: 0.39, hitW: 0.35 },
    ];

    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    defs.forEach((def) => {
      const btnBox = new UIKit.Container({
        flexGrow: 1,
        flexDirection: 'column',
        justifyContent: 'center',
        paddingX: 14,
        paddingY: 12,
        gap: 4,
        borderRadius: 10,
        backgroundColor: 'rgba(16, 24, 41, 0.92)',
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.12)',
      });

      const titleText = new UIKit.Text({
        text: def.label,
        fontSize: 13,
        fontWeight: 'semi-bold',
        color: '#F3F0E9',
      });
      const subText = new UIKit.Text({
        text: def.sub,
        fontSize: 11,
        fontWeight: 'medium',
        color: '#63D7E8',
      });
      btnBox.add(titleText);
      btnBox.add(subText);
      buttonRow.add(btnBox);

      const hitbox = new THREE.Mesh(new THREE.PlaneGeometry(def.hitW, 0.14), hitMat);
      hitbox.position.set(def.hitX, -0.06, 0.012);
      hitbox.userData.hudActionId = def.id;
      this.group.add(hitbox);
      this.hitMeshes.push(hitbox);

      this.buttonBindings.push({
        id: def.id,
        hitbox,
        container: btnBox as unknown as { setProperties?: (p: Record<string, unknown>) => void },
        labelNode: subText as unknown as { setProperties?: (p: Record<string, unknown>) => void },
        baseBg: '#101829',
      });
    });

    rootContainer.add(buttonRow);

    const doc = new UIKitDocument(rootContainer);
    doc.setTargetDimensions(panelW - 0.02, panelH - 0.02);
    this.uiDocument = doc;
    this.uiRoot = rootContainer as unknown as { update?: (d: number) => void; dispose?: () => void };
    this.group.add(doc);
    // SensAI AlwaysDepth + high renderOrder stabilization so Spatial UI cards never Z-fight with Gaussian Splats
    applySpatialOverlayAlwaysOnTop(this.group, SPATIAL_UI_RENDER_ORDER);
    this.syncLabels();
    this.callbacks.onRequestRender?.();
  }

  public getRaycastTargets(): THREE.Object3D[] {
    return this.group.visible ? this.hitMeshes : [];
  }

  /**
   * Position the HUD 1.8m in front of the active camera/origin at 1.4m eye-level.
   */
  public anchorInFrontOf(originWorldPos: THREE.Vector3, forwardWorldDir: THREE.Vector3, floorY = 0): void {
    const flatForward = forwardWorldDir.clone();
    flatForward.y = 0;
    if (flatForward.lengthSq() < 0.001) {
      flatForward.set(0, 0, -1);
    } else {
      flatForward.normalize();
    }
    this.group.position.set(
      originWorldPos.x + flatForward.x * 1.8,
      floorY + 1.4,
      originWorldPos.z + flatForward.z * 1.8
    );
    this.group.lookAt(originWorldPos.x, floorY + 1.4, originWorldPos.z);
    this.callbacks.onRequestRender?.();
  }

  public setState(next: Partial<SpatialHudState>): void {
    this.state = { ...this.state, ...next };
    this.syncLabels();
  }

  private syncLabels(): void {
    const lightBinding = this.buttonBindings.find((b) => b.id === 'toggle-lighting');
    if (lightBinding?.labelNode?.setProperties) {
      const label =
        this.state.lightingMode === 'golden'
          ? 'Sun · Golden Hour'
          : this.state.lightingMode === 'clay'
          ? 'Clay Study'
          : 'Twilight Active';
      lightBinding.labelNode.setProperties({ text: label });
    }
    const finishBinding = this.buttonBindings.find((b) => b.id === 'switch-finish');
    if (finishBinding?.labelNode?.setProperties) {
      finishBinding.labelNode.setProperties({
        text: this.state.finishVariant === 'travertine' ? 'Active: Travertine' : 'Active: Fluted Walnut',
      });
    }
  }

  public setHoveredAction(actionId: SpatialHudActionId | null): void {
    if (this.hoveredId === actionId) return;
    this.hoveredId = actionId;
    this.buttonBindings.forEach((b) => {
      const active = b.id === actionId;
      b.container?.setProperties?.({
        borderColor: active ? 'rgba(0, 229, 255, 0.95)' : 'rgba(255, 255, 255, 0.12)',
        backgroundColor: active ? '#0d2638' : b.baseBg,
      });
    });
    this.bevelMat.color.set(actionId ? '#00e5ff' : '#ffffff');
    this.bevelMat.opacity = actionId ? 0.6 : 0.12;
    this.callbacks.onRequestRender?.();
  }

  public handleHit(hitObject: THREE.Object3D): boolean {
    const actionId = hitObject.userData?.hudActionId as SpatialHudActionId | undefined;
    if (!actionId) return false;
    if (actionId === 'toggle-lighting') {
      this.callbacks.onToggleLighting();
    } else if (actionId === 'switch-finish') {
      this.callbacks.onSwitchFinish();
    } else if (actionId === 'reset-scene') {
      this.callbacks.onResetScene();
    }
    return true;
  }

  public tick(deltaMs: number): void {
    if (!this.group.visible) return;
    this.uiRoot?.update?.(deltaMs);
  }

  public dispose(): void {
    this.isDisposed = true;
    try {
      this.uiDocument?.dispose();
    } catch {
      // ignore
    }
    this.glassBackMesh.geometry.dispose();
    this.glassBackMat.dispose();
    this.bevelFrameMesh.geometry.dispose();
    this.bevelMat.dispose();
    this.hitMeshes.forEach((m) => m.geometry.dispose());
    if (this.hitMeshes[0]) {
      (this.hitMeshes[0].material as THREE.Material).dispose();
    }
  }
}

export interface GrabbablePropEntry {
  id: string;
  label: string;
  root: THREE.Group;
  defaultPos: THREE.Vector3;
  defaultYaw: number;
  targetPos: THREE.Vector3;
  targetYaw: number;
  floorY: number;
  boundsWireframe: THREE.LineSegments;
  iwsdkGrabbableMeta: {
    componentName: 'DistanceGrabbable';
    movementMode: string;
    constrainY: boolean;
    damping: number;
  };
}

/**
 * IWSDK-aligned Grabbable interior architectural props manager.
 * Supports VR controller squeeze grab, Vision Pro / Quest hand-pinch drag, and desktop mouse drag
 * on a constrained horizontal floor slab with 0.85 damping, cyan hover wireframe, and drop-ring feedback.
 */
export class SpatialGrabbableManager {
  public readonly propsGroup = new THREE.Group();
  public readonly props: GrabbablePropEntry[] = [];
  private readonly hitToEntry = new Map<THREE.Object3D, GrabbablePropEntry>();
  private readonly hitMeshes: THREE.Object3D[] = [];
  private readonly dropRingGroup = new THREE.Group();
  private readonly wireHoverMat: THREE.LineBasicMaterial;
  private readonly dropRingMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Swappable finish materials (Travertine vs Fluted Walnut)
  private readonly stoneTopMat: THREE.MeshStandardMaterial;
  private readonly timberBodyMat: THREE.MeshStandardMaterial;
  private readonly bronzeFrameMat: THREE.MeshStandardMaterial;
  private readonly cushionMat: THREE.MeshStandardMaterial;
  private readonly probeMat: THREE.MeshStandardMaterial;

  private activeGrab: {
    entry: GrabbablePropEntry;
    grabOffset: THREE.Vector3;
    startYaw: number;
    startControllerYaw: number;
  } | null = null;
  private hoveredEntry: GrabbablePropEntry | null = null;
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8);
  private planeHit = new THREE.Vector3();

  constructor(private readonly onRequestRender?: () => void) {
    this.propsGroup.name = 'viztr-grabbable-props';

    this.stoneTopMat = new THREE.MeshStandardMaterial({
      color: '#D9D2C5',
      roughness: 0.42,
      metalness: 0.05,
    });
    this.timberBodyMat = new THREE.MeshStandardMaterial({
      color: '#9C7853',
      roughness: 0.56,
      metalness: 0.06,
    });
    this.bronzeFrameMat = new THREE.MeshStandardMaterial({
      color: '#2C2A29',
      roughness: 0.28,
      metalness: 0.86,
    });
    this.cushionMat = new THREE.MeshStandardMaterial({
      color: '#E7E1D6',
      roughness: 0.84,
      metalness: 0.02,
    });
    this.probeMat = new THREE.MeshStandardMaterial({
      color: '#DDEBF0',
      roughness: 0.08,
      metalness: 0.94,
      emissive: '#00e5ff',
      emissiveIntensity: 0.28,
    });
    this.wireHoverMat = new THREE.LineBasicMaterial({
      color: '#00e5ff',
      transparent: true,
      opacity: 0.92,
    });
    this.dropRingMat = new THREE.MeshBasicMaterial({
      color: '#00e5ff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    this.disposables.push(
      this.stoneTopMat,
      this.timberBodyMat,
      this.bronzeFrameMat,
      this.cushionMat,
      this.probeMat,
      this.wireHoverMat,
      this.dropRingMat
    );

    // Subtle floor drop-ring indicator shown beneath grabbed object
    const ringGeo = new THREE.RingGeometry(0.42, 0.48, 40);
    const innerGeo = new THREE.RingGeometry(0.16, 0.19, 32);
    const outerRing = new THREE.Mesh(ringGeo, this.dropRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    const innerRing = new THREE.Mesh(innerGeo, this.dropRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    this.dropRingGroup.add(outerRing, innerRing);
    this.dropRingGroup.visible = false;
    this.propsGroup.add(this.dropRingGroup);
    this.disposables.push(ringGeo, innerGeo);

    this.buildArchitecturalProps();
    this.tagWithIWSDKMetadata().catch(() => {});
  }

  private async tagWithIWSDKMetadata(): Promise<void> {
    try {
      const iwsdk = await import('@iwsdk/core');
      const mode = iwsdk.MovementMode?.MoveAtSource ?? 'MoveAtSource';
      this.props.forEach((p) => {
        p.iwsdkGrabbableMeta.movementMode = mode;
        p.root.userData.iwsdkGrabbableComponent = iwsdk.DistanceGrabbable;
      });
    } catch {
      // Metadata already seeded synchronously
    }
  }

  private registerProp(
    id: string,
    label: string,
    root: THREE.Group,
    pos: [number, number, number],
    yaw = 0
  ): void {
    root.position.set(pos[0], pos[1], pos[2]);
    root.rotation.y = yaw;
    root.updateMatrixWorld(true);

    // Build cyan bounding wireframe around local bounds
    const localBox = new THREE.Box3();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          const b = obj.geometry.boundingBox.clone();
          b.translate(obj.position);
          localBox.union(b);
        }
      }
    });

    const boxSize = localBox.getSize(new THREE.Vector3());
    const boxCenter = localBox.getCenter(new THREE.Vector3());
    const wireBoxGeo = new THREE.BoxGeometry(
      Math.max(0.2, boxSize.x + 0.06),
      Math.max(0.2, boxSize.y + 0.04),
      Math.max(0.2, boxSize.z + 0.06)
    );
    const edgesGeo = new THREE.EdgesGeometry(wireBoxGeo);
    wireBoxGeo.dispose();
    const boundsWireframe = new THREE.LineSegments(edgesGeo, this.wireHoverMat);
    boundsWireframe.position.copy(boxCenter);
    boundsWireframe.visible = false;
    root.add(boundsWireframe);
    this.disposables.push(edgesGeo);

    const entry: GrabbablePropEntry = {
      id,
      label,
      root,
      defaultPos: new THREE.Vector3(...pos),
      defaultYaw: yaw,
      targetPos: new THREE.Vector3(...pos),
      targetYaw: yaw,
      floorY: pos[1],
      boundsWireframe,
      iwsdkGrabbableMeta: {
        componentName: 'DistanceGrabbable',
        movementMode: 'MoveAtSource',
        constrainY: true,
        damping: 0.85,
      },
    };

    root.userData.iwsdkGrabbable = entry.iwsdkGrabbableMeta;
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        this.hitToEntry.set(obj, entry);
        this.hitMeshes.push(obj);
      }
    });

    this.props.push(entry);
    this.propsGroup.add(root);
  }

  private buildArchitecturalProps(): void {
    // 1. Designer Lounge Chair (salon floor y = 0.80)
    const chair = new THREE.Group();
    chair.name = 'DesignerLoungeChair';
    const seatGeo = new THREE.BoxGeometry(0.84, 0.14, 0.78);
    const backGeo = new THREE.BoxGeometry(0.84, 0.56, 0.14);
    const legGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.34, 12);
    const armGeo = new THREE.BoxGeometry(0.06, 0.24, 0.72);
    this.disposables.push(seatGeo, backGeo, legGeo, armGeo);

    const seat = new THREE.Mesh(seatGeo, this.cushionMat);
    seat.position.set(0, 0.36, 0);
    const back = new THREE.Mesh(backGeo, this.cushionMat);
    back.position.set(0, 0.62, -0.34);
    back.rotation.x = -0.18;
    const armL = new THREE.Mesh(armGeo, this.timberBodyMat);
    armL.position.set(-0.41, 0.45, -0.02);
    const armR = new THREE.Mesh(armGeo, this.timberBodyMat);
    armR.position.set(0.41, 0.45, -0.02);
    chair.add(seat, back, armL, armR);
    [
      [-0.36, 0.17, -0.32],
      [0.36, 0.17, -0.32],
      [-0.36, 0.17, 0.32],
      [0.36, 0.17, 0.32],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, this.bronzeFrameMat);
      leg.position.set(lx, ly, lz);
      chair.add(leg);
    });
    this.registerProp('grabbable-lounge-chair', 'Designer Lounge Chair', chair, [-1.95, 0.8, 0.35], 0.42);

    // 2. Travertine Coffee Table (salon floor y = 0.80)
    const table = new THREE.Group();
    table.name = 'TravertineCoffeeTable';
    const topGeo = new THREE.CylinderGeometry(0.72, 0.74, 0.08, 36);
    const plinthGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.32, 24);
    this.disposables.push(topGeo, plinthGeo);
    const topMesh = new THREE.Mesh(topGeo, this.stoneTopMat);
    topMesh.position.set(0, 0.36, 0);
    const plinthMesh = new THREE.Mesh(plinthGeo, this.stoneTopMat);
    plinthMesh.position.set(0, 0.16, 0);
    table.add(topMesh, plinthMesh);
    this.registerProp('grabbable-coffee-table', 'Travertine Coffee Table', table, [0.35, 0.8, 0.45], 0);

    // 3. Lighting Probe Sphere on Pedestal (salon floor y = 0.80)
    const probe = new THREE.Group();
    probe.name = 'LightingProbeSphere';
    const baseGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.05, 24);
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.92, 16);
    const sphereGeo = new THREE.SphereGeometry(0.16, 28, 20);
    this.disposables.push(baseGeo, stemGeo, sphereGeo);
    const baseMesh = new THREE.Mesh(baseGeo, this.bronzeFrameMat);
    baseMesh.position.set(0, 0.025, 0);
    const stemMesh = new THREE.Mesh(stemGeo, this.bronzeFrameMat);
    stemMesh.position.set(0, 0.48, 0);
    const sphereMesh = new THREE.Mesh(sphereGeo, this.probeMat);
    sphereMesh.position.set(0, 1.04, 0);
    probe.add(baseMesh, stemMesh, sphereMesh);
    this.registerProp('grabbable-light-probe', 'Lighting Probe Sphere', probe, [2.15, 0.8, -0.35], 0);
  }

  public getRaycastTargets(): THREE.Object3D[] {
    return this.hitMeshes;
  }

  public isGrabbing(): boolean {
    return this.activeGrab !== null;
  }

  public switchFinish(variant: ArchitecturalFinishVariant): void {
    if (variant === 'travertine') {
      this.stoneTopMat.color.set('#D9D2C5');
      this.stoneTopMat.roughness = 0.42;
      this.timberBodyMat.color.set('#9C7853');
      this.timberBodyMat.roughness = 0.56;
      this.cushionMat.color.set('#E7E1D6');
    } else {
      this.stoneTopMat.color.set('#4D3222');
      this.stoneTopMat.roughness = 0.48;
      this.timberBodyMat.color.set('#3E2618');
      this.timberBodyMat.roughness = 0.44;
      this.cushionMat.color.set('#282C32');
    }
    this.onRequestRender?.();
  }

  public resetAll(): void {
    this.activeGrab = null;
    this.dropRingGroup.visible = false;
    this.props.forEach((p) => {
      p.targetPos.copy(p.defaultPos);
      p.targetYaw = p.defaultYaw;
      p.root.position.copy(p.defaultPos);
      p.root.rotation.y = p.defaultYaw;
    });
    this.onRequestRender?.();
  }

  public updateHoverFromRaycaster(raycaster: THREE.Raycaster): GrabbablePropEntry | null {
    if (this.activeGrab) return this.activeGrab.entry;
    const hits = raycaster.intersectObjects(this.hitMeshes, false);
    const next = hits.length > 0 ? this.hitToEntry.get(hits[0].object) ?? null : null;
    if (this.hoveredEntry !== next) {
      if (this.hoveredEntry) this.hoveredEntry.boundsWireframe.visible = false;
      this.hoveredEntry = next;
      if (this.hoveredEntry) this.hoveredEntry.boundsWireframe.visible = true;
      this.onRequestRender?.();
    }
    return next;
  }

  public clearHover(): void {
    if (this.hoveredEntry && !this.activeGrab) {
      this.hoveredEntry.boundsWireframe.visible = false;
      this.hoveredEntry = null;
      this.onRequestRender?.();
    }
  }

  public beginGrab(raycaster: THREE.Raycaster, controllerYaw = 0): boolean {
    const hits = raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return false;
    const entry = this.hitToEntry.get(hits[0].object);
    if (!entry) return false;

    this.dragPlane.constant = -entry.floorY;
    const grabOffset = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(this.dragPlane, this.planeHit)) {
      grabOffset.copy(entry.root.position).sub(this.planeHit);
      grabOffset.y = 0;
    }

    if (this.hoveredEntry && this.hoveredEntry !== entry) {
      this.hoveredEntry.boundsWireframe.visible = false;
    }
    this.hoveredEntry = entry;
    entry.boundsWireframe.visible = true;

    this.activeGrab = {
      entry,
      grabOffset,
      startYaw: entry.targetYaw,
      startControllerYaw: controllerYaw,
    };

    this.dropRingGroup.position.set(entry.root.position.x, entry.floorY + 0.015, entry.root.position.z);
    this.dropRingGroup.visible = true;
    this.onRequestRender?.();
    return true;
  }

  public updateGrab(raycaster: THREE.Raycaster, controllerYaw?: number): boolean {
    if (!this.activeGrab) return false;
    const { entry, grabOffset, startYaw, startControllerYaw } = this.activeGrab;
    this.dragPlane.constant = -entry.floorY;
    if (raycaster.ray.intersectPlane(this.dragPlane, this.planeHit)) {
      const nextX = THREE.MathUtils.clamp(this.planeHit.x + grabOffset.x, -4.4, 4.4);
      const nextZ = THREE.MathUtils.clamp(this.planeHit.z + grabOffset.z, -2.2, 3.6);
      entry.targetPos.set(nextX, entry.floorY, nextZ);
    }
    if (typeof controllerYaw === 'number') {
      entry.targetYaw = startYaw + (controllerYaw - startControllerYaw);
    }
    this.onRequestRender?.();
    return true;
  }

  public endGrab(): void {
    if (!this.activeGrab) return;
    this.activeGrab = null;
    this.dropRingGroup.visible = false;
    this.onRequestRender?.();
  }

  /**
   * Apply 0.85 smooth damping along constrained floor slab (constrainY: true).
   * Returns true while any prop is still settling.
   */
  public tick(dt: number): boolean {
    let moving = false;
    // Frame-rate normalized 0.85 damping factor
    const alpha = 1 - Math.pow(1 - 0.85, Math.min(dt * 60, 4));
    for (const p of this.props) {
      const distSq = p.root.position.distanceToSquared(p.targetPos);
      const yawDiff = Math.abs(p.root.rotation.y - p.targetYaw);
      if (distSq > 0.00005 || yawDiff > 0.001) {
        p.root.position.lerp(p.targetPos, alpha);
        p.root.position.y = p.floorY; // constrainY: true
        p.root.rotation.y = THREE.MathUtils.lerp(p.root.rotation.y, p.targetYaw, alpha);
        moving = true;
      } else {
        p.root.position.copy(p.targetPos);
        p.root.position.y = p.floorY;
        p.root.rotation.y = p.targetYaw;
      }
    }
    if (this.activeGrab && this.dropRingGroup.visible) {
      this.dropRingGroup.position.set(
        this.activeGrab.entry.root.position.x,
        this.activeGrab.entry.floorY + 0.015,
        this.activeGrab.entry.root.position.z
      );
    }
    return moving;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.propsGroup.clear();
    this.props.length = 0;
    this.hitToEntry.clear();
    this.hitMeshes.length = 0;
  }
}
