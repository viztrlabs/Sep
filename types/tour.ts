export interface PresenterProfile {
  name: string;
  title: string;
  phone: string;
  email: string;
  avatarUrl?: string;
}

export interface FloorRingNode {
  id: string;
  roomId: string;
  x: number;
  y: number;
  z: number;
  targetRoomId: string;
  label: string;
}

export interface MattertagPin {
  id: string;
  roomId: string;
  x: number;
  y: number;
  z: number;
  title: string;
  description: string;
  mediaUrl?: string;
  linkUrl?: string;
}

export interface SpatialMeasurement {
  id: string;
  roomId: string;
  start: [number, number, number];
  end: [number, number, number];
  distanceMeters: number;
}

export interface TourShowcasePayload {
  id: string;
  title: string;
  published: boolean;
  scenes: Array<Record<string, unknown>>;
  tourSettings?: Record<string, unknown>;
  presenter?: PresenterProfile;
  floorRings?: FloorRingNode[];
  mattertags?: MattertagPin[];
  measurements?: SpatialMeasurement[];
  updatedAt: string;
}
