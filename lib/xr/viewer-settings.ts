export interface ViewerSettings {
  exposure: number;
  ambientIntensity: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  showGrid: boolean;
  backgroundColor: string;
  fov: number;
  quality: 'low' | 'medium' | 'high';
  [key: string]: any;
}

export const DEFAULT_VIEWER_SETTINGS: ViewerSettings = {
  exposure: 1.0,
  ambientIntensity: 0.8,
  autoRotate: false,
  autoRotateSpeed: 1.0,
  showGrid: true,
  backgroundColor: '#131314',
  fov: 50,
  quality: 'high',
};
