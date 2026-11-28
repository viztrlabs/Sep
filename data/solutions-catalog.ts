import { ALL_SERVICES, type CatalogService } from './viztr-catalog';

export type SolutionId =
  | 'architects'
  | 'real-estate'
  | 'developers'
  | 'interior-designers'
  | 'agencies';

export interface SolutionMetric {
  value: string;
  label: string;
  context: string;
}

export interface SolutionChallenge {
  challenge: string;
  resolution: string;
}

export interface SolutionSector {
  id: SolutionId;
  number: string;
  name: string;
  shortTitle: string;
  href: string;
  image: string;
  tagline: string;
  summary: string;
  audience: string;
  turnaround: string;
  recommendedServiceIds: string[];
  metrics: SolutionMetric[];
  challenges: SolutionChallenge[];
  deliverables: string[];
}

export const SOLUTION_SECTORS: SolutionSector[] = [
  {
    id: 'architects',
    number: '01',
    name: 'Architects & Design Practices',
    shortTitle: 'Architects',
    href: '/solutions/architects',
    image: '/images/viztr/hero-pavilion.jpg',
    tagline: 'Competition-grade stills, calibrated daylight studies, and interactive spatial sign-off.',
    summary:
      'Partner with a visualization studio that reads Revit, Rhino, and ArchiCAD assemblies natively. We translate schematic massing through DD/CD packages into museum-grade still renders, walkthrough films, and browser-based WebXR review rooms that win competitions and accelerate stakeholder approvals.',
    audience: 'Design Principals · Project Architects · Competition Teams',
    turnaround: '4–10 Business Days',
    recommendedServiceIds: ['still-renders', 'walkthrough-animation', 'webxr', 'virtual-reality'],
    metrics: [
      { value: '2.4x', label: 'Faster Design Sign-Off', context: 'Average reduction in DD review cycles with WebXR walkthroughs' },
      { value: '8K', label: 'Print & Competition Output', context: 'Color-calibrated 16-bit stills for boards and monographs' },
      { value: '1:1', label: 'True Spatial Scale', context: 'Headset VR and PlayCanvas WebXR verified against BIM dimensions' },
    ],
    challenges: [
      {
        challenge: 'Translating complex facade tectonics and natural daylight before tender',
        resolution: 'Physically measured Corona lighting paired with exact latitude, longitude, and seasonal sun angles.',
      },
      {
        challenge: 'Non-technical planning boards misreading 2D elevations and sections',
        resolution: 'Zero-install WebXR browser walkthroughs and eye-level animations that make proportion unmistakable.',
      },
      {
        challenge: 'Tight competition deadlines with late geometry updates',
        resolution: 'Structured clay-to-final milestone pipelines that accommodate controlled design revisions without restart.',
      },
    ],
    deliverables: [
      '8K Exterior & Interior Competition Stills (Daylight & Twilight)',
      '60fps 4K Architectural Walkthrough & Film Cuts',
      'Branded PlayCanvas WebXR Review URL for Planning & Client Boards',
      'Headset-Ready Virtual Reality 1:1 Scale Spatial Walkthrough',
    ],
  },
  {
    id: 'real-estate',
    number: '02',
    name: 'Real Estate & Luxury Brokerage',
    shortTitle: 'Real Estate',
    href: '/solutions/real-estate',
    image: '/images/viztr/studio-exterior.jpg',
    tagline: 'Pre-sales marketing visuals, interactive 360° virtual tours, and tabletop WebAR models.',
    summary:
      'Sell off-plan residences, penthouses, and flagship commercial towers long before groundbreaking. VizTR equips sales galleries and global brokerage teams with photorealistic campaign stills, 16K Marzipano virtual tours, and scannable WebAR brochures that convert remote international buyers.',
    audience: 'Luxury Brokerages · Sales Galleries · Marketing Directors',
    turnaround: '5–12 Business Days',
    recommendedServiceIds: ['still-renders', 'virtual-tour', 'webar', 'walkthrough-animation'],
    metrics: [
      { value: '0 Apps', label: 'Zero Download Friction', context: 'Buyers open 360° tours and WebAR directly from a QR code' },
      { value: '16K', label: 'Multi-Res 360° Clarity', context: 'Marzipano tiled panoramas with synchronized floorplan radar' },
      { value: '24/7', label: 'Global Buyer Access', context: 'Branded /experience URLs accessible across desktop and mobile' },
    ],
    challenges: [
      {
        challenge: 'Overseas buyers hesitating to reserve off-plan inventory from floorplans alone',
        resolution: 'Interactive 360° Virtual Tours with real neighborhood skyplates and clickable room transitions.',
      },
      {
        challenge: 'High drop-off when sales collateral requires downloading heavy native apps',
        resolution: 'Instant Safari QuickLook & Android WebAR QR links placed directly on print brochures and hoardings.',
      },
      {
        challenge: 'Inconsistent visual language across print, social, and sales gallery screens',
        resolution: 'One unified master 3D scene producing matched 8K stills, 4K hero films, and interactive spatial assets.',
      },
    ],
    deliverables: [
      'Hero Exterior, Amenity & Residence Interior Campaign Renders',
      '16K Multi-Room Marzipano 360° Virtual Tour with 2D Floorplan Overlay',
      'Tabletop WebAR Scale Model & Vector QR Distribution Package',
      '4K Launch Film & Vertical Social Cutdowns',
    ],
  },
  {
    id: 'developers',
    number: '03',
    name: 'Property Developers & Masterplanners',
    shortTitle: 'Developers',
    href: '/solutions/developers',
    image: '/images/viztr/xr-webxr.jpg',
    tagline: 'End-to-end masterplan visualization, VizSplat site capture, and interactive investor portals.',
    summary:
      'Coordinate multi-phase developments from land acquisition and investor pitches through sales gallery launch. Combine real-world VizSplat Gaussian Splatting drone scans with PlayCanvas WebXR masterplans and controlled Client Portal milestones inside a single governed VizTR project workspace.',
    audience: 'Development Directors · Masterplanners · Capital Partners',
    turnaround: '2–4 Weeks (Masterplan Packages)',
    recommendedServiceIds: ['webxr', 'vizsplat', 'walkthrough-animation', 'still-renders'],
    metrics: [
      { value: '5 Formats', label: 'Unified XR Ecosystem', context: 'WebXR, WebAR, VR, 360° Tours, and VizSplat from one pipeline' },
      { value: '100%', label: 'Context Accuracy', context: 'Photorealistic VizSplat site captures paired with planned massing' },
      { value: '7-Stage', label: 'Governed Delivery', context: 'Structured milestone approvals and client portal tracking' },
    ],
    challenges: [
      {
        challenge: 'Demonstrating how a multi-tower masterplan sits within real urban topography',
        resolution: 'VizSplat Gaussian Splatting captures real surroundings at photographic fidelity inside the browser.',
      },
      {
        challenge: 'Managing dozens of visualization deliverables across external vendors and teams',
        resolution: 'VizTR’s Client & Admin Project Portal tracks every service, milestone, revision, and published URL in one place.',
      },
      {
        challenge: 'Equipping investor roadshows with interactive demos that work on any laptop or tablet',
        resolution: 'WebGL2 PlayCanvas WebXR masterplans with instant camera presets, daylight sliders, and zero local setup.',
      },
    ],
    deliverables: [
      'Interactive PlayCanvas WebXR Masterplan & Unit Explorer',
      'VizSplat 3D Gaussian Splatting Site & Context Capture',
      'Investor Pitch 4K Masterplan Flythrough & Aerial Photomontages',
      'Dedicated Client Review Portal with Shareable /experience Links',
    ],
  },
  {
    id: 'interior-designers',
    number: '04',
    name: 'Interior Designers & Hospitality Studios',
    shortTitle: 'Interior Designers',
    href: '/solutions/interior-designers',
    image: '/images/viztr/studio-interior.jpg',
    tagline: 'Tactile material studies, bespoke FF&E staging, and immersive lighting reviews.',
    summary:
      'Present travertine veining, brushed bronze joinery, bouclé textiles, and warm 2700K architectural lighting with physical truthfulness. VizTR helps hospitality groups and luxury interior studios validate finish schedules, test palette options, and walk clients through finished suites before procurement.',
    audience: 'Interior Architects · Hospitality Brands · FF&E Curators',
    turnaround: '4–7 Business Days',
    recommendedServiceIds: ['still-renders', 'virtual-tour', 'virtual-reality', 'webar'],
    metrics: [
      { value: 'IES', label: 'Calibrated Luminaires', context: 'Real fixture photometric profiles for accurate evening ambience' },
      { value: 'PBR', label: 'Scanned Materiality', context: 'True micro-roughness on natural stone, timber, linen, and brass' },
      { value: '360°', label: 'Suite Immersion', context: 'Clients inspect full room proportions and joinery lines online' },
    ],
    challenges: [
      {
        challenge: 'Approving expensive custom stone, millwork, and lighting packages before fabrication',
        resolution: 'Physically calibrated interior stills and daylight/evening mood pairs that reveal true surface response.',
      },
      {
        challenge: 'Comparing multiple finish palettes without re-rendering an entire project from scratch',
        resolution: 'Structured material variant passes and interactive 360° room views for side-by-side client sign-off.',
      },
      {
        challenge: 'Previewing bespoke furniture pieces or architectural fixtures in an existing room',
        resolution: 'True-to-scale WebAR models that clients place directly inside the physical space via phone camera.',
      },
    ],
    deliverables: [
      '8K Interior Stills (Daylight & 2700K Evening Lighting Studies)',
      'Material & Finish Option Comparison Plates',
      'Interactive 360° Suite Walkthrough with Spec Callout Hotspots',
      'True-Scale WebAR Bespoke Furniture & Joinery Previews',
    ],
  },
  {
    id: 'agencies',
    number: '05',
    name: 'Creative & Property Marketing Agencies',
    shortTitle: 'Agencies',
    href: '/solutions/agencies',
    image: '/images/viztr/studio-animation.jpg',
    tagline: 'White-label CGI, 4K launch films, and browser-native XR experiences at agency pace.',
    summary:
      'Extend your creative studio with a dedicated architectural visualization and spatial engineering partner. We produce white-label 8K campaign stills, broadcast-ready architectural films, and branded WebXR / WebAR microsites that drop seamlessly into your client launches.',
    audience: 'Creative Directors · Brand Agencies · Digital Production Leads',
    turnaround: '5–12 Business Days',
    recommendedServiceIds: ['walkthrough-animation', 'still-renders', 'webar', 'vizsplat'],
    metrics: [
      { value: '100%', label: 'White-Label Ready', context: 'Unbranded client URLs, custom domain embeds, and clean deliverables' },
      { value: '4K 60fps', label: 'Broadcast Film Pipeline', context: 'ACEScg graded architectural films ready for OOH and social' },
      { value: 'Embed', label: 'Frictionless Web Integration', context: 'Responsive iframe embeds and vector QR codes for agency sites' },
    ],
    challenges: [
      {
        challenge: 'Delivering high-spec architectural CGI and spatial web under compressed launch windows',
        resolution: 'Parallel Studio and XR World production pods sharing one verified scene graph.',
      },
      {
        challenge: 'Maintaining strict brand art direction across print billboards, film, and interactive web',
        resolution: 'Dedicated art-direction check-ins, custom LUT color grading, and white-label UI skins.',
      },
      {
        challenge: 'Adding memorable interactive moments to luxury property campaign websites',
        resolution: 'Lightweight PlayCanvas WebXR, WebAR QR activations, and VizSplat spatial hero reveals.',
      },
    ],
    deliverables: [
      'White-Label Branded WebXR, WebAR & 360° Tour Embeds',
      '4K 60fps Campaign Hero Film + Social Aspect Ratio Cutdowns',
      'Layered 8K PSD/EXR Stills for In-House Agency Retouching',
      'Dedicated Producer & Confidential NDA Production Workflow',
    ],
  },
];

export function getSolutionById(id: SolutionId): SolutionSector {
  return SOLUTION_SECTORS.find((s) => s.id === id) || SOLUTION_SECTORS[0];
}

export function getRecommendedServices(serviceIds: string[]): CatalogService[] {
  return serviceIds
    .map((id) => ALL_SERVICES.find((svc) => svc.id === id))
    .filter((svc): svc is CatalogService => Boolean(svc));
}
