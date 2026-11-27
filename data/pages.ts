export interface ServicePageData {
  title: string;
  category: string;
  badge: string;
  heroBadge: string;
  heroImage: string;
  tagline?: string;
  description: string;
  subtitle: string;
  capabilities: string[];
  benefits?: Array<{
    title: string;
    desc: string;
  }>;
  process?: Array<{
    step: number;
    title: string;
    desc: string;
  }>;
  deliverables: string[];
  gallery: string[];
  faq?: Array<{
    q: string;
    a: string;
  }>;
  services?: Array<{
    id: string;
    title: string;
    desc: string;
    features: string[];
    href: string;
    image: string;
  }>;
}

export type ServicePageKey =
  | 'exterior'
  | 'interior'
  | 'animation'
  | 'walkthrough'
  | 'xr-gaussian-splat'
  | 'studioHub'
  | 'xrHub'
  | 'vr'
  | 'virtualTour'
  | 'webar';

export const servicePagesData: Record<ServicePageKey, ServicePageData> = {
  exterior: {
    title: 'Exterior Rendering',
    category: 'VizTR Studio',
    badge: 'Architectural CGI',
    heroBadge: 'VizTR Studio · Exterior',
    heroImage: '/images/viztr/studio-exterior.jpg',
    subtitle: 'Monumental architectural form, geographic lighting, and environmental context.',
    description:
      'We translate CAD blueprints and BIM models into photorealistic exterior imagery with physically accurate sun trajectories, atmospheric depth, and site-true vegetation.',
    capabilities: [
      'Spectral HDRI lighting & real-world geographic sun simulation',
      'Botanically accurate landscaping and courtyard context',
      'Drone photography matching & urban skyline integration',
      'Editorial golden hour, twilight, and daylight editions',
    ],
    benefits: [
      { title: 'Photometric Fidelity', desc: 'True-to-location daylight and material behavior.' },
      { title: 'Contextual Precision', desc: 'Verified integration into real urban and coastal sites.' },
      { title: 'Structured Revisions', desc: 'Clay framing sign-off before final 8K mastering.' },
    ],
    process: [
      { step: 1, title: 'CAD Intake & Site Analysis', desc: 'Review drawings, sun orientation, and surrounding site context.' },
      { step: 2, title: 'Clay Framing & Composition', desc: 'Lock architectural camera lenses and focal geometry.' },
      { step: 3, title: 'Shading & Atmosphere', desc: 'Apply physically calibrated materials, foliage, and sky lighting.' },
      { step: 4, title: '8K Mastering & Handover', desc: 'Color-graded print and digital deliverables in your portal.' },
    ],
    deliverables: [
      '8K Ultra-HD Master Stills (TIFF & JPEG)',
      'Daylight and Twilight Lighting Editions',
      'Drone Backplate Photomontage',
      'Print & Digital Campaign Formats',
    ],
    gallery: [
      '/images/viztr/studio-exterior.jpg',
      '/images/viztr/hero-pavilion.jpg',
      '/images/viztr/studio-animation.jpg',
    ],
    faq: [
      {
        q: 'How long does an exterior rendering package take?',
        a: 'Typical residential and commercial exterior sets deliver within 5–9 business days after CAD intake and clay camera approval.',
      },
      {
        q: 'Which CAD formats do you accept?',
        a: 'We accept Revit, Rhino, SketchUp, ArchiCAD, AutoCAD DWG, FBX, and 2D architectural PDF drawing packages.',
      },
    ],
  },
  interior: {
    title: 'Interior Rendering',
    category: 'VizTR Studio',
    badge: 'Luxury Interiors',
    heroBadge: 'VizTR Studio · Interior',
    heroImage: '/images/viztr/studio-interior.jpg',
    subtitle: 'Curated materials, bespoke FF&E staging, and calibrated architectural lighting moods.',
    description:
      'We craft hyper-realistic interior visualizations that communicate stone veining, fabric weave, warm millwork, and natural window illumination with editorial poise.',
    capabilities: [
      'Physical PBR material authoring with tactile displacement',
      'Measured IES architectural luminaire calibration',
      'Bespoke furniture, cabinetry, and art curation',
      'Rapid finish and palette option studies',
    ],
    deliverables: [
      '8K Ultra-High-Resolution Interior Stills',
      'Day & Evening Mood Lighting Studies',
      'Close-Up Material Vignettes',
      'Portal-Tracked Revision Rounds',
    ],
    gallery: [
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-walkthrough.jpg',
      '/images/viztr/xr-virtual-tour.jpg',
    ],
    process: [
      { step: 1, title: 'FF&E & Material Schedule', desc: 'Align furniture, stone, timber, and textile specifications.' },
      { step: 2, title: 'Spatial Framing', desc: 'Confirm interior eye-level camera lenses and composition.' },
      { step: 3, title: 'Lighting & Shader Pass', desc: 'Balance daylight openings with warm architectural coves.' },
      { step: 4, title: '8K Color Grading', desc: 'Deliver crisp stills ready for press, print, and sales.' },
    ],
  },
  animation: {
    title: 'Architectural Animation',
    category: 'VizTR Studio',
    badge: '4K Cinema Film',
    heroBadge: 'VizTR Studio · Animation',
    heroImage: '/images/viztr/studio-animation.jpg',
    subtitle: 'Story-driven 4K architectural films engineered for flagship launches and investor approvals.',
    description:
      'From sweeping twilight aerial reveals to intimate interior details, our architectural films combine director-led camera choreography, atmospheric depth, and spatial sound design.',
    capabilities: [
      'Director-led storyboarding & greyscale animatic approval',
      'Time-of-day transitions from golden hour into illuminated dusk',
      'Subtle human life, vegetation motion, and water reflections',
      'ACES color grading and bespoke musical soundscape',
    ],
    deliverables: [
      '60–120s 4K 60fps Master Film (ProRes & H.265)',
      '15s & 30s Social Cutdowns (16:9 & 9:16)',
      'Storyboard & Animatic Checkpoints',
      'Extracted 8K Hero Keyframe Stills',
    ],
    gallery: [
      '/images/viztr/studio-animation.jpg',
      '/images/viztr/hero-pavilion.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    process: [
      { step: 1, title: 'Script & Storyboard', desc: 'Establish narrative arc, hero shots, and musical pacing.' },
      { step: 2, title: 'Greyscale Animatic', desc: 'Lock exact camera trajectories and shot timing.' },
      { step: 3, title: 'Lookdev & Lighting', desc: 'Approve high-resolution hero keyframes across every sequence.' },
      { step: 4, title: 'Render, Grade & Audio', desc: 'Deliver 4K cinema master and social cutdown formats.' },
    ],
  },
  walkthrough: {
    title: 'Walkthrough Animation',
    category: 'VizTR Studio',
    badge: 'Continuous Motion',
    heroBadge: 'VizTR Studio · Walkthrough',
    heroImage: '/images/viztr/studio-walkthrough.jpg',
    subtitle: 'Continuous eye-level architectural choreography guiding viewers naturally room to room.',
    description:
      'Convey circulation, ceiling proportion, and indoor-outdoor continuity before construction begins with fluid human-scale walkthrough sequences.',
    capabilities: [
      'Steadicam eye-level camera movement and spatial pacing',
      'Seamless room-to-room and courtyard transitions',
      'Consistent daylight exposure and material continuity',
      'Optional minimal typographic room callouts',
    ],
    deliverables: [
      '4K UHD Continuous Walkthrough Sequence',
      'Chaptered Room-by-Room Clips',
      'Web-Optimized Streaming Exports',
      'Storyboard & Animatic Previews',
    ],
    gallery: [
      '/images/viztr/studio-walkthrough.jpg',
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-exterior.jpg',
    ],
    process: [
      { step: 1, title: 'Path Choreography', desc: 'Map continuous human-scale circulation through key spaces.' },
      { step: 2, title: 'Pacing Animatic', desc: 'Verify camera height, turn speed, and sightlines.' },
      { step: 3, title: 'Lighting & Detailing', desc: 'Ensure seamless visual continuity across every doorway.' },
      { step: 4, title: '4K Delivery', desc: 'Mastered film ready for web, showrooms, and presentations.' },
    ],
  },
  'xr-gaussian-splat': {
    title: 'VizSplat — 3D Gaussian Splatting',
    category: 'VizTR XR World',
    badge: 'Spatial Capture',
    heroBadge: 'VizTR XR World · VizSplat',
    heroImage: '/images/viztr/xr-vizsplat.jpg',
    tagline: 'Photorealistic spatial captures authored in SuperSplat and delivered in lightweight browser viewers.',
    description:
      'Capture real-world buildings, heritage sites, and showrooms with true reflections and organic geometry. Authored inside our protected SuperSplat workspace and published to clean web viewers.',
    subtitle: 'Photorealistic radiance-field architecture in the browser',
    capabilities: [
      'Precision SuperSplat cropping, alignment, and artifact cleanup',
      'WebGPU & WebGL2 adaptive browser rendering',
      'Curated camera bookmarks and guided presentation paths',
      'Strict separation between internal editor and public viewer',
    ],
    deliverables: [
      'Cleaned & Compressed .splat / .sog Spatial Asset',
      'Branded Public Viewer URL & QR Code',
      'Curated Camera Presets & Annotations',
      'Mobile Quality-Tier Fallbacks',
    ],
    gallery: [
      '/images/viztr/xr-vizsplat.jpg',
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/hero-pavilion.jpg',
    ],
    faq: [
      {
        q: 'What is VizSplat?',
        a: 'VizSplat is VizTR’s 3D Gaussian Splatting pipeline built around the SuperSplat ecosystem, turning real-world photo or video captures into fast, photorealistic interactive browser scenes.',
      },
      {
        q: 'Does VizSplat work on mobile and desktop browsers?',
        a: 'Yes. We compress and tier assets so modern desktop and mobile browsers render smoothly with WebGPU or WebGL2 fallback.',
      },
    ],
  },
  studioHub: {
    title: 'VizTR Studio',
    category: 'VizTR Studio',
    badge: 'Architectural Visualization',
    heroBadge: 'VizTR Studio · 2 Core Services',
    heroImage: '/images/viztr/hero-pavilion.jpg',
    tagline: 'Photorealistic exterior & interior still renders and cinema-grade architectural films crafted for unbuilt spaces.',
    description:
      'Two specialized architectural visualization pipelines—Still Renders (Exterior & Interior Renders) and Architectural Walkthrough & Animation—engineered for architects and developers.',
    subtitle: 'Still Renders (Exterior & Interior) · Architectural Walkthrough & Animation',
    capabilities: [
      '8K photorealistic exterior and interior still rendering',
      '4K 60fps architectural films and continuous eye-level walkthroughs',
      'Physically calibrated daylight, dusk, and interior lighting',
      'Structured client portal review and revision milestones',
    ],
    deliverables: [
      '8K Print & Digital Exterior & Interior Master Renders',
      '4K Architectural Walkthroughs & Cinema Films',
      'Material & Daylight Comparison Sets',
      'Dedicated Client Workspace Access',
    ],
    gallery: [
      '/images/viztr/studio-exterior.jpg',
      '/images/viztr/studio-interior.jpg',
      '/images/viztr/studio-animation.jpg',
      '/images/viztr/studio-walkthrough.jpg',
    ],
    services: [
      {
        id: 'still-renders',
        title: 'Still Renders',
        desc: 'Exterior & Interior Renders crafted with geographic sun accuracy, tactile material fidelity, and bespoke FF&E staging.',
        features: ['8K Exterior & Interior Stills', 'Custom Millwork & FF&E', 'Day & Dusk Moods', 'Drone Photomontage'],
        href: '/studio/still-renders',
        image: '/images/viztr/studio-exterior.jpg',
      },
      {
        id: 'walkthrough-animation',
        title: 'Architectural Walkthrough & Animation',
        desc: 'Continuous eye-level walkthroughs and cinema-grade 4K architectural films with lighting reveals and sound design.',
        features: ['Eye-Level Choreography', '4K 60fps Master Film', 'Time-of-Day Transitions', 'Room & Social Cutdowns'],
        href: '/studio/walkthrough-animation',
        image: '/images/viztr/studio-animation.jpg',
      },
    ],
  },
  xrHub: {
    title: 'VizTR XR World',
    category: 'VizTR XR World',
    badge: 'Interactive Spatial Platform',
    heroBadge: 'VizTR XR World · 5 Spatial Formats',
    heroImage: '/images/viztr/xr-webxr.jpg',
    tagline: 'Browser-native spatial architecture delivered through branded URLs and QR codes.',
    description:
      'Five production spatial formats—WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat—built on PlayCanvas, Marzipano, and SuperSplat with zero app downloads.',
    subtitle: 'WebXR · WebAR · Virtual Reality · Virtual Tour · VizSplat',
    capabilities: [
      'Zero-install browser launch via branded /experience/[slug] URLs',
      'PlayCanvas real-time 3D, WebAR QuickLook, and headset VR',
      'Marzipano multi-resolution 360° tours with floorplan radar',
      'SuperSplat Gaussian Splatting authored and published cleanly',
    ],
    deliverables: [
      'Branded Public Experience Landing Hub',
      'Print-Ready Vector QR Codes & Embeds',
      'Versioned Cloud Scene Configurations',
      'Device-Aware Fallback Modes',
    ],
    gallery: [
      '/images/viztr/xr-webxr.jpg',
      '/images/viztr/xr-webar.jpg',
      '/images/viztr/xr-vr.jpg',
      '/images/viztr/xr-virtual-tour.jpg',
      '/images/viztr/xr-vizsplat.jpg',
    ],
    services: [
      {
        id: 'webxr',
        title: 'WebXR',
        desc: 'PlayCanvas browser spatial architecture with real-time orbit, hotspots, and XR launch.',
        features: ['Zero-Install URL', 'Material & Daylight Toggles', 'Draco Compressed GLB', 'Desktop & Mobile'],
        href: '/xr-world/webxr',
        image: '/images/viztr/xr-webxr.jpg',
      },
      {
        id: 'webar',
        title: 'WebAR',
        desc: 'Place true-to-scale architectural models on conference tables or live sites via QR.',
        features: ['Android WebXR AR', 'iOS AR QuickLook (USDZ)', 'Desktop 3D Fallback', 'Print Vector QR'],
        href: '/xr-world/webar',
        image: '/images/viztr/xr-webar.jpg',
      },
      {
        id: 'vr',
        title: 'Virtual Reality',
        desc: 'Dedicated headset-ready WebXR VR environments calibrated for 1:1 scale and comfort.',
        features: ['Meta Quest & Vision Pro', '72–90 FPS Baked Light', 'Teleport Waypoints', 'Desktop Fallback'],
        href: '/xr-world/virtual-reality',
        image: '/images/viztr/xr-vr.jpg',
      },
      {
        id: 'virtual-tour',
        title: 'Virtual Tour',
        desc: 'High-resolution 360° navigable architectural tours with hotspots and floorplans.',
        features: ['16K Tiled Panoramas', 'Interactive Floorplan', 'Info Annotations', 'Instant Mobile Load'],
        href: '/xr-world/virtual-tour',
        image: '/images/viztr/xr-virtual-tour.jpg',
      },
      {
        id: 'vizsplat',
        title: 'VizSplat',
        desc: 'Photorealistic 3D Gaussian Splatting captures authored in SuperSplat for lightweight web playback.',
        features: ['SuperSplat Authoring', 'WebGPU & WebGL2', 'Camera Bookmarks', 'Progressive Streaming'],
        href: '/xr-world/vizsplat',
        image: '/images/viztr/xr-vizsplat.jpg',
      },
    ],
  },
  vr: {
    title: 'Virtual Reality',
    category: 'VizTR XR World',
    badge: 'Headset WebXR VR',
    heroBadge: 'VizTR XR World · Virtual Reality',
    heroImage: '/images/viztr/xr-vr.jpg',
    tagline: 'Step inside unbuilt architecture at true 1:1 scale directly from a headset browser.',
    description:
      'Optimized PlayCanvas WebXR VR environments featuring baked photorealistic lighting, teleport waypoints, and automatic guided walkthrough fallbacks for non-VR visitors.',
    subtitle: 'True-scale spatial immersion for Quest, Vision Pro, and PCVR',
    capabilities: [
      '72–90 FPS comfort-calibrated stereoscopic performance',
      'Zero-sideloading browser launch via short URL or QR',
      'Curated teleportation nodes and human-height validation',
      'Graceful desktop 3D fallback for remote stakeholders',
    ],
    deliverables: [
      'Hosted WebXR VR Experience URL',
      'Headset Quick-Launch QR Card',
      'Baked Lighting & Optimized Geometry',
      'Non-VR Fallback Mode',
    ],
    gallery: ['/images/viztr/xr-vr.jpg', '/images/viztr/xr-webxr.jpg', '/images/viztr/studio-walkthrough.jpg'],
    process: [
      { step: 1, title: 'Geometry & Scale Audit', desc: 'Prepare clean 1:1 architectural geometry and collision floors.' },
      { step: 2, title: 'Lightmap Baking', desc: 'Bake realistic global illumination for steady headset frame rates.' },
      { step: 3, title: 'Locomotion & Comfort', desc: 'Configure teleport anchors, spawn views, and controller bindings.' },
      { step: 4, title: 'Publish & Test', desc: 'Verify across standalone headsets and desktop fallback browsers.' },
    ],
  },
  webar: {
    title: 'WebAR',
    category: 'VizTR XR World',
    badge: 'Mobile Surface AR',
    heroBadge: 'VizTR XR World · WebAR',
    heroImage: '/images/viztr/xr-webar.jpg',
    tagline: 'Project true-to-scale architectural models onto tables or real sites with a QR scan.',
    description:
      'Dual-pipeline mobile WebAR combining Android WebXR hit-testing, iOS AR QuickLook (USDZ), and an honest 3D interactive fallback on unsupported desktop browsers.',
    subtitle: 'Instant architectural augmented reality with zero app installs',
    capabilities: [
      '1:1 and architectural table-scale surface placement',
      'Synchronized GLB and USDZ delivery for Android and iOS',
      'Explicit compatibility detection with 3D orbit fallback',
      'Print-ready QR codes for brochures and site signage',
    ],
    deliverables: [
      'Mobile-Optimized GLB + USDZ Models',
      'Branded Launch Page & Print QR Kit',
      'Placement & Scale Calibration',
      'Scan & Engagement Analytics',
    ],
    gallery: ['/images/viztr/xr-webar.jpg', '/images/viztr/xr-webxr.jpg', '/images/viztr/studio-exterior.jpg'],
    process: [
      { step: 1, title: 'Asset Decimation', desc: 'Compress geometry and bake textures for sub-10MB mobile AR.' },
      { step: 2, title: 'Dual Format Export', desc: 'Generate calibrated GLB (Android) and USDZ (iOS QuickLook) packages.' },
      { step: 3, title: 'QR & Branded Hub', desc: 'Publish to your branded experience link with printable QR.' },
      { step: 4, title: 'Cross-Device QA', desc: 'Validate surface tracking on iOS Safari, Android Chrome, and desktop.' },
    ],
  },
  virtualTour: {
    title: 'Virtual Tour',
    category: 'VizTR XR World',
    badge: '360° Marzipano Runtime',
    heroBadge: 'VizTR XR World · Virtual Tour',
    heroImage: '/images/viztr/xr-virtual-tour.jpg',
    tagline: 'Navigate multi-room 360° spaces seamlessly with interactive hotspots and floorplans.',
    description:
      'Multi-resolution Marzipano virtual tours linking photorealistic 8K–16K spherical panoramas with intuitive floorplan radar, material annotations, and instant mobile streaming.',
    subtitle: 'Guided 360° spatial inspection from any browser worldwide',
    capabilities: [
      'Multi-resolution tiled 8K–16K spherical panorama pyramids',
      'Interactive 2D floorplan minimap with directional field-of-view',
      'Navigation hotspots, finish info pins, and embedded media',
      'Instant responsive playback across phones, tablets, and desktops',
    ],
    deliverables: [
      'Hosted Multi-Node 360° Virtual Tour',
      'Synchronized Interactive Floorplan',
      'Website Embed Snippet & QR Code',
      'Scene View Analytics',
    ],
    gallery: ['/images/viztr/xr-virtual-tour.jpg', '/images/viztr/studio-interior.jpg', '/images/viztr/studio-walkthrough.jpg'],
    process: [
      { step: 1, title: 'Node Planning', desc: 'Map optimal 360° camera positions across every floorplan.' },
      { step: 2, title: 'Equirectangular Rendering', desc: 'Render crisp 8K–16K spherical panoramas with matched exposure.' },
      { step: 3, title: 'Tour Authoring', desc: 'Wire navigation links, hotspots, and floorplan radar in Tour Builder.' },
      { step: 4, title: 'Publish & Share', desc: 'Deliver live branded URL, embed snippet, and QR code.' },
    ],
  },
};

export const blogPosts = [
  {
    slug: 'future-of-architectural-visualization',
    title: 'From Still Monograph to Browser-Native Spatial Architecture',
    excerpt:
      'How architectural studios combine photorealistic CGI with zero-install WebXR, Virtual Tours, and Gaussian Splatting.',
    content: [
      'Architectural presentation is no longer limited to static pitch decks or heavy native executables.',
      'By pairing museum-grade Corona still imagery with PlayCanvas WebXR, Marzipano 360° tours, and Viz Splat captures, developers can reach international buyers instantly through a single URL.',
      'The highest-converting project launches treat still visualization and interactive spatial experiences as one unified visual language.',
    ],
    category: 'Architecture & Spatial Web',
    author: 'VizTR Editorial',
    authorRole: 'Spatial Architecture Team',
    date: 'October 2026',
    readTime: '6 min read',
    image: '/images/viztr/hero-pavilion.jpg',
    tags: ['Architecture', 'WebXR', 'CGI', 'Spatial Design'],
  },
  {
    slug: 'mastering-photorealistic-rendering',
    title: 'Calibrating Natural Daylight and Tactile Materials in Interior CGI',
    excerpt:
      'A practical look at measured IES lighting, stone displacement, and editorial framing in high-resolution interior rendering.',
    content: [
      'Photorealism in architectural visualization depends on restraint: authentic material roughness, measured luminaire Kelvin temperatures, and honest natural daylight.',
      'Rather than over-saturating interiors, physically calibrated workflows allow travertine, walnut, linen, and brushed bronze to read with architectural truth.',
    ],
    category: 'VizTR Studio Craft',
    author: 'VizTR Studio',
    authorRole: 'CGI & Lighting Direction',
    date: 'September 2026',
    readTime: '8 min read',
    image: '/images/viztr/studio-interior.jpg',
    tags: ['Interior Rendering', 'Lighting', 'PBR Materials'],
  },
  {
    slug: 'gaussian-splatting-for-architecture',
    title: 'Viz Splat: Bringing Photorealistic Gaussian Splatting to Architectural Web Delivery',
    excerpt:
      'Why 3D Gaussian Splatting excels at glass conservatories, heritage stonework, and real-world site context.',
    content: [
      'Traditional photogrammetry struggles with thin mullions, glass reflections, and organic landscaping.',
      'With SuperSplat authoring and progressive browser viewers, Viz Splat delivers lifelike spatial captures in compact web-ready packages.',
    ],
    category: 'VizTR XR World',
    author: 'VizTR XR Engineering',
    authorRole: 'Spatial Computing Team',
    date: 'August 2026',
    readTime: '7 min read',
    image: '/images/viztr/xr-vizsplat.jpg',
    tags: ['Viz Splat', 'Gaussian Splatting', 'SuperSplat', 'WebGPU'],
  },
];