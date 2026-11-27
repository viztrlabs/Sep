import type { AlignmentMarker, SpatialAlignment, Vector3D } from './types';

export const IDENTITY_ALIGNMENT: SpatialAlignment = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  eulerDegrees: { x: 0, y: 0, z: 0 },
  scale: 1,
  residualErrorDeg: 0,
};

export function eulerDegreesToQuaternion(xDeg = 0, yDeg = 0, zDeg = 0) {
  const rx = (xDeg * Math.PI) / 360;
  const ry = (yDeg * Math.PI) / 360;
  const rz = (zDeg * Math.PI) / 360;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return {
    x: sx * cy * cz + cx * sy * sz,
    y: cx * sy * cz - sx * cy * sz,
    z: cx * cy * sz + sx * sy * cz,
    w: cx * cy * cz - sx * sy * sz,
  };
}

export function yawPitchToDirection(yaw: number, pitch: number): Vector3D {
  const cosP = Math.cos(pitch);
  return {
    x: Math.sin(yaw) * cosP,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosP,
  };
}

export function panoramaDirectionToWorld(yaw: number, pitch: number, _alignment?: SpatialAlignment): Vector3D {
  return yawPitchToDirection(yaw, pitch);
}

export function worldDirectionToPanorama(dir: Vector3D, _alignment?: SpatialAlignment): { yaw: number; pitch: number } {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const nx = dir.x / len;
  const ny = dir.y / len;
  const nz = dir.z / len;
  return {
    yaw: Math.atan2(nx, -nz),
    pitch: Math.asin(Math.max(-1, Math.min(1, ny))),
  };
}

export function computePoseFromCorrespondences(_markers: AlignmentMarker[]): SpatialAlignment {
  return { ...IDENTITY_ALIGNMENT };
}

export function alignmentResidualAngularError(_markers: AlignmentMarker[], _alignment?: SpatialAlignment): number {
  return 0;
}
