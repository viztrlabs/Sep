export interface ViewerSettings {
  autoRotate: boolean;
  autoRotateSpeed: number;
  showHotspots: boolean;
  showFloorplan: boolean;
  showGrid: boolean;
  exposure: number;
  fov: number;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  gyroscopeEnabled: boolean;
}

export const DEFAULT_VIEWER_SETTINGS: ViewerSettings = {
  autoRotate: false,
  autoRotateSpeed: 0.4,
  showHotspots: true,
  showFloorplan: true,
  showGrid: false,
  exposure: 1.0,
  fov: 65,
  quality: 'high',
  gyroscopeEnabled: false,
};
