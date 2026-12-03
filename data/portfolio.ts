export type CanonicalServiceId =
  | 'still-renders'
  | 'walkthrough-animation'
  | 'webxr'
  | 'webar'
  | 'virtual-reality'
  | 'virtual-tour'
  | 'vizsplat';

export interface PortfolioProject {
  id: string;
  title: string;
  slug: string;
  division: 'studio' | 'xr-world';
  serviceId: CanonicalServiceId;
  secondaryServiceIds?: CanonicalServiceId[];
  featuredImage: string;
  galleryImages: string[];
  video?: string;
  panorama?: string;
  model3d?: string;
  category: 'exterior' | 'interior' | 'animation' | 'walkthrough' | 'xr' | '360' | 'vizsplat';
  categoryLabel: string;
  tags: string[];
  client: string;
  clientName?: string;
  architect: string;
  location: string;
  shortDescription: string;
  longDescription: string;
  challenge: string;
  solution: string;
  services: string[];
  deliverables: string[];
  featured: boolean;
  year: string;
  area: string;
  impactMetric: string;
}

export const portfolioProjects: PortfolioProject[] = [
  {
    id: 'nordic-monolith',
    title: 'Nordic Cliffside Pavilion',
    slug: 'nordic-cliffside-pavilion',
    division: 'studio',
    serviceId: 'still-renders',
    featuredImage: '/images/viztr/hero-pavilion.jpg',
    galleryImages: [
      '/images/viztr/hero-pavilion.jpg',
      '/images/viztr/studio-exterior.jpg',
      '/images/viztr/studio-interior.jpg',
    ],
    category: 'exterior',
    categoryLabel: 'Still Renders · Exterior',
    tags: ['Exterior Render', 'Board-Formed Concrete', 'Blue Hour', 'Coastal Villa'],
    client: 'Fjordline Estates',
    clientName: 'Fjordline Estates',
    architect: 'Nordic Atelier Oslo',
    location: 'Oslo Fjord, Norway',
    shortDescription:
      'Monolithic board-formed concrete and glass pavilion cantilevered above the glacial coast at twilight.',
    longDescription:
      'Crafted with physically calibrated twilight HDRI illumination, water reflection accuracy, and warm recessed interior fixtures to anchor an international private residence pre-sale campaign.',
    challenge:
      'Balancing deep Nordic blue-hour twilight against warm interior lounge radiance while preserving authentic board-formed concrete micro-texture.',
    solution:
      'Calibrated multi-pass spectral lighting with measured IES interior fixtures and physically accurate dark infinity-pool specular shaders.',
    services: ['Still Renders', 'Exterior & Twilight Study'],
    deliverables: ['6x 8K Master Stills', 'Day & Twilight Editions', 'Print Monograph Plates'],
    featured: true,
    year: '2026',
    area: '740 m²',
    impactMetric: '100% pre-sold within 6 weeks of launch',
  },
  {
    id: 'solarium-penthouse',
    title: 'Solarium Travertine Penthouse',
    slug: 'solarium-travertine-penthouse',
    division: 'studio',
    serviceId: 'still-renders',
    featuredImage: '/images/viztr/studio-interior.jpg',
    galleryImages: [
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-walkthrough.jpg',
      '/images/viztr/hero-pavilion.jpg',
    ],
    category: 'interior',
    categoryLabel: 'Still Renders · Interior',
    tags: ['Interior Render', 'Fluted Travertine', 'Double-Height Salon', 'Bespoke FF&E'],
    client: 'Vanguard Residences',
    clientName: 'Vanguard Residences',
    architect: 'Atelier Mercer NY',
    location: 'Tribeca, New York',
    shortDescription:
      'Double-height urban penthouse featuring fluted travertine walls, walnut millwork, and afternoon sun studies.',
    longDescription:
      'Photorealistic interior staging capturing low-angle golden hour shadows across wide oak planks, custom bouclé upholstery, and sculptural mezzanine steelwork.',
    challenge:
      'Communicating natural stone depth and warm timber acoustic richness across a soaring 7-meter double-height living volume.',
    solution:
      'Authored procedural travertine fluting displacement and directional solar bounce lighting verified against physical sample boards.',
    services: ['Still Renders', 'Interior Material Vignettes'],
    deliverables: ['8x 8K Interior Perspectives', 'Finish Option Swaps', 'Sales Gallery Prints'],
    featured: true,
    year: '2026',
    area: '520 m²',
    impactMetric: 'Approved on first interior design board review',
  },
  {
    id: 'cantilever-pine-villa',
    title: 'Coastal Limestone Villa',
    slug: 'coastal-limestone-villa',
    division: 'studio',
    serviceId: 'still-renders',
    featuredImage: '/images/viztr/studio-exterior.jpg',
    galleryImages: [
      '/images/viztr/studio-exterior.jpg',
      '/images/viztr/hero-pavilion.jpg',
      '/images/viztr/studio-walkthrough.jpg',
    ],
    category: 'exterior',
    categoryLabel: 'Still Renders · Exterior',
    tags: ['Exterior Render', 'Cantilevered Stone', 'Golden Hour', 'Landscape Integration'],
    client: 'Carmel Coastal Holdings',
    clientName: 'Carmel Coastal Holdings',
    architect: 'Kestrel Architecture',
    location: 'Big Sur, California',
    shortDescription:
      'Sculptural cantilevered limestone residence framed by coastal pines and a stepped reflection courtyard.',
    longDescription:
      'Exterior architectural monograph series highlighting chiseled natural stone masonry, bronze glazing mullions, and native drought-tolerant courtyard gardens.',
    challenge:
      'Integrating dense coastal pine canopy dappled shadows realistically across split-face limestone facades.',
    solution:
      'Built custom botanical pine geometry and calibrated late-afternoon coastal sun elevation for crisp organic shadow play.',
    services: ['Still Renders', 'Landscape Staging'],
    deliverables: ['5x 8K Hero Views', 'Planning Approval Set', 'Digital Press Kit'],
    featured: true,
    year: '2026',
    area: '610 m²',
    impactMetric: 'Fast-tracked coastal design review in 14 days',
  },
  {
    id: 'harbor-beacon-film',
    title: 'Harbor Cultural Tower Film',
    slug: 'harbor-cultural-tower-film',
    division: 'studio',
    serviceId: 'walkthrough-animation',
    secondaryServiceIds: ['still-renders'],
    featuredImage: '/images/viztr/studio-animation.jpg',
    galleryImages: [
      '/images/viztr/studio-animation.jpg',
      '/images/viztr/hero-pavilion.jpg',
      '/images/viztr/xr-webxr.jpg',
    ],
    category: 'animation',
    categoryLabel: 'Walkthrough & Animation',
    tags: ['4K 60fps Film', 'Architectural Animation', 'Waterfront Tower', 'Twilight Reveal'],
    client: 'Pacific Waterfront Development',
    clientName: 'Pacific Waterfront Development',
    architect: 'Sora Urban Partners',
    location: 'Vancouver, Canada',
    shortDescription:
      '90-second cinema-grade twilight architectural film celebrating a sculpted glass waterfront cultural tower.',
    longDescription:
      'Directed from storyboard through color grade, revealing the promenade nightlife, warm interior glass lantern glow, and dynamic harbor water reflections.',
    challenge:
      'Maintaining fluid 60fps cinematic motion across thousands of animated pedestrian silhouettes, harbor vessels, and glass reflections.',
    solution:
      'Layered physically simulated water passes with ACES cinema grading and bespoke orchestral sound design.',
    services: ['Architectural Walkthrough & Animation', 'Still Renders'],
    deliverables: ['90s 4K Master Film', '30s Investor Cutdown', '12x 8K Keyframe Stills'],
    featured: true,
    year: '2026',
    area: '38,500 m²',
    impactMetric: 'Presented to 400+ institutional stakeholders',
  },
  {
    id: 'atrium-courtyard-walkthrough',
    title: 'Limestone Atrium Walkthrough',
    slug: 'limestone-atrium-walkthrough',
    division: 'studio',
    serviceId: 'walkthrough-animation',
    secondaryServiceIds: ['still-renders'],
    featuredImage: '/images/viztr/studio-walkthrough.jpg',
    galleryImages: [
      '/images/viztr/studio-walkthrough.jpg',
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    category: 'walkthrough',
    categoryLabel: 'Walkthrough & Animation',
    tags: ['Architectural Walkthrough', 'Eye-Level Motion', 'Zen Courtyard', 'Daylight Study'],
    client: 'Kyoto Living Residences',
    clientName: 'Kyoto Living Residences',
    architect: 'Takahashi Spatial Studio',
    location: 'Kyoto, Japan',
    shortDescription:
      'Continuous eye-level architectural walkthrough flowing from a double-height limestone atrium into a maple garden.',
    longDescription:
      'Choreographed steadicam progression highlighting cantilevered timber-and-steel stair detailing, louvered skylight illumination, and tranquil garden sightlines.',
    challenge:
      'Preserving crisp interior-to-exterior exposure transitions as the camera glides from shaded stone corridors toward bright garden foliage.',
    solution:
      'Automated physical camera exposure curves paired with subtle acoustic ambience for natural human-scale immersion.',
    services: ['Architectural Walkthrough & Animation', 'Still Renders'],
    deliverables: ['4K Continuous Walkthrough', 'Room Chapter Clips', 'Web Streaming Masters'],
    featured: false,
    year: '2026',
    area: '480 m²',
    impactMetric: '3.2x longer listing engagement online',
  },
  {
    id: 'apex-pavilion-webxr',
    title: 'Glass Pavilion Interactive WebXR',
    slug: 'glass-pavilion-webxr',
    division: 'xr-world',
    serviceId: 'webxr',
    secondaryServiceIds: ['webar'],
    featuredImage: '/images/viztr/xr-webxr.jpg',
    galleryImages: [
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/xr-webar.jpg',
      '/images/viztr/xr-vr.jpg',
    ],
    model3d: 'glb-apex-pavilion',
    category: 'xr',
    categoryLabel: 'WebXR · WebAR',
    tags: ['Three.js & IWSDK', 'WebXR', 'WebAR', 'Zero-Install 3D', 'AR QuickLook'],
    client: 'Helix Cultural Foundation',
    clientName: 'Helix Cultural Foundation',
    architect: 'Mori & Associates',
    location: 'Tokyo, Japan',
    shortDescription:
      'Zero-install interactive 3D digital twin paired with conference-table AR scale projection.',
    longDescription:
      'Engineered for sub-2-second browser loading with Draco-compressed geometry, real-time elevation markers, and instant mobile QR WebAR launch.',
    challenge:
      'Delivering crisp faceted glass structural detail inside a lightweight mobile-ready browser bundle without app downloads.',
    solution:
      'Baked physically based ambient occlusion and reflection probes into a compact Three.js & IWSDK WebGL2/WebXR scene paired with dual GLB/USDZ AR exports.',
    services: ['WebXR', 'WebAR'],
    deliverables: ['Branded /experience URL', 'Interactive 3D & AR QR Kit', 'Embeddable Showroom Frame'],
    featured: true,
    year: '2026',
    area: '14,200 m²',
    impactMetric: '1.7s average mobile launch time globally',
  },
  {
    id: 'azure-horizon-tabletop-ar',
    title: 'Azure Horizon Residence AR',
    slug: 'azure-horizon-residence-ar',
    division: 'xr-world',
    serviceId: 'webar',
    secondaryServiceIds: ['webxr'],
    featuredImage: '/images/viztr/xr-webar.jpg',
    galleryImages: [
      '/images/viztr/xr-webar.jpg',
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    model3d: 'glb-azure-horizon',
    category: 'xr',
    categoryLabel: 'Tabletop AR',
    tags: ['Tabletop AR', 'Instant QR', 'Solar Study', '1:50 Scale'],
    client: 'Azure Horizon Developments',
    clientName: 'Azure Horizon Developments',
    architect: 'Atelier Mirage',
    location: 'Dubai, UAE',
    shortDescription:
      'True-to-scale interactive tabletop architectural projection with instant smartphone QR launch and real-time solar study toggling.',
    longDescription:
      'Engineered for VIP sales galleries and investor boardrooms, allowing buyers to place the residence at 1:50 tabletop scale or 1:1 site scale directly from a smartphone camera.',
    challenge:
      'Delivering crisp facade materiality and real-time solar angle toggles over mobile browsers with zero app installation.',
    solution:
      'Paired instant QR mobile launch with lightweight surface-anchored projection and interactive daylight presets.',
    services: ['Tabletop AR', 'WebXR'],
    deliverables: ['Instant Mobile QR Kit', '1:50 Tabletop AR Experience', 'Solar Study Presets'],
    featured: false,
    year: '2026',
    area: '11,800 m²',
    impactMetric: '42% Phase 1 reservations closed via mobile AR',
  },
  {
    id: 'alpine-gallery-vr',
    title: 'Alpine Timber Gallery VR',
    slug: 'alpine-timber-gallery-vr',
    division: 'xr-world',
    serviceId: 'virtual-reality',
    secondaryServiceIds: ['webxr'],
    featuredImage: '/images/viztr/xr-vr.jpg',
    galleryImages: [
      '/images/viztr/xr-vr.jpg',
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/studio-walkthrough.jpg',
    ],
    model3d: 'vr-alpine-gallery',
    category: 'xr',
    categoryLabel: 'Virtual Reality',
    tags: ['Virtual Reality', 'WebXR VR', '90 FPS Baked Light', 'Quest & Vision Pro'],
    client: 'Graubünden Art Trust',
    clientName: 'Graubünden Art Trust',
    architect: 'Alpen Werkraum',
    location: 'Engadin, Switzerland',
    shortDescription:
      '1:1 human-scale WebXR VR gallery cantilevered over alpine valleys for headset design validation.',
    longDescription:
      'Allows curators and patrons to walk monumental timber-truss exhibition halls at true scale in standalone headsets or via guided desktop fallback.',
    challenge:
      'Sustaining locked 90 FPS stereoscopic comfort on standalone VR headsets while keeping panoramic alpine vista depth sharp.',
    solution:
      'Combined lightmap atlasing, calibrated teleportation zones, and stereoscopic panoramic environment backdrops.',
    services: ['Virtual Reality', 'WebXR'],
    deliverables: ['Headset WebXR VR Link', 'Curated Teleport Waypoints', 'Desktop Fallback Walkthrough'],
    featured: false,
    year: '2026',
    area: '2,400 m²',
    impactMetric: 'Cut physical mockup costs by 60%',
  },
  {
    id: 'mediterranean-vaults-tour',
    title: 'Vaulted Limestone Resort 360° Tour',
    slug: 'vaulted-limestone-resort-tour',
    division: 'xr-world',
    serviceId: 'virtual-tour',
    secondaryServiceIds: ['still-renders'],
    featuredImage: '/images/viztr/xr-virtual-tour.jpg',
    galleryImages: [
      '/images/viztr/xr-virtual-tour.jpg',
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    panorama: '/images/viztr/xr-virtual-tour.jpg',
    category: '360',
    categoryLabel: 'Virtual Tour',
    tags: ['Virtual Tour', 'Marzipano', '16K Tiled 360°', 'Interactive Floorplan'],
    client: 'Solara Hospitality Group',
    clientName: 'Solara Hospitality Group',
    architect: 'Atelier Palma',
    location: 'Mallorca, Spain',
    shortDescription:
      '14-node multi-resolution 360° virtual tour featuring recessed plaster vaults, hotspots, and live floorplan radar.',
    longDescription:
      'Enables international hospitality investors and bridal/event planners to inspect lobby arches, courtyard terraces, and suites seamlessly from any device.',
    challenge:
      'Delivering ultra-crisp 16K equirectangular clarity over hotel Wi-Fi and mobile cellular connections.',
    solution:
      'Built an adaptive Marzipano tile pyramid with synchronized 2D architectural floorplan pins and finish annotations.',
    services: ['Virtual Tour', 'Still Renders'],
    deliverables: ['14-Node Marzipano Tour', 'Synchronized Floorplan Radar', 'QR & Website Embed'],
    featured: true,
    year: '2026',
    area: '3,800 m²',
    impactMetric: '4.4 min average session duration',
  },
  {
    id: 'conservatory-vizsplat',
    title: 'Heritage Conservatory VizSplat',
    slug: 'heritage-conservatory-vizsplat',
    division: 'xr-world',
    serviceId: 'vizsplat',
    featuredImage: '/images/viztr/xr-vizsplat.jpg',
    galleryImages: [
      '/images/viztr/xr-vizsplat.jpg',
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    model3d: 'splat-conservatory',
    category: 'vizsplat',
    categoryLabel: 'VizSplat',
    tags: ['VizSplat', 'Gaussian Splatting', 'SuperSplat', 'Digital Twin'],
    client: 'Royal Botanical Trust',
    clientName: 'Royal Botanical Trust',
    architect: 'Heritage Spatial Conservation',
    location: 'Edinburgh, Scotland',
    shortDescription:
      'Photorealistic 3D Gaussian Splatting capture of an intricate glass conservatory and carved stone cloister.',
    longDescription:
      'Captured on-site and cleaned inside our authenticated SuperSplat editor workflow, preserving delicate glass refractions and carved masonry for lightweight browser inspection.',
    challenge:
      'Representing translucent glass roof ribs and ornate weathered stonework that traditional photogrammetry meshes distort.',
    solution:
      'Trained and compressed a multi-tier Gaussian Splat scene with curated camera bookmarks and progressive WebGL2/WebGPU playback.',
    services: ['VizSplat'],
    deliverables: ['Compressed .sog/.splat Asset', 'Public VizSplat Viewer URL', 'Guided Camera Bookmarks'],
    featured: true,
    year: '2026',
    area: '1,650 m²',
    impactMetric: 'Sub-18MB compressed photorealistic capture',
  },
];

export function getProjectById(id: string): PortfolioProject | undefined {
  return portfolioProjects.find((p) => p.id === id || p.slug === id);
}

export function getRelatedProjects(currentId: string, category: string, limit = 3): PortfolioProject[] {
  return portfolioProjects
    .filter((p) => p.id !== currentId && (p.category === category || p.featured))
    .slice(0, limit);
}
