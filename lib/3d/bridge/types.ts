export type EngineType = 'three' | 'playcanvas' | 'marzipano' | 'splat' | 'iwsdk' | 'iwSDK' | string;
export type ToolType =
  | 'select'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'orbit'
  | 'pan'
  | 'measure'
  | 'hotspot'
  | 'align'
  | 'brush'
  | 'crop'
  | string;

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface EulerRotation {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: Vector3D;
  target?: Vector3D;
  rotation?: { x: number; y: number; z: number; w?: number };
  yaw?: number;
  pitch?: number;
  fov?: number;
}

export interface SpatialAlignment {
  version?: number;
  position: Vector3D;
  rotation: { x: number; y: number; z: number; w: number };
  eulerDegrees?: Vector3D;
  scale: number;
  residualErrorDeg?: number;
}

export interface AlignmentMarker {
  id: string;
  label?: string;
  panoramaYaw?: number;
  panoramaPitch?: number;
  yaw?: number;
  pitch?: number;
  worldPosition?: Vector3D;
  worldPoint?: Vector3D;
}

export interface SceneEntity {
  id: string;
  name: string;
  type: string;
  position: Vector3D;
  rotation: EulerRotation;
  scale: Vector3D;
  visible: boolean;
  materialId?: string;
  metadata?: Record<string, unknown>;
}

export interface PBRMaterialData {
  id: string;
  name: string;
  color?: string;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  wireframe?: boolean;
}

export interface HotspotData {
  id: string;
  title: string;
  description?: string;
  yaw?: number;
  pitch?: number;
  position?: Vector3D;
  color?: string;
  type?: string;
}

export interface RaycastHit {
  entityId?: string;
  hotspotId?: string;
  point: Vector3D;
  distance: number;
  normal?: Vector3D;
}

export interface SceneSnapshot {
  id?: string;
  version?: number;
  name?: string;
  engine: EngineType;
  camera: CameraPose;
  environmentUrl?: string;
  entities?: SceneEntity[];
  materials?: PBRMaterialData[];
  hotspots?: HotspotData[];
  spatialAlignment?: SpatialAlignment;
  settings?: Record<string, unknown>;
  timestamp?: number;
  updatedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface SplatLodTileDescriptor {
  id: string;
  url: string;
  label?: string;
  lod: 'low' | 'high';
  center: Vector3D;
  radius: number;
}

export interface TelemetryMetrics {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  splatCount?: number;
  memoryUsageMb?: number;
  webglContextState?: 'active' | 'lost' | 'restoring';
  lodTier?: 'coarse-base' | 'refining' | 'high-res-patch';
  lodRenderScale?: number;
  lodSplatScale?: number;
  cacheHit?: boolean;
}

export interface EngineInitOptions {
  container: HTMLElement;
  canvas?: HTMLCanvasElement;
  antialias?: boolean;
  backgroundColor?: string;
  pixelRatio?: number;
  xrMode?: 'inline' | 'immersive-vr' | 'immersive-ar';
  assetPrefix?: string;
  scriptPrefix?: string;
  initialSnapshot?: SceneSnapshot;
}

export interface EngineCommand {
  type: string;
  payload?: any;
}

export interface EngineEvent {
  type: string;
  payload?: any;
}

export interface EngineAdapter {
  readonly engineType: EngineType;
  isInitialized: boolean;
  init(options: EngineInitOptions): Promise<void>;
  destroy(): void;
  resize(width: number, height: number): void;
  dispatchCommand(command: EngineCommand): Promise<boolean>;
  onEvent(handler: (event: EngineEvent) => void): () => void;
  getSceneSnapshot(): SceneSnapshot;
  loadSceneSnapshot(snapshot: SceneSnapshot): Promise<void>;
  getTelemetry(): TelemetryMetrics;
  setAlignment?(alignment: SpatialAlignment): void;
  addAlignmentMarker?(marker: AlignmentMarker): void;
  removeAlignmentMarker?(markerId: string): void;
  setAlignmentOverlayVisibility?(visible: boolean): void;
  beginAlignmentPointPick?(markerId: string): void;
  setRenderSuspended?(suspended: boolean): void;
}
