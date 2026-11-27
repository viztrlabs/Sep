export type VtedControlBarItemId =
  | 'zoom'
  | 'fullscreen'
  | 'autorotate'
  | 'gyroscope'
  | 'vr'
  | 'floorplan'
  | 'share'
  | 'audio'
  | 'info'
  | 'scenes'
  | string;

export interface VtedControlBarItem {
  id: VtedControlBarItemId;
  label: string;
  enabled: boolean;
  order?: number;
}

export interface VtedControlBar {
  enabled?: boolean;
  position?: 'bottom' | 'top' | 'left' | 'right';
  items: VtedControlBarItem[];
  [key: string]: any;
}

export const VTED_CONTROL_BAR_DEFAULTS: VtedControlBar = {
  enabled: true,
  position: 'bottom',
  items: [
    { id: 'scenes', label: 'Scenes', enabled: true, order: 0 },
    { id: 'floorplan', label: 'Floorplan', enabled: true, order: 1 },
    { id: 'autorotate', label: 'Auto-rotate', enabled: true, order: 2 },
    { id: 'gyroscope', label: 'Gyroscope', enabled: true, order: 3 },
    { id: 'vr', label: 'VR Mode', enabled: true, order: 4 },
    { id: 'share', label: 'Share', enabled: true, order: 5 },
    { id: 'fullscreen', label: 'Fullscreen', enabled: true, order: 6 },
  ],
};

export const VTED_DISTORTION_KEYS = ['fisheye', 'stereographic', 'littlePlanet', 'rectilinear'] as const;
export const VTED_HOTSPOT_ICONS = ['arrow', 'info', 'image', 'video', 'audio', 'link', 'pin', 'sparkles'] as const;
export const VTED_HOTSPOT_TYPES = ['scene', 'info', 'image', 'video', 'audio', 'link', 'polygon', 'custom'] as const;
export const VTED_THEME_PRESETS: VtedThemePreset[] = [
  { id: 'cyan-spark', name: 'Cyan Spark', primaryColor: '#00F0FF', backgroundColor: '#131314', textColor: '#e5e2e3' },
  { id: 'minimal-light', name: 'Minimal Light', primaryColor: '#006970', backgroundColor: '#fcf8f9', textColor: '#1c1b1c' },
  { id: 'obsidian-gold', name: 'Obsidian Gold', primaryColor: '#f59e0b', backgroundColor: '#0c0c0d', textColor: '#fafafa' },
];

export type VtedHotspotType = (typeof VTED_HOTSPOT_TYPES)[number] | string;
export type VtedHotspotShape = 'circle' | 'rounded' | 'square' | 'pill' | string;
export type VtedHotspotEffect = 'none' | 'pulse' | 'radar' | 'glow' | 'bounce' | string;
export type VtedMapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain' | string;
export type VtedLightFilter = 'none' | 'warm' | 'cool' | 'cinematic' | string;
export type VtedSharpenFilter = 'none' | 'low' | 'medium' | 'high' | string;
export type VtedStagingMode = 'original' | 'modern' | 'minimal' | 'luxury' | string;

export interface VtedThemePreset { id: string; name: string; primaryColor: string; backgroundColor: string; textColor: string; [key: string]: any; }
export interface VtedHotspotStyle { shape?: VtedHotspotShape; color?: string; size?: number; effect?: VtedHotspotEffect; [key: string]: any; }
export interface VtedHotspotLabel { enabled?: boolean; position?: string; [key: string]: any; }
export interface VtedHotspotGlobal { defaultStyle?: VtedHotspotStyle; [key: string]: any; }
export interface VtedPolygonStyle { strokeColor?: string; fillColor?: string; opacity?: number; [key: string]: any; }
export interface VtedPopupStyle { backgroundColor?: string; textColor?: string; borderRadius?: number; [key: string]: any; }
export interface VtedPopupIntro { enabled?: boolean; title?: string; description?: string; [key: string]: any; }
export interface VtedFormConfig { enabled?: boolean; fields?: any[]; [key: string]: any; }
export interface VtedFormStyle { backgroundColor?: string; accentColor?: string; [key: string]: any; }
export interface VtedCallToAction { enabled?: boolean; label?: string; url?: string; [key: string]: any; }
export interface VtedLogo { url?: string; position?: string; size?: number; [key: string]: any; }
export interface VtedCopyright { text?: string; url?: string; [key: string]: any; }
export interface VtedSeo { title?: string; description?: string; ogImage?: string; [key: string]: any; }
export interface VtedScript { head?: string; body?: string; [key: string]: any; }
export interface VtedMarketing { cta?: VtedCallToAction; form?: VtedFormConfig; seo?: VtedSeo; [key: string]: any; }
export interface VtedDesign { theme?: string; primaryColor?: string; [key: string]: any; }
export interface VtedContent { title?: string; description?: string; [key: string]: any; }
export interface VtedCollaboration { enabled?: boolean; allowComments?: boolean; [key: string]: any; }
export interface VtedGoogleMap { enabled?: boolean; lat?: number; lng?: number; zoom?: number; mapType?: VtedMapType; [key: string]: any; }
export interface VtedFloorplanDisplay { visible?: boolean; position?: string; opacity?: number; [key: string]: any; }
export interface VtedWall { id: string; start: { x: number; y: number }; end: { x: number; y: number }; thickness?: number; [key: string]: any; }
export interface VtedOpening { id: string; type: 'door' | 'window' | string; wallId?: string; position?: { x: number; y: number }; width?: number; [key: string]: any; }
export interface VtedRoom { id: string; name: string; polygon?: Array<{ x: number; y: number }>; area?: number; [key: string]: any; }
export interface VtedFloorplanAI { rooms?: VtedRoom[]; walls?: VtedWall[]; openings?: VtedOpening[]; [key: string]: any; }
export interface VtedFloorplan { id: string; name: string; imageUrl?: string; pins?: any[]; ai?: VtedFloorplanAI; [key: string]: any; }
export interface VtedNadirFix { enabled?: boolean; type?: 'logo' | 'blur' | 'color' | string; logoUrl?: string; size?: number; [key: string]: any; }
export interface VtedSunLight { enabled?: boolean; azimuth?: number; elevation?: number; intensity?: number; [key: string]: any; }
export interface VtedPointSetup { yaw?: number; pitch?: number; fov?: number; [key: string]: any; }
export interface VtedViewConstraints { top?: number; bottom?: number; left?: number; right?: number; zoomMin?: number; zoomMax?: number; mobileZoomEnabled?: boolean; [key: string]: any; }
export interface VtedSnapshot { id: string; name?: string; url?: string; createdAt?: string; [key: string]: any; }
export interface VtedSystem { version?: string; [key: string]: any; }
export interface VtedProject {
  id: string;
  name: string;
  design?: VtedDesign;
  content?: VtedContent;
  marketing?: VtedMarketing;
  controlBar?: VtedControlBar;
  floorplans?: VtedFloorplan[];
  googleMap?: VtedGoogleMap;
  [key: string]: any;
}
