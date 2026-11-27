export type EngineType = 'three' | 'playcanvas' | 'marzipano' | 'splat' | 'iwsdk' | string;
export type ToolType = 'select' | 'orbit' | 'pan' | 'measure' | 'hotspot' | 'align' | 'brush' | 'crop' | string;

export interface Vector3D {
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
  position: Vector3D;
  rotation: { x: number; y: number; z: number; w: number };
  eulerDegrees?: Vector3D;
  scale: number;
  residualErrorDeg?: number;
}

export interface AlignmentMarker {
  id: string;
  label?: string;
  panoramaYaw: number;
  panoramaPitch: number;
  worldPosition: Vector3D;
}

export interface SceneSnapshot {
  engine: EngineType;
  camera: CameraPose;
  timestamp: number;
  metadata?: Record<string, any>;
}
