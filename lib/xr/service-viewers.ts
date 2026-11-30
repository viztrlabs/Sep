export type XRServiceSlug =
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'vizsplat';

export interface XRServiceViewerDescriptor {
  slug: XRServiceSlug;
  name: string;
  shortLabel: string;
  engine: 'iwSDK' | 'playcanvas' | 'tour' | 'splat';
  mode: 'immersive-vr' | 'immersive-ar' | 'inline' | null;
  engineLabel: string;
  supportedFormats: string[];
  headline: string;
  fallbackNote: string;
  defaultConfig: Record<string, any>;
}

export interface CanonicalExperienceRecord {
  id: string;
  slug: string;
  serviceSlug: XRServiceSlug;
  title: string;
  projectName: string;
  clientName: string;
  location: string;
  description: string;
  heroImage: string;
  status: 'published';
  published_at: string;
  specs: {
    engine: string;
    targetDevices: string;
    assetFormat: string;
    resolutionOrBudget: string;
  };
  config: Record<string, any>;
}

export const XR_WORLD_PIPELINES: XRServiceViewerDescriptor[] = [
  {
    slug: 'webxr',
    name: 'WebXR',
    shortLabel: 'WebXR',
    engine: 'iwSDK',
    mode: 'inline',
    engineLabel: 'Three.js · WebXR Spatial Runtime',
    supportedFormats: ['.glb', '.gltf', '.hdr'],
    headline: 'Interactive browser-native 3D spatial walkthrough with PBR lighting and hotspot narration.',
    fallbackNote: 'Interactive 3D orbit & walkthrough runs directly in any modern WebGL browser.',
    defaultConfig: {
      engine: 'three',
      lightingPreset: 'golden-hour',
      exposure: 1.05,
      fov: 50,
      autoRotate: true,
      enableHotspots: true,
      enableMeasureTool: true,
      navigationMode: 'orbit-and-teleport',
    },
  },
  {
    slug: 'webar',
    name: 'WebAR',
    shortLabel: 'WebAR',
    engine: 'iwSDK',
    mode: 'immersive-ar',
    engineLabel: 'WebXR Hit-Test · iOS AR Quick Look',
    supportedFormats: ['.glb', '.usdz'],
    headline: 'Surface-anchored augmented reality placement for tabletop scale models and 1:1 architectural mockups.',
    fallbackNote: 'Desktop browsers display an interactive 3D inspection stage with an instant mobile QR handoff.',
    defaultConfig: {
      engine: 'three',
      placementMode: 'floor-and-tabletop',
      defaultScale: '1:20',
      shadowIntensity: 0.75,
      allowPinchScale: true,
      iosQuickLookEnabled: true,
      exposure: 1.0,
    },
  },
  {
    slug: 'virtual-reality',
    name: 'Virtual Reality',
    shortLabel: 'VR',
    engine: 'iwSDK',
    mode: 'immersive-vr',
    engineLabel: 'WebXR 6-DoF Stereo · Comfort Locomotion',
    supportedFormats: ['.glb', '.gltf', '.ktx2'],
    headline: 'Full-scale 6-DoF headset walkthrough calibrated for Meta Quest, Apple Vision Pro, and PCVR.',
    fallbackNote: 'When opened outside a VR headset, falls back to first-person interactive 3D preview + headset QR launch.',
    defaultConfig: {
      engine: 'three',
      comfortVignette: true,
      snapTurnDegrees: 45,
      locomotion: 'teleport-arc',
      targetRefreshRate: 90,
      spatialAudio: true,
      floorHeightMeters: 0,
    },
  },
  {
    slug: 'virtual-tour',
    name: 'Virtual Tour',
    shortLabel: 'Tour',
    engine: 'tour',
    mode: null,
    engineLabel: 'Three.js SPHR · 360° Equirectangular Engine',
    supportedFormats: ['.jpg (8K 360°)', '.webp', 'Pano2VR Folder'],
    headline: 'Multi-room 360° equirectangular architectural tour with spatial hotspots, floorplan radar, and guided camera.',
    fallbackNote: 'Runs natively across desktop, tablet, mobile, and headset browsers with zero plugins.',
    defaultConfig: {
      engine: 'marzipano',
      autoRotate: true,
      autoRotateSpeed: 0.35,
      initialFov: 85,
      showFloorplanRadar: true,
      tour: {
        mode: 'marzipano',
        rooms: [
          {
            id: 'atrium-entry',
            name: 'Grand Limestone Atrium',
            panorama: '/images/viztr/service-virtual-tour.jpg',
            initialViewParameters: { yaw: 0, pitch: 0 },
          },
          {
            id: 'sky-lounge',
            name: 'Cantilevered Sky Terrace',
            panorama: '/images/viztr/portfolio-villa.jpg',
            initialViewParameters: { yaw: 0.4, pitch: -0.05 },
          },
        ],
      },
    },
  },
  {
    slug: 'vizsplat',
    name: 'VizSplat',
    shortLabel: 'VizSplat',
    engine: 'splat',
    mode: null,
    engineLabel: '3D Gaussian Splatting · Spark / WebGL2',
    supportedFormats: ['.splat', '.ply', '.spz'],
    headline: 'Photorealistic neural radiance capture streamed as real-time 3D Gaussian Splats in the browser.',
    fallbackNote: 'Streams progressive radiance geometry on WebGL2 devices with graceful 3D proxy fallback.',
    defaultConfig: {
      engine: 'splat',
      sphericalHarmonicsDegree: 2,
      splatBudget: 1200000,
      antialiased: true,
      depthSorting: 'gpu-radix',
      cameraDamping: 0.08,
    },
  },
];

const PIPELINE_MAP: Record<string, XRServiceViewerDescriptor> = Object.fromEntries(
  XR_WORLD_PIPELINES.flatMap((p) => {
    const entries: Array<[string, XRServiceViewerDescriptor]> = [[p.slug, p]];
    if (p.slug === 'vizsplat') {
      entries.push(['gaussian-splat', p], ['supersplat', p]);
    }
    return entries;
  })
);

export function normalizeXRServiceSlug(slug?: string | null): XRServiceSlug {
  const raw = String(slug || '').toLowerCase().trim();
  if (raw === 'gaussian-splat' || raw === 'supersplat' || raw === 'vizsplat') return 'vizsplat';
  if (raw === 'webar' || raw === 'ar') return 'webar';
  if (raw === 'virtual-reality' || raw === 'vr') return 'virtual-reality';
  if (raw === 'virtual-tour' || raw === 'tour' || raw === 'vt') return 'virtual-tour';
  return 'webxr';
}

export function getServiceViewer(slug?: string | null): XRServiceViewerDescriptor | null {
  if (!slug) return null;
  const key = String(slug).toLowerCase().trim();
  return PIPELINE_MAP[key] || null;
}

export function isSafeAssetUrl(url: unknown): boolean {
  if (typeof url !== 'string' || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

export const CANONICAL_EXPERIENCES: CanonicalExperienceRecord[] = [
  {
    id: 'exp-nordic-webxr',
    slug: 'nordic-pavilion-webxr',
    serviceSlug: 'webxr',
    title: 'Nordic Cliffside Pavilion — Interactive WebXR',
    projectName: 'Nordic Cliffside Pavilion',
    clientName: 'Nordic Monolith Architects',
    location: 'Oslo Fjord, Norway',
    description:
      'Browser-native PBR architectural model with interactive lighting presets, material inspection, and desktop-to-headset WebXR transition.',
    heroImage: '/images/viztr/service-webxr.jpg',
    status: 'published',
    published_at: '2026-11-20T10:00:00.000Z',
    specs: {
      engine: 'Three.js / WebXR',
      targetDevices: 'Desktop, Mobile, Quest 3, Vision Pro',
      assetFormat: 'Draco GLB + ACES Filmic PBR',
      resolutionOrBudget: '48K Triangles · 60 FPS',
    },
    config: {
      serviceSlug: 'webxr',
      lightingPreset: 'golden-hour',
      exposure: 1.08,
      fov: 48,
      autoRotate: true,
      enableHotspots: true,
      hotspots: [
        { id: 'hs-facade', label: 'Cantilevered Limestone Facade', note: 'Honed Jura stone panels over post-tensioned slab.' },
        { id: 'hs-glazing', label: 'Triple-Glazed Acoustic Curtain Wall', note: 'Low-iron frameless glass with bronze mullions.' },
        { id: 'hs-pool', label: 'Infinity Reflection Basin', note: 'Heated basalt edge mirroring coastal dusk light.' },
      ],
    },
  },
  {
    id: 'exp-monolith-webar',
    slug: 'monolith-facade-webar',
    serviceSlug: 'webar',
    title: 'Monolith Cultural Tower — Scale WebAR',
    projectName: 'Monolith Cultural Tower',
    clientName: 'Apex Spatial Group',
    location: 'London, UK',
    description:
      'Surface-anchored WebAR tabletop and 1:1 site placement model with instant mobile QR handoff and iOS AR Quick Look support.',
    heroImage: '/images/viztr/service-webar.jpg',
    status: 'published',
    published_at: '2026-11-21T14:30:00.000Z',
    specs: {
      engine: 'WebXR Hit-Test / AR Quick Look',
      targetDevices: 'iOS Safari, Android Chrome, Desktop Preview',
      assetFormat: 'GLB + USDZ Dual Package',
      resolutionOrBudget: '1:20 Tabletop & 1:1 Scale',
    },
    config: {
      serviceSlug: 'webar',
      placementMode: 'floor-and-tabletop',
      defaultScale: '1:20',
      shadowIntensity: 0.78,
      allowPinchScale: true,
      iosQuickLookEnabled: true,
      hotspots: [
        { id: 'ar-anchor', label: 'Plane Anchor Origin', note: 'Automatic horizontal table/floor plane detection.' },
        { id: 'ar-scale', label: 'Dynamic Architectural Scale', note: 'Switch seamlessly between 1:50 massing and 1:1 detail.' },
      ],
    },
  },
  {
    id: 'exp-zenith-vr',
    slug: 'zenith-penthouse-vr',
    serviceSlug: 'virtual-reality',
    title: 'Zenith Sky Penthouse — 6-DoF Virtual Reality',
    projectName: 'Zenith Sky Penthouse',
    clientName: 'Vance Luxury Developments',
    location: 'Dubai Marina, UAE',
    description:
      'Full-scale immersive VR penthouse review tuned with comfort vignette, 45° snap-turn teleportation, and physically calibrated twilight illumination.',
    heroImage: '/images/viztr/service-vr.jpg',
    status: 'published',
    published_at: '2026-11-22T09:15:00.000Z',
    specs: {
      engine: 'WebXR 6-DoF Stereo',
      targetDevices: 'Meta Quest 3, Vision Pro, PCVR, Desktop Fallback',
      assetFormat: 'KTX2 Compressed PBR Scene',
      resolutionOrBudget: '90 Hz Target · Comfort Locomotion',
    },
    config: {
      serviceSlug: 'virtual-reality',
      comfortVignette: true,
      snapTurnDegrees: 45,
      locomotion: 'teleport-arc',
      targetRefreshRate: 90,
      spatialAudio: true,
      hotspots: [
        { id: 'vr-living', label: 'Double-Height Salon', note: '6.4m clear ceiling height with fluted travertine hearth.' },
        { id: 'vr-terrace', label: 'West Sunset Terrace', note: 'Calibrated solar azimuth for 18:15 coastal twilight.' },
      ],
    },
  },
  {
    id: 'exp-atrium-tour',
    slug: 'atrium-360-virtual-tour',
    serviceSlug: 'virtual-tour',
    title: 'Atrium Residences — 8K 360° Virtual Tour',
    projectName: 'Atrium Residences',
    clientName: 'Meridian Architecture',
    location: 'Singapore',
    description:
      'Multi-scene 360° panoramic walkthrough connecting lobby, residence salon, and landscaped sky deck with interactive camera navigation.',
    heroImage: '/images/viztr/service-virtual-tour.jpg',
    status: 'published',
    published_at: '2026-11-23T11:45:00.000Z',
    specs: {
      engine: '360° Spherical Panorama',
      targetDevices: 'All Browsers, Tablets, Mobile & VR',
      assetFormat: '8K Equirectangular Multi-Node',
      resolutionOrBudget: '3 Linked Scenes · 85° FOV',
    },
    config: {
      serviceSlug: 'virtual-tour',
      autoRotate: true,
      initialFov: 85,
      tour: {
        mode: 'marzipano',
        rooms: [
          {
            id: 'atrium-lobby',
            name: 'Grand Travertine Atrium',
            panorama: '/images/viztr/service-virtual-tour.jpg',
            caption: 'Main arrival pavilion with skylight atrium and water courtyard.',
          },
          {
            id: 'residence-salon',
            name: 'Signature Living Salon',
            panorama: '/images/viztr/service-still-renders.jpg',
            caption: 'Open-plan living terrace looking across the coastal promenade.',
          },
          {
            id: 'sky-pavilion',
            name: 'Twilight Roof Pavilion',
            panorama: '/images/viztr/portfolio-villa.jpg',
            caption: 'Private rooftop infinity pool and architectural lounge.',
          },
        ],
      },
    },
  },
  {
    id: 'exp-heritage-vizsplat',
    slug: 'heritage-courtyard-vizsplat',
    serviceSlug: 'vizsplat',
    title: 'Heritage Courtyard — 3D Gaussian VizSplat',
    projectName: 'Kengo Heritage Courtyard',
    clientName: 'Kengo Studio Partners',
    location: 'Kyoto, Japan',
    description:
      'High-fidelity 3D Gaussian Splat reconstruction preserving weathered cedar grain, moss acoustics, and subtle ambient light reflections in real time.',
    heroImage: '/images/viztr/service-vizsplat.jpg',
    status: 'published',
    published_at: '2026-11-24T16:20:00.000Z',
    specs: {
      engine: '3D Gaussian Splatting (WebGL2)',
      targetDevices: 'Desktop, Mobile WebGL2, Spatial Browsers',
      assetFormat: 'Compressed .SPZ / .SPLAT',
      resolutionOrBudget: '1.2M Splats · SH Degree 2',
    },
    config: {
      serviceSlug: 'vizsplat',
      sphericalHarmonicsDegree: 2,
      splatBudget: 1200000,
      antialiased: true,
      depthSorting: 'gpu-radix',
      hotspots: [
        { id: 'sp-timber', label: 'Charred Cedar Joinery', note: 'Sub-millimeter photogrammetry + Gaussian radiance capture.' },
        { id: 'sp-garden', label: 'Courtyard Stone & Moss', note: 'View-dependent specular sheen captured via SH degree 2.' },
      ],
    },
  },
];

export function getCanonicalExperienceBySlug(slug: string): CanonicalExperienceRecord | null {
  const key = String(slug || '').toLowerCase().trim();
  return CANONICAL_EXPERIENCES.find((e) => e.slug === key) || null;
}
