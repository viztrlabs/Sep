export interface ServiceDiscipline {
  id: string;
  label: string;
  summary: string;
}

export interface CatalogService {
  id: string;
  slug: string;
  division: 'studio' | 'xr-world';
  divisionLabel: string;
  number: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  href: string;
  image: string;
  engineOrTool: string;
  deliveryFormat: string;
  turnaround: string;
  capabilities: string[];
  deliverables: string[];
  useCases: string[];
  deviceSupport?: string;
  disciplines?: ServiceDiscipline[];
}

export const SERVICE_CATEGORIES = [
  {
    id: 'studio' as const,
    label: 'Studio',
    fullLabel: 'VizTR Studio',
    href: '/studio',
    serviceCount: 2,
    summary: 'Exterior & interior architectural still renders, eye-level walkthroughs, and cinema-grade 4K animations.',
  },
  {
    id: 'xr-world' as const,
    label: 'XR World',
    fullLabel: 'VizTR XR World',
    href: '/xr-world',
    serviceCount: 5,
    summary: 'Browser-native WebXR, WebAR, Virtual Reality, 360° Virtual Tours, and VizSplat Gaussian Splatting.',
  },
];

export const STUDIO_SERVICES: CatalogService[] = [
  {
    id: 'still-renders',
    slug: 'still-renders',
    division: 'studio',
    divisionLabel: 'VizTR Studio',
    number: '01',
    title: 'Still Renders',
    shortTitle: 'Still Renders',
    subtitle: 'Exterior & Interior Renders — calibrated physical lighting, bespoke materiality, and editorial framing.',
    description:
      'We transform architectural elevations, interior schedules, and masterplan geometry into museum-grade Exterior and Interior still renders. Every sunlit limestone facade, veined marble slab, timber grain, and luminaire is physically calibrated for pre-sales, competitions, and design sign-off.',
    href: '/studio/still-renders',
    image: '/images/viztr/studio-exterior.jpg',
    engineOrTool: '3ds Max · Corona Render · Physical PBR & Geographic HDRI',
    deliveryFormat: '8K Exterior & Interior Stills',
    turnaround: '4–8 Business Days',
    disciplines: [
      {
        id: 'exterior',
        label: 'Exterior Renders',
        summary: 'Monumental architectural elevations, geographic sun paths, drone photomontages, and dusk reveals.',
      },
      {
        id: 'interior',
        label: 'Interior Renders',
        summary: 'Tactile material fidelity, measured IES architectural lighting, bespoke millwork, and curated FF&E staging.',
      },
    ],
    capabilities: [
      'Geographic sun trajectory, atmospheric scattering & verified drone photo matching',
      'Physically calibrated IES architectural lighting & golden-hour / twilight mood editions',
      'Custom FF&E modeling, bespoke millwork, tactile fabrics & material finish swaps',
      'Color-managed 8K delivery for print monographs, press kits & sales galleries',
    ],
    deliverables: [
      '8K Ultra-HD Master Exterior & Interior Stills (TIFF & JPEG)',
      'Daylight, Golden Hour & Twilight Lighting Variations',
      'Drone Backplate Photomontage & Material Detail Vignettes',
      'Client Portal Revision Tracking & Asset Kits',
    ],
    useCases: [
      'Luxury residences, villas & penthouses',
      'Architectural competitions & planning approvals',
      'Hospitality lobbies, suites, retail & masterplan campaigns',
    ],
  },
  {
    id: 'walkthrough-animation',
    slug: 'walkthrough-animation',
    division: 'studio',
    divisionLabel: 'VizTR Studio',
    number: '02',
    title: 'Architectural Walkthrough & Animation',
    shortTitle: 'Walkthrough & Animation',
    subtitle: 'Continuous human-scale spatial walkthroughs and cinema-grade 4K architectural launch films.',
    description:
      'Unite eye-level architectural circulation with director-led cinematic storytelling. We storyboard, choreograph steadicam room-to-room walkthroughs, light time-of-day transitions, and color-grade 4K 60fps films with spatial sound design for flagship launches and investor briefings.',
    href: '/studio/walkthrough-animation',
    image: '/images/viztr/studio-animation.jpg',
    engineOrTool: '3ds Max · Corona / Blender · Camera Choreography & ACES',
    deliveryFormat: '4K 60fps Film & Walkthrough',
    turnaround: '2–4 Weeks',
    disciplines: [
      {
        id: 'walkthrough',
        label: 'Architectural Walkthrough',
        summary: 'Continuous eye-level camera progression guiding buyers naturally from foyer to terrace.',
      },
      {
        id: 'animation',
        label: 'Cinema Animation',
        summary: 'Storyboarded 4K architectural films with sweeping aerial reveals, dusk transitions, and audio.',
      },
    ],
    capabilities: [
      'Director-led storyboarding, greyscale animatics & eye-level steadicam pacing',
      'Seamless room-to-room circulation with calibrated indoor-outdoor exposure curves',
      'Dynamic time-of-day lighting progression, subtle human life & water/foliage motion',
      'Cinema ACES color grading, minimal title graphics & custom spatial soundscape',
    ],
    deliverables: [
      '60–120s 4K 60fps Master Film & Continuous Walkthrough (ProRes & H.265)',
      'Chaptered Room-by-Room Clips & 15s/30s Social Cutdowns (16:9 & 9:16)',
      'Storyboard & Greyscale Animatic Review Checkpoints',
      'Extracted High-Resolution Keyframe Stills',
    ],
    useCases: [
      'Off-plan apartment, penthouse & villa buyer tours',
      'Flagship real estate launch films & investor presentations',
      'Experience center LED wall loops & design board approvals',
    ],
  },
];

export const XR_WORLD_SERVICES: CatalogService[] = [
  {
    id: 'webxr',
    slug: 'webxr',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    number: '01',
    title: 'WebXR',
    shortTitle: 'WebXR',
    subtitle: 'Zero-install browser spatial architecture powered by Three.js & IWSDK with smooth multi-device reach.',
    description:
      'Deliver interactive 3D architecture straight through a branded URL. Visitors orbit, switch finishes, inspect daylight angles, and step into spatial mode on desktop, mobile, or WebXR-capable headsets with zero downloads.',
    href: '/xr-world/webxr',
    image: '/images/viztr/xr-webxr.jpg',
    engineOrTool: 'Three.js & IWSDK (WebGL2/WebXR)',
    deliveryFormat: 'Branded Web URL + QR Code',
    turnaround: '2–3 Weeks',
    deviceSupport: 'Desktop, iOS, Android & WebXR Headsets',
    capabilities: [
      'Instant browser loading with compressed GLB & baked lightmaps',
      'Interactive camera bookmarks, hotspots, and material toggles',
      'Automatic fallback from immersive WebXR to smooth orbit controls',
      'Published directly to branded /experience/[slug] landing pages',
    ],
    deliverables: [
      'Hosted Branded Experience URL & QR Kit',
      'Versioned Scene Configuration in VizTR Platform',
      'Responsive HUD & Multi-Device Controls',
      'Engagement & Session Analytics Tracking',
    ],
    useCases: [
      'Interactive sales gallery configurators',
      'Global off-plan buyer digital showrooms',
      'Live architectural design reviews',
    ],
  },
  {
    id: 'webar',
    slug: 'webar',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    number: '02',
    title: 'WebAR',
    shortTitle: 'WebAR',
    subtitle: 'Place true-to-scale architectural models directly on conference tables or live sites via QR.',
    description:
      'Turn brochures, hoardings, and pitch decks into living scale models. Visitors scan a QR code to project buildings onto any physical surface with honest automatic support for Android WebXR AR, iOS AR QuickLook, and 3D fallback.',
    href: '/xr-world/webar',
    image: '/images/viztr/xr-webar.jpg',
    engineOrTool: 'Three.js & IWSDK WebXR AR + iOS QuickLook (USDZ)',
    deliveryFormat: 'Mobile AR Link + Print-Ready QR',
    turnaround: '1–2 Weeks',
    deviceSupport: 'Android Chrome AR · iOS Safari QuickLook · Desktop 3D Fallback',
    capabilities: [
      'True 1:1 or architectural table-scale placement and rotation',
      'Dual GLB + USDZ asset pipeline for Android and iOS parity',
      'Honest device capability detection with graceful 3D orbit fallback',
      'Print-ready vector QR codes linked to live updatable experiences',
    ],
    deliverables: [
      'Optimized GLB & USDZ Mobile AR Assets',
      'Branded Launch URL & Print Vector QR Codes',
      'Interactive Scale & Placement Calibration',
      'Scan & Mobile Launch Analytics',
    ],
    useCases: [
      'Conference table scale-model pitches',
      'Brochure & site-hoarding QR activations',
      'On-site architectural massing previews',
    ],
  },
  {
    id: 'virtual-reality',
    slug: 'virtual-reality',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    number: '03',
    title: 'Virtual Reality',
    shortTitle: 'Virtual Reality',
    subtitle: 'Dedicated headset-ready WebXR VR environments calibrated for architectural scale and comfort.',
    description:
      'Step inside unbuilt residences, masterplans, and cultural venues at true 1:1 human scale. Engineered for Meta Quest, Apple Vision Pro, and PCVR headsets with baked photorealistic lighting and smooth teleport locomotion.',
    href: '/xr-world/virtual-reality',
    image: '/images/viztr/xr-vr.jpg',
    engineOrTool: 'Three.js & IWSDK WebXR VR Runtime',
    deliveryFormat: 'Headset WebXR URL + Guided Desktop Fallback',
    turnaround: '2–4 Weeks',
    deviceSupport: 'Meta Quest · Vision Pro · PCVR · Desktop Walkthrough Fallback',
    capabilities: [
      'Comfort-calibrated 72–90 FPS baked lighting pipelines',
      'Intuitive teleportation nodes and spawn-point choreography',
      'Zero-sideloading launch straight from headset browser',
      'Automatic guided desktop walkthrough when opened off-headset',
    ],
    deliverables: [
      'Headset-Optimized WebXR VR Experience',
      'Curated Spawn Points & Navigation Map',
      'Showroom Quick-Launch Short URL & QR',
      'Non-VR Desktop Fallback Mode',
    ],
    useCases: [
      'VIP sales lounge headset experiences',
      'Spatial proportion validation for architects',
      'International trade exhibition booths',
    ],
  },
  {
    id: 'virtual-tour',
    slug: 'virtual-tour',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    number: '04',
    title: 'Virtual Tour',
    shortTitle: 'Virtual Tour',
    subtitle: 'High-resolution 360° navigable architectural tours with interactive hotspots and floorplans.',
    description:
      'Connect photorealistic 360° panoramas into an effortless guided tour powered by Three.js SPHR. Buyers jump seamlessly between rooms, inspect material annotations, and orient themselves with live 60fps interactive floorplan radar minimaps.',
    href: '/xr-world/virtual-tour',
    image: '/images/viztr/xr-virtual-tour.jpg',
    engineOrTool: '16K Three.js SPHR + 60fps Radar',
    deliveryFormat: 'Branded 360° Tour URL + Embed + QR',
    turnaround: '5–10 Business Days',
    deviceSupport: 'All Desktop, Tablet & Mobile Browsers',
    capabilities: [
      'Multi-resolution tiled 8K–16K spherical panorama streaming',
      'Synchronized interactive 2D floorplan radar and scene menu',
      'Custom navigation arrows, material info pins, and media popups',
      'Versioned authoring through VizTR internal Tour Builder',
    ],
    deliverables: [
      'Multi-Node Hosted 360° Virtual Tour',
      'Interactive Floorplan Pin Integration',
      'Website Embed Snippet & QR Code',
      'Scene-by-Scene Visitor Engagement Metrics',
    ],
    useCases: [
      'Multi-unit residential & hotel virtual inspections',
      'Remote investor walkthroughs across time zones',
      'Renovation before-and-after comparisons',
    ],
  },
  {
    id: 'vizsplat',
    slug: 'vizsplat',
    division: 'xr-world',
    divisionLabel: 'VizTR XR World',
    number: '05',
    title: 'VizSplat',
    shortTitle: 'VizSplat',
    subtitle: 'Photorealistic 3D Gaussian Splatting captures streamed with SparkJS 2.0 on Three.js.',
    description:
      'Capture real-world heritage structures, showrooms, landscapes, and intricate interiors with true-to-life reflections and optical depth. Authored in our VizTR Space Editor and published to lightweight SparkJS 2.0 browser viewers.',
    href: '/xr-world/vizsplat',
    image: '/images/viztr/xr-vizsplat.jpg',
    engineOrTool: 'SparkJS 2.0 · WebGL2 / WebGPU',
    deliveryFormat: 'Lightweight Splat Viewer URL + QR',
    turnaround: '5–12 Business Days',
    deviceSupport: 'Modern Desktop & Mobile Browsers (WebGPU / WebGL2 Fallback)',
    capabilities: [
      'Precision splat cleanup, cropping, alignment, and compression',
      'Curated camera bookmarks and guided orbital tour paths',
      'Strict separation between internal VizTR Space Editor and public viewer',
      'Progressive web streaming for fast mobile and desktop playback',
    ],
    deliverables: [
      'Cleaned & Compressed .splat / .sog Spatial Capture',
      'Branded Public VizSplat Viewer URL & QR',
      'Guided Camera Presets & Scene Annotations',
      'Quality-Tier Fallbacks for Mobile Devices',
    ],
    useCases: [
      'Real-world site & heritage digital twins',
      'Showroom & completed property spatial showcases',
      'Complex organic & sculptural environments',
    ],
  },
];

export const ALL_SERVICES: CatalogService[] = [...STUDIO_SERVICES, ...XR_WORLD_SERVICES];

export const PROCESS_STAGES = [
  {
    step: '01',
    title: 'Brief, CAD Intake & Scope Alignment',
    duration: 'Day 1–2',
    summary:
      'Share architectural drawings, Revit/BIM models, Rhino/SketchUp geometry, or site references. We lock deliverables, camera angles, lighting moods, and target XR formats.',
    outputs: ['Itemized proposal & schedule', 'Dedicated project workspace', 'Assigned visual & XR leads'],
  },
  {
    step: '02',
    title: 'White-Model Framing & Spatial Architecture',
    duration: 'Day 3–5',
    summary:
      'Before final shading begins, we validate architectural proportions, camera lenses, circulation paths, and interactive navigation bounds through clay previews.',
    outputs: ['Clay camera & framing deck', 'Scene node & hotspot plan', 'Portal review checkpoint'],
  },
  {
    step: '03',
    title: 'Materials, Lighting & Interactive Engineering',
    duration: 'Day 6–12',
    summary:
      'Studio artists calibrate physical materials and cinematic light while XR engineers optimize geometry, baked lighting, Three.js SPHR nodes, or SparkJS 2.0 splat captures for real-time browsers.',
    outputs: ['Draft color & lighting stills', 'Authenticated private XR preview link', 'Inline visual revision cycle'],
  },
  {
    step: '04',
    title: 'Final Mastering, Publishing & QR Delivery',
    duration: 'Final Handover',
    summary:
      'Once approved in your Client Workspace, high-resolution Studio deliverables are packaged and XR World experiences publish to your branded URL with print-ready QR codes.',
    outputs: ['8K Stills & 4K Master Films', 'Live /experience/[slug] Hub + QR', 'Ongoing analytics & version updates'],
  },
];

export const TECHNOLOGY_STACK = [
  {
    id: 'studio-pipeline',
    category: 'VizTR Studio Pipeline',
    title: 'Physically Based Architectural CGI',
    description:
      'Calibrated spectral lighting, measured IES profiles, and high-resolution PBR material authoring for Exterior & Interior Still Renders and 4K Walkthroughs & Animations.',
    image: '/images/viztr/studio-interior.jpg',
    specs: ['8K Exterior & Interior Stills', '4K 60fps Walkthroughs & Films', 'Color-Managed ACES Workflow'],
  },
  {
    id: 'threejs-iwsdk-xr',
    category: 'WebXR · WebAR · VR Engine',
    title: 'Three.js & IWSDK Real-Time Spatial Runtime',
    description:
      'Lightweight browser-native 3D engine engineered for zero-install architectural exploration across desktop, mobile AR QuickLook, and standalone VR headsets.',
    image: '/images/viztr/xr-webxr.jpg',
    specs: ['GLB / Draco Compression', 'Baked Global Illumination', 'WebXR Device Fallbacks'],
  },
  {
    id: 'sphr-tours',
    category: 'Virtual Tour Runtime',
    title: '16K Three.js SPHR + 60fps Radar',
    description:
      'Adaptive 360° spherical streaming with responsive 60fps floorplan radar synchronization, custom Mattertag hotspots, and zero-stutter mobile transitions.',
    image: '/images/viztr/xr-virtual-tour.jpg',
    specs: ['16K Equirectangular Spheres', '60fps Floorplan Radar', 'Embeddable & Branded URLs'],
  },
  {
    id: 'sparkjs-engine',
    category: 'VizSplat Ecosystem',
    title: 'SparkJS 2.0 Gaussian Splatting Playback',
    description:
      'Dedicated VizTR Space Editor authoring separated cleanly from lightweight public viewers, bringing photorealistic real-world radiance fields to standard browsers.',
    image: '/images/viztr/xr-vizsplat.jpg',
    specs: ['WebGPU + WebGL2 Support', 'Compressed .spz / .sog / .rad', 'Curated Camera Bookmarks'],
  },
  {
    id: 'supabase-platform',
    category: 'Central Platform Infrastructure',
    title: 'Supabase Data, RBAC & Private Media',
    description:
      'Unified PostgreSQL relational architecture, Row Level Security tenant isolation, versioned experience publishing, and signed private media delivery.',
    image: '/images/viztr/hero-pavilion.jpg',
    specs: ['Strict 7-Role RBAC', 'Private Signed Asset URLs', 'Versioned Publish Jobs'],
  },
  {
    id: 'experience-hub',
    category: 'Public Experience Delivery',
    title: 'Canonical Branded Experience Hub',
    description:
      'Every published project receives a unified shareable landing page combining multi-service switching, QR generation, fullscreen mode, and engagement analytics.',
    image: '/images/viztr/xr-webar.jpg',
    specs: ['Single Project URL', 'Multi-Service Switcher', 'Print-Ready Vector QR'],
  },
];

export const FAQ_ITEMS = [
  {
    category: 'Services & Scope',
    q: 'What are the 7 services VizTR offers across Studio and XR World?',
    a: 'VizTR delivers 7 core services across 2 categories. VizTR Studio covers Still Renders (Exterior & Interior Renders) and Architectural Walkthrough & Animation. VizTR XR World covers five interactive browser-native spatial services: WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat.',
  },
  {
    category: 'Services & Scope',
    q: 'Can one architectural project combine both Studio renders and XR World experiences?',
    a: 'Yes. Most developers and architects commission a unified package—such as 8K exterior/interior still renders alongside a Three.js SPHR Virtual Tour or WebAR scale model—all tracked inside a single VizTR Client Workspace and delivered under one branded experience link.',
  },
  {
    category: 'Technical & Devices',
    q: 'Do clients or buyers need to download an app to open XR World links?',
    a: 'No. Every WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat experience launches directly inside standard modern web browsers via URL or QR scan, with automatic fallback modes on devices that do not support immersive AR or VR.',
  },
  {
    category: 'Technical & Devices',
    q: 'What CAD or 3D file formats can we submit to start a project?',
    a: 'We work directly from Revit (.rvt), Rhino (.3dm), SketchUp (.skp), ArchiCAD, AutoCAD (.dwg), FBX, OBJ, GLB, and PDF architectural drawing sets alongside material schedules or mood boards.',
  },
  {
    category: 'Workflow & Security',
    q: 'How do reviews, revisions, and private project files stay secure?',
    a: 'Each client receives isolated workspace access via authenticated login or project access credentials. Draft renders, CAD files, and unapproved previews are stored in private buckets served exclusively through short-lived signed URLs.',
  },
  {
    category: 'Pricing & Timelines',
    q: 'How fast can VizTR deliver an architectural visualization or interactive tour?',
    a: 'Still Renders (Exterior & Interior) typically deliver within 4–8 business days, Virtual Tours within 5–10 business days, and full WebXR, Virtual Reality, or 4K Architectural Walkthrough & Animation commissions within 2–4 weeks depending on project scale.',
  },
];
