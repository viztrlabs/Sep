export type VtedControlBarItemId =
  | 'fullscreen'
  | 'vr'
  | 'gyro'
  | 'autorotate'
  | 'floorplan'
  | 'map'
  | 'share'
  | 'sound'
  | 'info'
  | 'zoom'
  | 'thumbnails'
  | 'screenshot'
  | string;

export interface VtedControlBarItem {
  id: VtedControlBarItemId;
  label: string;
  enabled: boolean;
  order?: number;
  icon?: string;
}

export interface VtedControlBar {
  enabled?: boolean;
  position?: 'bottom' | 'top' | 'left' | 'right';
  style?: 'floating' | 'bar' | 'minimal';
  backgroundColor?: string;
  iconColor?: string;
  items?: VtedControlBarItem[];
  [key: string]: any;
}

export const VTED_CONTROL_BAR_DEFAULTS: VtedControlBarItem[] = [
  { id: 'thumbnails', label: 'Scenes', enabled: true, order: 0 },
  { id: 'floorplan', label: 'Floorplan', enabled: true, order: 1 },
  { id: 'autorotate', label: 'Auto-rotate', enabled: true, order: 2 },
  { id: 'gyro', label: 'Gyroscope', enabled: true, order: 3 },
  { id: 'vr', label: 'WebXR VR', enabled: true, order: 4 },
  { id: 'share', label: 'Share', enabled: true, order: 5 },
  { id: 'fullscreen', label: 'Fullscreen', enabled: true, order: 6 },
];

export type VtedThemePreset = 'obsidian' | 'gallery' | 'minimal' | 'architect' | 'custom' | string;

export const VTED_THEME_PRESETS: Array<{
  id: VtedThemePreset;
  name: string;
  primaryColor: string;
  backgroundColor: string;
  accentColor: string;
  textColor: string;
}> = [
  {
    id: 'obsidian',
    name: 'Obsidian Studio',
    primaryColor: '#63D7E8',
    backgroundColor: '#090d16',
    accentColor: '#38bdf8',
    textColor: '#f8fafc',
  },
  {
    id: 'gallery',
    name: 'Gallery Light',
    primaryColor: '#18181b',
    backgroundColor: '#fafafa',
    accentColor: '#0284c7',
    textColor: '#18181b',
  },
  {
    id: 'architect',
    name: 'Blueprint Dark',
    primaryColor: '#22d3ee',
    backgroundColor: '#0f172a',
    accentColor: '#818cf8',
    textColor: '#e2e8f0',
  },
  {
    id: 'minimal',
    name: 'Minimal Mono',
    primaryColor: '#ffffff',
    backgroundColor: '#111113',
    accentColor: '#a1a1aa',
    textColor: '#ffffff',
  },
];

export type VtedHotspotType =
  | 'navigation'
  | 'info'
  | 'image'
  | 'video'
  | 'audio'
  | 'link'
  | 'embed'
  | 'form'
  | 'polygon'
  | 'custom'
  | string;

export const VTED_HOTSPOT_TYPES: Array<{ id: VtedHotspotType; label: string }> = [
  { id: 'navigation', label: 'Navigation' },
  { id: 'info', label: 'Info Card' },
  { id: 'image', label: 'Image Popup' },
  { id: 'video', label: 'Video' },
  { id: 'link', label: 'External Link' },
  { id: 'embed', label: 'Embed' },
  { id: 'form', label: 'Lead Form' },
  { id: 'polygon', label: 'Polygon Area' },
];

export const VTED_HOTSPOT_ICONS: string[] = [
  'arrow-up',
  'chevron-up',
  'circle',
  'dot',
  'info',
  'eye',
  'camera',
  'video',
  'link',
  'map-pin',
  'sparkles',
];

export const VTED_DISTORTION_KEYS = ['perspective', 'tiltX', 'tiltY', 'rotateZ', 'scale'] as const;

export type VtedHotspotShape = 'circle' | 'rounded' | 'square' | 'pill' | 'diamond' | string;
export type VtedHotspotEffect = 'none' | 'pulse' | 'glow' | 'ripple' | 'bounce' | string;

export interface VtedHotspotStyle {
  icon?: string;
  shape?: VtedHotspotShape;
  effect?: VtedHotspotEffect;
  size?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  opacity?: number;
  perspective?: number;
  tiltX?: number;
  tiltY?: number;
  rotateZ?: number;
  scale?: number;
  [key: string]: any;
}

export interface VtedHotspotLabel {
  enabled?: boolean;
  showOnHover?: boolean;
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  [key: string]: any;
}

export interface VtedHotspotGlobal {
  defaultStyle?: VtedHotspotStyle;
  label?: VtedHotspotLabel;
  byType?: Record<string, VtedHotspotStyle>;
  [key: string]: any;
}

export interface VtedPointSetup {
  snapToFloor?: boolean;
  defaultPitch?: number;
  defaultScale?: number;
  [key: string]: any;
}

export interface VtedCallToAction {
  enabled?: boolean;
  label?: string;
  url?: string;
  color?: string;
  textColor?: string;
  position?: string;
  [key: string]: any;
}

export interface VtedDesign {
  theme?: VtedThemePreset;
  primaryColor?: string;
  backgroundColor?: string;
  accentColor?: string;
  textColor?: string;
  fontFamily?: string;
  borderRadius?: number;
  [key: string]: any;
}

export interface VtedFormStyle {
  backgroundColor?: string;
  textColor?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  borderRadius?: number;
  borderColor?: string;
  [key: string]: any;
}

export interface VtedPolygonStyle {
  fillColor?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidth?: number;
  hoverFillColor?: string;
  [key: string]: any;
}

export interface VtedPopupStyle {
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  borderRadius?: number;
  maxWidth?: number;
  backdropBlur?: boolean;
  [key: string]: any;
}

export interface VtedLogo {
  enabled?: boolean;
  url?: string;
  linkUrl?: string;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  width?: number;
  opacity?: number;
  [key: string]: any;
}

export interface VtedCopyright {
  enabled?: boolean;
  text?: string;
  url?: string;
  [key: string]: any;
}

export interface VtedPopupIntro {
  enabled?: boolean;
  title?: string;
  subtitle?: string;
  imageUrl?: string;
  buttonLabel?: string;
  [key: string]: any;
}

export interface VtedCollaboration {
  enabled?: boolean;
  allowComments?: boolean;
  allowLiveCursor?: boolean;
  [key: string]: any;
}

export interface VtedSystem {
  preloadAdjacent?: boolean;
  maxTextureSize?: number;
  enableWebXR?: boolean;
  [key: string]: any;
}

export interface VtedContent {
  logo?: VtedLogo;
  copyright?: VtedCopyright;
  popupIntro?: VtedPopupIntro;
  collaboration?: VtedCollaboration;
  system?: VtedSystem;
  [key: string]: any;
}

export type VtedMapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain' | 'dark' | string;

export interface VtedGoogleMap {
  enabled?: boolean;
  lat?: number;
  lng?: number;
  zoom?: number;
  mapType?: VtedMapType;
  apiKey?: string;
  markers?: Array<{ id: string; sceneId?: string; lat: number; lng: number; label?: string }>;
  [key: string]: any;
}

export interface VtedFormConfig {
  enabled?: boolean;
  title?: string;
  submitLabel?: string;
  recipientEmail?: string;
  webhookUrl?: string;
  fields?: Array<{ id: string; label: string; type: string; required?: boolean }>;
  [key: string]: any;
}

export interface VtedScript {
  id: string;
  name?: string;
  code: string;
  placement?: 'head' | 'body';
  enabled?: boolean;
}

export interface VtedSeo {
  title?: string;
  description?: string;
  ogImage?: string;
  keywords?: string[];
  noIndex?: boolean;
  [key: string]: any;
}

export interface VtedSnapshot {
  id: string;
  name?: string;
  imageUrl: string;
  sceneId?: string;
  createdAt?: string;
}

export interface VtedMarketing {
  seo?: VtedSeo;
  form?: VtedFormConfig;
  scripts?: VtedScript[];
  snapshots?: VtedSnapshot[];
  ga4MeasurementId?: string;
  gtmContainerId?: string;
  metaPixelId?: string;
  [key: string]: any;
}

export interface VtedWall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
}

export interface VtedOpening {
  id: string;
  type: 'door' | 'window' | 'arch' | string;
  wallId?: string;
  x: number;
  y: number;
  width?: number;
  rotation?: number;
}

export interface VtedRoom {
  id: string;
  name: string;
  sceneId?: string;
  polygon?: Array<{ x: number; y: number }>;
  center?: { x: number; y: number };
  areaSqm?: number;
  color?: string;
  [key: string]: any;
}

export interface VtedFloorplanAI {
  enabled?: boolean;
  rooms?: VtedRoom[];
  walls?: VtedWall[];
  openings?: VtedOpening[];
  scaleMetersPerPx?: number;
  imageUrl?: string;
  [key: string]: any;
}

export interface VtedFloorplanDisplay {
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  width?: number;
  opacity?: number;
  showRadar?: boolean;
  radarColor?: string;
  [key: string]: any;
}

export interface VtedFloorplan {
  id: string;
  name: string;
  imageUrl?: string;
  floor?: number;
  pins?: Array<{ sceneId: string; x: number; y: number; northOffset?: number }>;
  display?: VtedFloorplanDisplay;
  ai?: VtedFloorplanAI;
  [key: string]: any;
}

export interface VtedLightFilter {
  exposure?: number;
  contrast?: number;
  saturation?: number;
  temperature?: number;
  brightness?: number;
  [key: string]: any;
}

export interface VtedNadirFix {
  enabled?: boolean;
  type?: 'blur' | 'color' | 'logo' | 'patch';
  radius?: number;
  color?: string;
  logoUrl?: string;
  [key: string]: any;
}

export interface VtedSharpenFilter {
  enabled?: boolean;
  amount?: number;
  [key: string]: any;
}

export type VtedStagingMode = 'none' | 'day' | 'dusk' | 'night' | 'furnished' | 'unfurnished' | string;

export interface VtedSunLight {
  enabled?: boolean;
  azimuth?: number;
  elevation?: number;
  intensity?: number;
  color?: string;
  [key: string]: any;
}

export interface VtedViewConstraints {
  minYaw?: number;
  maxYaw?: number;
  minPitch?: number;
  maxPitch?: number;
  minFov?: number;
  maxFov?: number;
  limitYaw?: boolean;
  limitPitch?: boolean;
  [key: string]: any;
}

export interface VtedProject {
  id: string;
  name: string;
  slug?: string;
  status?: string;
  design?: VtedDesign;
  content?: VtedContent;
  controlBar?: VtedControlBar;
  cta?: VtedCallToAction;
  hotspots?: VtedHotspotGlobal;
  pointSetup?: VtedPointSetup;
  floorplans?: VtedFloorplan[];
  googleMap?: VtedGoogleMap;
  marketing?: VtedMarketing;
  formStyle?: VtedFormStyle;
  polygonStyle?: VtedPolygonStyle;
  popupStyle?: VtedPopupStyle;
  lightFilter?: VtedLightFilter;
  nadirFix?: VtedNadirFix;
  sharpenFilter?: VtedSharpenFilter;
  stagingMode?: VtedStagingMode;
  sunLight?: VtedSunLight;
  viewConstraints?: VtedViewConstraints;
  scenes?: any[];
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}
