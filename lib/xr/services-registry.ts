export interface SpatialServiceItem {
  id: string;
  slug: string;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  runtimeFormat:
    | 'SPARK_JS_SPLAT'
    | 'THREE_PANORAMA'
    | 'WEBXR_ORBIT'
    | 'WEBAR_QR'
    | 'VR_IMMERSIVE'
    | 'CINEMA_4K';
  demoRoute: string;
  directEmbedUrl?: string;
  thumbnailUrl: string;
  features: string[];
  metrics: string;
  hardwareSupport: string[];
  industryMatch: string;
}

export const SPATIAL_SERVICES: SpatialServiceItem[] = [
  {
    id: 'vizsplat',
    slug: 'obsidian-pavilion',
    name: 'VizSplat — 3D Gaussian Splatting',
    badge: 'SparkJS 2.0 · LoD',
    tagline: 'Photorealistic radiance field capture with zero geometric mesh artifacts.',
    description:
      'Hardware-accelerated 3DGS with real-time level-of-detail tree streaming, 1.2s dyno GPU fly-in, and WebXR collider locomotion.',
    runtimeFormat: 'SPARK_JS_SPLAT',
    demoRoute: '/xr-world/vizsplat/obsidian-pavilion',
    thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
    features: [
      'SparkJS 2.0 Runtime',
      'Dyno GPU Fly-In',
      'LoD Tree Budget Scaling',
      'Collider Teleport',
    ],
    metrics: 'Sub-18MB Compressed Photorealistic Radiance Twin',
    hardwareSupport: ['Chrome / Safari', 'Meta Quest 3', 'Apple Vision Pro', 'RTX Desktop'],
    industryMatch: 'Enterprise & Hospitality Brands',
  },
  {
    id: 'virtual-tour',
    slug: 'obsidian-pavilion-tour',
    name: '360° Matterport-Style Virtual Tour',
    badge: '16K HDR · Frosted Discs',
    tagline: 'Multi-node spherical walkthrough with 650ms forward dolly transitions.',
    description:
      'Equirectangular panoramic spaces with subtle frosted ground discs, 3D Euclidean measurement ruler, real-time compass, and interactive Mattertag pins.',
    runtimeFormat: 'THREE_PANORAMA',
    demoRoute: '/virtual-tour/obsidian-pavilion-tour',
    thumbnailUrl: '/images/viztr/studio-interior.jpg',
    features: [
      'Frosted Ground Discs',
      '650ms Ease-In-Out Dolly',
      'Point-to-Point Ruler',
      'Mattertag Beacons',
    ],
    metrics: '4.4 min average session duration',
    hardwareSupport: ['Mobile iOS / Android', 'Desktop Browsers', 'Tablet Touchscreens'],
    industryMatch: 'Real Estate Developers',
  },
  {
    id: 'webxr',
    slug: 'glass-pavilion',
    name: 'WebXR In-Browser 3D Orbit',
    badge: 'Three.js / PBR Shading',
    tagline: 'Interactive orbital exploration with dynamic spectral daylight and material variations.',
    description:
      'Zero-install 3D digital twin loaded directly in-browser with physical sun study angles and custom finishes.',
    runtimeFormat: 'WEBXR_ORBIT',
    demoRoute: '/xr-world/webxr',
    thumbnailUrl: '/images/viztr/xr-webxr.jpg',
    features: [
      'PBR Roughness / Metalness',
      'Dynamic Solar Shadow Pass',
      'Surface Snapping',
      'Sub-2s Launch',
    ],
    metrics: '1.7s average mobile launch time',
    hardwareSupport: ['All Modern WebGL Browsers', 'Mobile Browsers'],
    industryMatch: 'Architects & Design Studios',
  },
  {
    id: 'webar',
    slug: 'azure-horizon',
    name: 'WebAR Tabletop & Parcel Projection',
    badge: 'Instant QR · Zero-Install',
    tagline: 'Project unbuilt architectural scale models onto physical conference tables.',
    description:
      'Instant smartphone QR scan projecting GLB / USDZ models directly into the room without native application downloads.',
    runtimeFormat: 'WEBAR_QR',
    demoRoute: '/xr-world/webar',
    thumbnailUrl: '/images/viztr/xr-webar.jpg',
    features: [
      'Instant QR Scan',
      '1:100 Scale Tabletop Projection',
      'iOS QuickLook & Android SceneViewer',
    ],
    metrics: '42% Phase 1 reservations closed via mobile AR',
    hardwareSupport: ['iPhone (Safari QuickLook)', 'Android (Chrome SceneViewer)'],
    industryMatch: 'Property Marketers & Brokers',
  },
  {
    id: 'vr',
    slug: 'alpine-timber',
    name: '1:1 Human-Scale Virtual Reality',
    badge: 'Meta Quest · Vision Pro',
    tagline: 'Full 90 FPS stereoscopic immersion for sales galleries and design sign-offs.',
    description:
      'Walk through penthouses at true 1:1 architectural scale before excavation, validating ceiling heights and sightlines.',
    runtimeFormat: 'VR_IMMERSIVE',
    demoRoute: '/xr-world/virtual-reality',
    thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
    features: ['6DoF Spatial Tracking', 'Hand Tracking Support', 'Step-Height Floor Snapping'],
    metrics: 'Cut physical mockup costs by up to 60%',
    hardwareSupport: ['Meta Quest 3 / Pro', 'Apple Vision Pro', 'HTC Vive / Valve Index'],
    industryMatch: 'Enterprise & Hospitality Brands',
  },
  {
    id: 'cinema',
    slug: 'harbor-cultural-tower',
    name: '4K 60fps Architectural Cinema',
    badge: 'Spectral Ray-Tracing',
    tagline: 'Cinematic storytelling films capturing twilight illumination and biophilic physics.',
    description:
      'Physically calibrated 8K still mastering and 4K 60fps walkthrough films for luxury marketing brochures and investor presentations.',
    runtimeFormat: 'CINEMA_4K',
    demoRoute: '/studio',
    thumbnailUrl: '/images/viztr/studio-animation.jpg',
    features: [
      'Corona / V-Ray Mastering',
      'Spectral Lighting Passes',
      '4K 60fps Motion Storytelling',
    ],
    metrics: 'Master print and broadcast ready',
    hardwareSupport: ['4K Displays', 'Sales Center LED Video Walls', 'Luxury Monograph Print'],
    industryMatch: 'Interior Designers',
  },
];
