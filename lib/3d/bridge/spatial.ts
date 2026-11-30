import type { AlignmentMarker, SpatialAlignment, Vector3D } from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const IDENTITY_ALIGNMENT: SpatialAlignment = {
  version: 1,
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  eulerDegrees: { x: 0, y: 0, z: 0 },
  scale: 1,
  residualErrorDeg: 0,
};

function rotateByQuaternion(
  v: Vector3D,
  q: { x: number; y: number; z: number; w: number },
): Vector3D {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  const ix = qw * v.x + qy * v.z - qz * v.y;
  const iy = qw * v.y + qz * v.x - qx * v.z;
  const iz = qw * v.z + qx * v.y - qy * v.x;
  const iw = -qx * v.x - qy * v.y - qz * v.z;
  return {
    x: ix * qw + iw * -qx + iy * -qz - iz * -qy,
    y: iy * qw + iw * -qy + iz * -qx - ix * -qz,
    z: iz * qw + iw * -qz + ix * -qy - iy * -qx,
  };
}

function normalizeVector(v: Vector3D): Vector3D {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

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

export function yawPitchToDirection(yawDeg: number, pitchDeg: number): Vector3D {
  const yaw = yawDeg * DEG_TO_RAD;
  const pitch = pitchDeg * DEG_TO_RAD;
  const cosP = Math.cos(pitch);
  return {
    x: Math.sin(yaw) * cosP,
    y: Math.sin(pitch),
    z: Math.cos(yaw) * cosP,
  };
}

export function directionToYawPitch(dir: Vector3D): { yaw: number; pitch: number } {
  const n = normalizeVector(dir);
  return {
    yaw: Math.atan2(n.x, n.z) * RAD_TO_DEG,
    pitch: Math.asin(Math.max(-1, Math.min(1, n.y))) * RAD_TO_DEG,
  };
}

export function panoramaDirectionToWorld(
  direction: Vector3D,
  alignment: SpatialAlignment = IDENTITY_ALIGNMENT,
): Vector3D {
  return normalizeVector(rotateByQuaternion(direction, alignment.rotation));
}

export function worldDirectionToPanorama(
  direction: Vector3D,
  alignment: SpatialAlignment = IDENTITY_ALIGNMENT,
): Vector3D {
  const inv = {
    x: -alignment.rotation.x,
    y: -alignment.rotation.y,
    z: -alignment.rotation.z,
    w: alignment.rotation.w,
  };
  return normalizeVector(rotateByQuaternion(direction, inv));
}

export function panoramaToWorld(
  local: Vector3D,
  alignment: SpatialAlignment = IDENTITY_ALIGNMENT,
): Vector3D {
  const scale = alignment.scale || 1;
  const scaled: Vector3D = {
    x: local.x * scale,
    y: local.y * scale,
    z: local.z * scale,
  };
  const rotated = rotateByQuaternion(scaled, alignment.rotation);
  return {
    x: rotated.x + alignment.position.x,
    y: rotated.y + alignment.position.y,
    z: rotated.z + alignment.position.z,
  };
}

export function worldToPanorama(
  world: Vector3D,
  alignment: SpatialAlignment = IDENTITY_ALIGNMENT,
): Vector3D {
  const scale = alignment.scale || 1;
  const translated: Vector3D = {
    x: world.x - alignment.position.x,
    y: world.y - alignment.position.y,
    z: world.z - alignment.position.z,
  };
  const inv = {
    x: -alignment.rotation.x,
    y: -alignment.rotation.y,
    z: -alignment.rotation.z,
    w: alignment.rotation.w,
  };
  const rotated = rotateByQuaternion(translated, inv);
  return {
    x: rotated.x / scale,
    y: rotated.y / scale,
    z: rotated.z / scale,
  };
}

export function computePoseFromCorrespondences(_markers: AlignmentMarker[]): SpatialAlignment {
  return { ...IDENTITY_ALIGNMENT };
}

export function alignmentResidualAngularError(_markers: AlignmentMarker[], _alignment?: SpatialAlignment): number {
  return 0;
}
