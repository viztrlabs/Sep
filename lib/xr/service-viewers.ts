export type XRServiceSlug =
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'vizsplat';

export interface XRWorldPipelineDescriptor {
  slug: XRServiceSlug;
  name: string;
  headline: string;
  engine: string;
  supportedFormats: string[];
  defaultHeroImage: string;
}

export interface CanonicalExperience {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: 'published' | 'staging' | 'draft';
  published_at: string;
  serviceSlug: XRServiceSlug;
  projectName: string;
  clientName: string;
  location: string;
  heroImage: string;
  specs: {
    engine: string;
    resolution: string;
    delivery: string;
  };
  config: Record<string, any>;
}

export const XR_WORLD_PIPELINES: XRWorldPipelineDescriptor[] = [
  {
    slug: 'webxr',
    name: 'WebXR',
    headline: 'Interactive 3D architectural scenes running natively in any browser.',
    engine: 'Three.js / PlayCanvas WebGL2',
    supportedFormats: ['.glb', '.gltf'],
    defaultHeroImage: '/images/viztr/xr-webxr.jpg',
  },
  {
    slug: 'webar',
    name: 'WebAR',
    headline: 'Tabletop & 1:1 scale architectural placement via iOS QuickLook & Android AR.',
    engine: 'QuickLook USDZ + Scene Viewer',
    supportedFormats: ['.usdz', '.glb'],
    defaultHeroImage: '/images/viztr/xr-webar.jpg',
  },
  {
    slug: 'virtual-reality',
    name: 'Virtual Reality',
    headline: 'Headset-ready 1:1 stereoscopic architectural walkthroughs with teleportation.',
    engine: 'WebXR Immersive VR',
    supportedFormats: ['.glb', '.gltf'],
    defaultHeroImage: '/images/viztr/xr-vr.jpg',
  },
  {
    slug: 'virtual-tour',
    name: 'Virtual Tour',
    headline: '16K multi-resolution 360° spherical tours with floorplan radar & Mattertags.',
    engine: 'Marzipano / Three.js 360°',
    supportedFormats: ['.jpg', '.png', '.hdr'],
    defaultHeroImage: '/images/viztr/xr-virtual-tour.jpg',
  },
  {
    slug: 'vizsplat',
    name: 'VizSplat',
    headline: 'Photorealistic 3D Gaussian Splatting radiance fields streamed at 60fps.',
    engine: 'SparkJS 2.0 Gaussian Splats',
    supportedFormats: ['.spz', '.splat', '.ply'],
    defaultHeroImage: '/images/viztr/xr-vizsplat.jpg',
  },
];

export const CANONICAL_EXPERIENCES: CanonicalExperience[] = [
  {
    id: 'exp-nordic-pavilion-webxr',
    slug: 'nordic-pavilion-webxr',
    title: 'Nordic Cliffside Pavilion — Interactive WebXR',
    description: 'Explore cantilevered architectural concrete, twilight lighting, and material configurations in browser-native 3D.',
    status: 'published',
    published_at: '2026-03-18T10:00:00Z',
    serviceSlug: 'webxr',
    projectName: 'Nordic Cliffside Pavilion',
    clientName: 'Atelier Nord',
    location: 'Oslo Fjord, Norway',
    heroImage: '/images/viztr/hero-pavilion.jpg',
    specs: { engine: 'WebXR WebGL2', resolution: '60fps PBR', delivery: 'Zero-Install URL + QR' },
    config: { lightingPreset: 'golden-hour', autoRotate: true },
  },
  {
    id: 'exp-monolith-webar',
    slug: 'monolith-facade-webar',
    title: 'Azure Horizon — Tabletop WebAR',
    description: 'Project the architectural massing directly onto a conference table using iOS AR QuickLook or Android Scene Viewer.',
    status: 'published',
    published_at: '2026-03-20T12:00:00Z',
    serviceSlug: 'webar',
    projectName: 'Azure Horizon Residence',
    clientName: 'Meridian Developments',
    location: 'Dubai Marina, UAE',
    heroImage: '/images/viztr/xr-webar.jpg',
    specs: { engine: 'USDZ + GLB WebAR', resolution: '1:100 & 1:1 Scale', delivery: 'Instant Mobile QR' },
    config: { lightingPreset: 'studio', autoRotate: true },
  },
  {
    id: 'exp-alpine-vr',
    slug: 'alpine-gallery-vr',
    title: 'Alpine Gallery — 1:1 Virtual Reality',
    description: 'Stereoscopic headset walkthrough with curved teleport locomotion and calibrated daylight illumination.',
    status: 'published',
    published_at: '2026-03-21T14:00:00Z',
    serviceSlug: 'virtual-reality',
    projectName: 'Alpine Cultural Gallery',
    clientName: 'Zermatt Foundation',
    location: 'Zermatt, Switzerland',
    heroImage: '/images/viztr/xr-vr.jpg',
    specs: { engine: 'WebXR 90Hz VR', resolution: 'Stereoscopic 4K', delivery: 'Quest 3 & Vision Pro' },
    config: { lightingPreset: 'dusk', autoRotate: false },
  },
  {
    id: 'exp-solarium-tour',
    slug: 'solarium-penthouse-tour',
    title: 'Solarium Sky Penthouse — 16K Virtual Tour',
    description: 'Step through multi-node 360° panoramas with synchronized floorplan radar and architectural material tags.',
    status: 'published',
    published_at: '2026-03-22T09:30:00Z',
    serviceSlug: 'virtual-tour',
    projectName: 'Solarium Sky Penthouse',
    clientName: 'Tribeca Estates',
    location: 'New York, USA',
    heroImage: '/images/viztr/xr-virtual-tour.jpg',
    specs: { engine: '16K Spherical Engine', resolution: '16K Multi-Res', delivery: 'Browser + Iframe Embed' },
    config: {
      rooms: [
        { id: 'salon', name: 'Grand Salon', url: '/images/viztr/studio-interior.jpg' },
        { id: 'terrace', name: 'Cantilever Terrace', url: '/images/viztr/hero-pavilion.jpg' },
      ],
    },
  },
  {
    id: 'exp-heritage-vizsplat',
    slug: 'heritage-conservatory-vizsplat',
    title: 'Heritage Conservatory — VizSplat Radiance Field',
    description: 'Photorealistic 3D Gaussian Splat capture preserving glass caustics, masonry patina, and botanical foliage.',
    status: 'published',
    published_at: '2026-03-24T16:00:00Z',
    serviceSlug: 'vizsplat',
    projectName: 'Heritage Conservatory',
    clientName: 'Kengo & Partners',
    location: 'Kyoto, Japan',
    heroImage: '/images/viztr/xr-vizsplat.jpg',
    specs: { engine: 'SparkJS 2.0 Splat', resolution: 'Volumetric 60fps', delivery: 'Progressive .SPZ Stream' },
    config: { lightingPreset: 'golden-hour', autoRotate: true },
  },
];

export function normalizeXRServiceSlug(input?: string | null): XRServiceSlug {
  const s = String(input || '').trim().toLowerCase();
  if (s === 'webar' || s === 'ar') return 'webar';
  if (s === 'virtual-reality' || s === 'vr') return 'virtual-reality';
  if (s === 'virtual-tour' || s === 'tour' || s === '360-tour') return 'virtual-tour';
  if (s === 'vizsplat' || s === 'gaussian-splat' || s === 'splat' || s === 'supersplat') {
    return 'vizsplat';
  }
  return 'webxr';
}

export function isSafeAssetUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCanonicalExperienceBySlug(slug: string): CanonicalExperience | undefined {
  const clean = String(slug || '').trim().toLowerCase();
  return CANONICAL_EXPERIENCES.find((e) => e.slug === clean);
}

export function getServiceViewer(slug: string): XRWorldPipelineDescriptor {
  const normalized = normalizeXRServiceSlug(slug);
  return (
    XR_WORLD_PIPELINES.find((p) => p.slug === normalized) || XR_WORLD_PIPELINES[0]
  );
}
