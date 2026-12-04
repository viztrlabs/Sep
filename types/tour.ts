export interface PresenterProfile {
  name: string;
  title?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string;
}

export interface TourShowcaseScene {
  id: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  initialView?: { yaw?: number; pitch?: number; fov?: number };
}

export interface TourShowcasePayload {
  id: string;
  title: string;
  published?: boolean;
  scenes: TourShowcaseScene[];
  presenter?: PresenterProfile;
  floorRings?: Array<Record<string, any>>;
  mattertags?: Array<Record<string, any>>;
  measurements?: Array<Record<string, any>>;
  updatedAt?: string;
}
