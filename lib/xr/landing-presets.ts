import { UNIFIED_SPATIAL_NODES } from '@/lib/spatial-assets';

export type CameraPresetKey = 'hero' | 'cantilever' | 'aerial' | 'living' | 'suite';

export interface VRWaypoint {
  id: string;
  label: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  floorY: number;
  panoramaUrl: string;
}

export interface TourRoomNode {
  id: string;
  name: string;
  shortName: string;
  url: string;
  thumbnailUrl: string;
  floorX: number;
  floorY: number;
  initialYawDeg: number;
  targetId: string;
  targetLabel: string;
  secondaryTargetId: string;
  secondaryTargetLabel: string;
  infoTitle: string;
  infoDescription: string;
}

export const VR_WAYPOINTS: VRWaypoint[] = [
  ...UNIFIED_SPATIAL_NODES.map((node) => ({
    id: node.id,
    label: node.shortName,
    pos: node.vrPos,
    lookAt: node.vrLookAt,
    floorY: node.vrFloorY,
    panoramaUrl: node.panoramaUrl,
  })),
  {
    id: 'forecourt',
    label: 'Arrival Forecourt',
    pos: [0.4, 1.6, 9.6],
    lookAt: [0.4, 2.2, 0.2],
    floorY: 0.0,
    panoramaUrl: '/images/viztr/hero-pavilion.jpg',
  },
];

export const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: 'Exterior Hero', pos: [12.5, 6.2, 14.5], target: [0, 2.2, 0] },
  cantilever: { label: 'Cantilever', pos: [-10.8, 4.4, 11.2], target: [0.6, 2.5, -0.4] },
  aerial: { label: 'Twilight Aerial', pos: [14.0, 14.8, 12.2], target: [0, 1.4, 0] },
  living: { label: 'Double-Height Living', pos: [5.4, 2.8, 7.2], target: [-0.2, 2.3, -0.8] },
  suite: { label: 'Master Suite', pos: [7.8, 6.4, 6.8], target: [1.6, 5.4, -0.4] },
};

export const LANDING_TOUR_ROOMS: TourRoomNode[] = UNIFIED_SPATIAL_NODES.map((node) => ({
  id: node.id,
  name: node.name,
  shortName: node.shortName,
  url: node.panoramaUrl,
  thumbnailUrl: node.thumbnailUrl,
  floorX: node.floorX,
  floorY: node.floorY,
  initialYawDeg: node.initialYawDeg,
  targetId: node.targetId,
  targetLabel: node.targetLabel,
  secondaryTargetId: node.secondaryTargetId,
  secondaryTargetLabel: node.secondaryTargetLabel,
  infoTitle: node.infoTitle,
  infoDescription: node.infoDescription,
}));
