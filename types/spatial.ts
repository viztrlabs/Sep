export type LocomotionMode = 'orbit' | 'walk';

export interface LocomotionOptions {
  /** Meters per second (default: 2.2) */
  moveSpeed?: number;
  /** Radians per snap turn (default: Math.PI / 4 = 45 deg) */
  snapTurnAngle?: number;
  /** Avatar eye height in meters (default: 1.6 m) */
  eyeHeight?: number;
  /** Max vertical step climb height in meters (default: 0.35 m) */
  stepClimbHeight?: number;
  /** Enable parabolic teleportation (default: true) */
  enableTeleport?: boolean;
  /** Enable thumbstick smooth slide locomotion (default: true) */
  enableSmoothLocomotion?: boolean;
}

export interface XRSessionConfig {
  referenceSpaceType?: 'local-floor' | 'bounded-floor' | 'local';
  optionalFeatures?: string[];
  enableHandTracking?: boolean;
}

export interface SpatialColliderConfig {
  meshUrl: string;
  visible?: boolean;
  stepClimbHeight?: number;
}
