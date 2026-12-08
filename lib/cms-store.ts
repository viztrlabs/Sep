'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ALL_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';

export interface CMSSEOConfig {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  canonicalUrl?: string;
  noIndex?: boolean;
  ogImage?: string;
}

export interface CMSPageItem {
  id: string;
  title: string;
  slug: string;
  status: 'published' | 'draft';
  category: string;
  templateName?: string;
  publishedAt: string;
  updatedAt: string;
  author: string;
  seo: CMSSEOConfig;
  contentSummary: string;
  sectionsCount: number;
  viewCount: number;
}

export interface CMSBlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string[];
  author: string;
  authorRole: string;
  date: string;
  readTime: string;
  image: string;
  status: 'published' | 'draft';
  featured: boolean;
  tags: string[];
  seo: CMSSEOConfig;
}

export interface CMSService {
  id: string;
  name: string;
  slug: string;
  category: 'studio' | 'xr-world';
  heroBadge: string;
  tagline: string;
  description: string;
  heroImage: string;
  status: 'published' | 'draft';
  priceStartingFrom: string;
  timeline: string;
  capabilities: string[];
  deliverables: string[];
  seo: CMSSEOConfig;
}

export interface CMSPackage {
  id: string;
  name: string;
  slug: string;
  audience: string;
  division: 'studio' | 'xr-world' | 'combined';
  price: string;
  billingCadence: string;
  turnaround: string;
  summary: string;
  deliverables: string[];
  featured: boolean;
  status: 'published' | 'draft';
  ctaLabel: string;
  ctaUrl: string;
  seo: CMSSEOConfig;
}

export interface CMSProject {
  id: string;
  title: string;
  slug: string;
  client: string;
  category: string;
  year: string;
  coverImage: string;
  gallery: string[];
  status: 'published' | 'draft';
  featured: boolean;
  model3dUrl?: string;
  description: string;
  location: string;
  seo: CMSSEOConfig;
}

export interface CMSTestimonial {
  id: string;
  clientName: string;
  role: string;
  company: string;
  project?: string;
  quote: string;
  rating: number;
  isVisible: boolean;
  createdAt: string;
}

export interface CMSMediaItem {
  id: string;
  name: string;
  url: string;
  originalUrl?: string;
  type: 'image' | 'video' | 'icon' | 'model';
  format: string;
  sizeBytes: number;
  dimensions?: string;
  tags: string[];
  isPlaceholder?: boolean;
  uploadedAt: string;
}

export interface CMSNavChild {
  id: string;
  label: string;
  url: string;
  badge?: string;
}

export interface CMSNavItem {
  id: string;
  label: string;
  url: string;
  isExternal: boolean;
  isVisible: boolean;
  order: number;
  badge?: string;
  children?: CMSNavChild[];
}

export interface CMSSocialLink {
  id: string;
  platform: string;
  url: string;
  handle: string;
  isVisible: boolean;
  order: number;
}

export type HomepageSectionKey =
  | 'hero'
  | 'proof-strip'
  | 'service-showcase'
  | 'studio'
  | 'xr-world'
  | 'portfolio'
  | 'industry-solutions'
  | 'packages'
  | 'testimonials'
  | 'platform-process'
  | 'track-project'
  | 'custom-blocks'
  | 'final-cta';

export interface CMSSectionOrderItem {
  id: HomepageSectionKey | string;
  name: string;
  description: string;
  isVisible: boolean;
}

export interface CMSThemeCustomization {
  colorPalette: {
    primary: string;
    accent: string;
    background: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    headingScale: string;
  };
  layoutMode: 'High Density (Studio)' | 'Spaced Architectural' | 'Ultra-wide 1600px';
  sectionOrder: CMSSectionOrderItem[];
}

export interface CMSFormSettings {
  adminNotificationEmail: string;
  sendUserAutoReply: boolean;
  approvalWorkflowEnabled: boolean;
  googleFormsEnabled: boolean;
  googleFormsUrl: string;
}

export type BuilderElementKind = 'heading' | 'text' | 'button' | 'image' | 'video';
export type BuilderAnimationPreset =
  | 'none'
  | 'fade-up'
  | 'slide-left'
  | 'zoom-in'
  | 'hover-lift'
  | 'ken-burns';

export interface CMSBuilderElement {
  id: string;
  pageId: string;
  kind: BuilderElementKind;
  label: string;
  content: string;
  fontFamily: string;
  fontSizePx: number;
  color: string;
  backgroundColor?: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
  linkUrl?: string;
  openInNewTab?: boolean;
  buttonStyle?: 'primary' | 'outline' | 'ghost';
  mediaUrl?: string;
  mediaAlt?: string;
  animation: BuilderAnimationPreset;
  isVisible: boolean;
}

export function sanitizeSafeUrl(raw: string | undefined | null, fallback = '#'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function isValidGoogleFormsUrl(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'docs.google.com' || parsed.hostname === 'forms.gle')
    );
  } catch {
    return false;
  }
}

const DEFAULT_PAGES: CMSPageItem[] = [
  {
    id: 'pg-home',
    title: 'Home — VizTR Architectural Visualization & XR',
    slug: '/',
    status: 'published',
    category: 'core',
    publishedAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-11-26T10:00:00Z',
    author: 'Elena Rostova',
    seo: {
      metaTitle: 'VizTR — Architectural Visualization Studio & XR World Platform',
      metaDescription:
        'Photorealistic Still Renders, Architectural Walkthrough & Animation, WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat captures for developers and architects.',
      keywords: ['architectural rendering', 'still renders', 'walkthrough animation', 'webxr', 'webar', 'vizsplat'],
      canonicalUrl: 'https://viztr.studio/',
      noIndex: false,
      ogImage: '/images/viztr/hero-pavilion.jpg',
    },
    contentSummary: 'Flagship architectural showcase uniting VizTR Studio (2 services) and XR World (5 services).',
    sectionsCount: 10,
    viewCount: 18420,
  },
  {
    id: 'pg-studio',
    title: 'VizTR Studio Division',
    slug: '/studio',
    status: 'published',
    category: 'division',
    publishedAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-11-25T14:20:00Z',
    author: 'Elena Rostova',
    seo: {
      metaTitle: 'VizTR Studio — Still Renders & Architectural Walkthrough & Animation',
      metaDescription: '8K Exterior & Interior Still Renders and 4K 60fps Architectural Walkthrough & Animation films.',
      keywords: ['still renders', 'interior rendering', 'exterior rendering', 'architectural animation'],
      canonicalUrl: 'https://viztr.studio/studio',
      noIndex: false,
      ogImage: '/images/viztr/studio-exterior.jpg',
    },
    contentSummary: 'Consolidated Studio division overview for Still Renders and Walkthrough & Animation.',
    sectionsCount: 5,
    viewCount: 7210,
  },
  {
    id: 'pg-xr-world',
    title: 'VizTR XR World Division',
    slug: '/xr-world',
    status: 'published',
    category: 'division',
    publishedAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-11-25T15:00:00Z',
    author: 'Chloe Zhang',
    seo: {
      metaTitle: 'VizTR XR World — WebXR, WebAR, VR, Virtual Tour & VizSplat',
      metaDescription: 'Zero-install browser spatial experiences across WebXR, WebAR, Virtual Reality, 360 Virtual Tour, and VizSplat.',
      keywords: ['webxr', 'webar', 'virtual reality', 'virtual tour', 'vizsplat', 'gaussian splatting'],
      canonicalUrl: 'https://viztr.studio/xr-world',
      noIndex: false,
      ogImage: '/images/viztr/xr-webxr.jpg',
    },
    contentSummary: 'Interactive hub for all 5 browser-native XR World spatial delivery formats.',
    sectionsCount: 6,
    viewCount: 9380,
  },
  {
    id: 'pg-portfolio',
    title: 'Selected Portfolio Archive',
    slug: '/portfolio',
    status: 'published',
    category: 'portfolio',
    publishedAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-11-24T11:30:00Z',
    author: 'Kenji Takahashi',
    seo: {
      metaTitle: 'Architectural Visualization & XR Portfolio | VizTR',
      metaDescription: 'Filter curated real estate and architectural commissions across all 7 VizTR Studio and XR World services.',
      keywords: ['architectural portfolio', 'cgi case studies', 'real estate visualization'],
      canonicalUrl: 'https://viztr.studio/portfolio',
      noIndex: false,
      ogImage: '/images/viztr/studio-interior.jpg',
    },
    contentSummary: 'Filterable commission gallery with interactive Lightbox, 360 panorama, and 3D orbit previews.',
    sectionsCount: 4,
    viewCount: 11290,
  },
  {
    id: 'pg-track',
    title: 'Client Project Tracking Portal',
    slug: '/track-project',
    status: 'published',
    category: 'portal',
    publishedAt: '2026-10-12T09:00:00Z',
    updatedAt: '2026-11-26T08:00:00Z',
    author: 'Elena Rostova',
    seo: {
      metaTitle: 'Track Your Architectural Visualization Project | VizTR',
      metaDescription: 'Enter your VizTR project ID to inspect live milestone progress, clay previews, and signed deliverables.',
      keywords: ['project tracking', 'client portal', 'architectural milestones'],
      canonicalUrl: 'https://viztr.studio/track-project',
      noIndex: false,
      ogImage: '/images/viztr/xr-virtual-tour.jpg',
    },
    contentSummary: 'Frontend client milestone lookup and deliverable tracking portal.',
    sectionsCount: 3,
    viewCount: 4610,
  },
  {
    id: 'pg-contact',
    title: 'Contact & Request Quote',
    slug: '/contact',
    status: 'published',
    category: 'conversion',
    publishedAt: '2026-10-01T09:00:00Z',
    updatedAt: '2026-11-26T09:15:00Z',
    author: 'Elena Rostova',
    seo: {
      metaTitle: 'Start Your Visualization or XR Commission | VizTR',
      metaDescription: 'Request an itemized quote across VizTR Studio and XR World services with 24-hour director turnaround.',
      keywords: ['architectural quote', 'contact rendering studio', 'cgi proposal'],
      canonicalUrl: 'https://viztr.studio/contact',
      noIndex: false,
      ogImage: '/images/viztr/studio-animation.jpg',
    },
    contentSummary: 'Direct inquiry intake, service selector, NDA assurances, and studio locations.',
    sectionsCount: 4,
    viewCount: 6180,
  },
];

const DEFAULT_BLOG_POSTS: CMSBlogPost[] = [
  {
    id: 'blog-1',
    title: 'Calibrating Nordic Blue-Hour Lighting for Coastal Concrete Architecture',
    slug: 'nordic-blue-hour-lighting-calibration',
    category: 'Still Renders',
    excerpt: 'How physically measured IES fixtures and twilight atmospheric scattering elevate pre-sales architectural stills.',
    content: [
      'Balanced twilight visualization hinges on matching interior color temperature (2700K–3000K) against an accurate geographic sky dome.',
      'By calibrating glazing reflectance and board-formed concrete roughness maps, residential towers read as tactile structures rather than synthetic renders.',
    ],
    author: 'Kenji Takahashi',
    authorRole: 'Lead Lighting & Still Artist',
    date: 'November 18, 2026',
    readTime: '6 min read',
    image: '/images/viztr/hero-pavilion.jpg',
    status: 'published',
    featured: true,
    tags: ['Still Renders', 'Lighting', 'IES', 'ACES'],
    seo: {
      metaTitle: 'Calibrating Blue-Hour Architectural Lighting | VizTR Journal',
      metaDescription: 'Lighting methodology for photorealistic twilight exterior and interior architectural renders.',
      keywords: ['twilight architectural rendering', 'ies lighting', 'still renders'],
      canonicalUrl: 'https://viztr.studio/blog/nordic-blue-hour-lighting-calibration',
    },
  },
  {
    id: 'blog-2',
    title: 'Zero-Install WebAR & WebXR: Selling Unbuilt Residences via QR Code',
    slug: 'zero-install-webar-webxr-pre-sales',
    category: 'XR World',
    excerpt: 'Why real estate developers are replacing heavy native apps with instant browser-native WebXR and AR Quick Look twins.',
    content: [
      'When international buyers scan a brochure QR code and inspect a scale architectural tower on their desk in under four seconds, conversion friction drops dramatically.',
      'Draco-compressed GLB meshes paired with automatic iOS Quick Look and Android WebXR fallbacks deliver consistent frame rates on every phone.',
    ],
    author: 'Chloe Zhang',
    authorRole: 'WebXR / Spatial Lead',
    date: 'November 11, 2026',
    readTime: '5 min read',
    image: '/images/viztr/xr-webar.jpg',
    status: 'published',
    featured: false,
    tags: ['WebAR', 'WebXR', 'Real Estate', 'QR'],
    seo: {
      metaTitle: 'Zero-Install WebAR & WebXR for Real Estate Pre-Sales | VizTR',
      metaDescription: 'How QR-launched WebAR scale models and browser WebXR accelerate off-plan property sales.',
      keywords: ['webar architecture', 'webxr real estate', 'qr ar model'],
      canonicalUrl: 'https://viztr.studio/blog/zero-install-webar-webxr-pre-sales',
    },
  },
  {
    id: 'blog-3',
    title: 'VizSplat 3D Gaussian Splatting for Heritage & Courtyard Documentation',
    slug: 'vizsplat-gaussian-splatting-architecture',
    category: 'VizSplat',
    excerpt: 'Capturing complex stonework, foliage, and natural daylight reflections at 60fps directly inside a standard web browser.',
    content: [
      'Traditional photogrammetry struggles with thin botanical canopies, wrought-iron balustrades, and specular water basins.',
      'Compressed .spz Gaussian Splat captures preserve subtle view-dependent reflections while streaming cleanly over mobile broadband.',
    ],
    author: 'Damon Morales',
    authorRole: 'VizSplat & Photogrammetry Lead',
    date: 'November 4, 2026',
    readTime: '7 min read',
    image: '/images/viztr/xr-vizsplat.jpg',
    status: 'published',
    featured: false,
    tags: ['VizSplat', 'Gaussian Splatting', 'WebGPU'],
    seo: {
      metaTitle: 'VizSplat 3D Gaussian Splatting in Architecture | VizTR',
      metaDescription: 'Stream photorealistic 3D Gaussian Splat architectural captures on the web with VizSplat.',
      keywords: ['gaussian splatting architecture', 'vizsplat', 'spz web viewer'],
      canonicalUrl: 'https://viztr.studio/blog/vizsplat-gaussian-splatting-architecture',
    },
  },
];

const DEFAULT_SERVICES: CMSService[] = ALL_SERVICES.map((svc, idx) => ({
  id: `svc-${svc.id}`,
  name: svc.title,
  slug: svc.slug,
  category: svc.division,
  heroBadge: `${svc.number} · ${svc.divisionLabel}`,
  tagline: svc.subtitle,
  description: svc.description,
  heroImage: svc.image,
  status: 'published',
  priceStartingFrom: idx === 0 ? 'From $1,200 / still' : idx === 1 ? 'From $4,500 / film' : 'From $3,800 / experience',
  timeline: svc.turnaround,
  capabilities: [...svc.capabilities],
  deliverables: [...svc.deliverables],
  seo: {
    metaTitle: `${svc.title} | ${svc.divisionLabel} — VizTR`,
    metaDescription: svc.subtitle,
    keywords: [svc.title.toLowerCase(), svc.division, 'viztr'],
    canonicalUrl: `https://viztr.studio${svc.href}`,
  },
}));

const DEFAULT_PACKAGES: CMSPackage[] = [
  {
    id: 'pkg-essential-stills',
    name: 'Essential Still Suite',
    slug: 'essential-still-suite',
    audience: 'For bespoke residences & architectural competitions',
    division: 'studio',
    price: '$4,800',
    billingCadence: 'Fixed Milestone · 4–6 Days',
    turnaround: '4–6 Business Days',
    summary: 'Curated Exterior & Interior Still Renders calibrated with physical sun paths, bespoke materials, and 8K print mastering.',
    deliverables: [
      '4 × 8K UHD Exterior & Interior Still Renders',
      'Daylight + Golden Hour lighting edition on hero view',
      '2 structured clay & material review rounds',
      'Live client milestone tracking & signed archive',
    ],
    featured: false,
    status: 'published',
    ctaLabel: 'Inquire Essential Suite',
    ctaUrl: '/request-quote?package=Essential+Still+Suite&service=Still+Renders',
    seo: {
      metaTitle: 'Essential Still Suite Package | VizTR Studio',
      metaDescription: 'Four 8K architectural Exterior and Interior still renders delivered in 4–6 business days.',
      keywords: ['architectural render package', 'still renders pricing', 'viztr studio'],
    },
  },
  {
    id: 'pkg-developer-launch',
    name: 'Developer Launch Bundle',
    slug: 'developer-launch-bundle',
    audience: 'For luxury residential & hospitality pre-sales',
    division: 'combined',
    price: '$14,500',
    billingCadence: 'Fixed Milestone · 2–3 Weeks',
    turnaround: '2–3 Weeks',
    summary: 'Complete pre-sales visual arsenal combining 8K Still Renders, a 60s 4K Architectural Walkthrough Film, and a 360° Virtual Tour.',
    deliverables: [
      '8 × 8K Exterior & Interior Hero Stills',
      '60-Second 4K 60fps Walkthrough & Cinema Film',
      'Interactive 16K 360° Virtual Tour (Browser & QR)',
      'Dedicated Project Director & Client Portal Workspace',
    ],
    featured: true,
    status: 'published',
    ctaLabel: 'Commission Launch Bundle',
    ctaUrl: '/request-quote?package=Developer+Launch+Bundle&service=Architectural+Walkthrough+%26+Animation',
    seo: {
      metaTitle: 'Developer Launch Bundle | VizTR Studio + XR World',
      metaDescription: 'Stills, 4K architectural film, and interactive 360 Virtual Tour tailored for property launches.',
      keywords: ['developer visualization bundle', 'walkthrough package', 'virtual tour pricing'],
    },
  },
  {
    id: 'pkg-spatial-xr',
    name: 'Full Spatial XR Flagship',
    slug: 'full-spatial-xr-flagship',
    audience: 'For masterplans, sales galleries & global investors',
    division: 'xr-world',
    price: '$26,000',
    billingCadence: 'Custom Retainer · 3–5 Weeks',
    turnaround: '3–5 Weeks',
    summary: 'End-to-end interactive spatial ecosystem uniting WebXR, QR-launched WebAR scale models, 1:1 Virtual Reality, and VizSplat capture.',
    deliverables: [
      'Browser-native WebXR & QR WebAR (iOS + Android)',
      '1:1 Headset-Ready WebXR Virtual Reality Build',
      'VizSplat 3D Gaussian Splat Site Context Capture',
      'Branded /experience/[slug] Hub + Analytics Telemetry',
    ],
    featured: false,
    status: 'published',
    ctaLabel: 'Scope Spatial Flagship',
    ctaUrl: '/request-quote?package=Full+Spatial+XR+Flagship&service=WebXR',
    seo: {
      metaTitle: 'Full Spatial XR Flagship Package | VizTR XR World',
      metaDescription: 'Enterprise WebXR, WebAR, VR, and VizSplat digital twin delivery for flagship developments.',
      keywords: ['webxr package', 'webar real estate', 'spatial digital twin'],
    },
  },
];

const DEFAULT_PROJECTS: CMSProject[] = portfolioProjects.slice(0, 6).map((p) => ({
  id: p.id,
  title: p.title,
  slug: p.id,
  client: p.client,
  category: p.categoryLabel,
  year: p.year,
  coverImage: p.featuredImage,
  gallery: [...p.galleryImages],
  status: 'published',
  featured: true,
  model3dUrl: p.model3d || undefined,
  description: p.shortDescription,
  location: p.location,
  seo: {
    metaTitle: `${p.title} — ${p.categoryLabel} | VizTR`,
    metaDescription: p.shortDescription,
    keywords: [...p.tags],
  },
}));

const DEFAULT_TESTIMONIALS: CMSTestimonial[] = [
  {
    id: 'test-1',
    clientName: 'Henrik Solberg',
    role: 'Founding Partner',
    company: 'Nordic Monolith Architects',
    project: 'Nordic Cliffside Pavilion',
    quote:
      'Replacing static presentation decks with VizTR’s twilight Still Renders and browser WebXR cut our investor sign-off cycle from eleven weeks to three.',
    rating: 5,
    isVisible: true,
    createdAt: '2026-10-18T12:00:00Z',
  },
  {
    id: 'test-2',
    clientName: 'Amira Al-Mansoor',
    role: 'VP of Development Marketing',
    company: 'Vance Luxury Developments',
    project: 'Azure Horizon Residences',
    quote:
      'Every penthouse buyer scanned the WebAR tabletop model directly from our brochure—42% of Phase 1 reservations closed before excavation began.',
    rating: 5,
    isVisible: true,
    createdAt: '2026-11-02T09:30:00Z',
  },
  {
    id: 'test-3',
    clientName: 'Marcus Sterling',
    role: 'Design Director',
    company: 'Apex Spatial Group',
    project: 'Harbor Cultural Beacon',
    quote:
      'The transparent client project tracker let our lighting engineers comment directly on whitecard passes without endless email chains.',
    rating: 5,
    isVisible: true,
    createdAt: '2026-11-15T16:45:00Z',
  },
];

const DEFAULT_MEDIA: CMSMediaItem[] = [
  {
    id: 'med-hero',
    name: 'hero-pavilion.jpg',
    url: '/images/viztr/hero-pavilion.jpg',
    originalUrl: '/images/viztr/hero-pavilion.jpg',
    type: 'image',
    format: 'JPG 8K',
    sizeBytes: 3420000,
    dimensions: '3840 × 2160',
    tags: ['hero', 'exterior', 'still-renders'],
    isPlaceholder: false,
    uploadedAt: '2026-10-01T10:00:00Z',
  },
  {
    id: 'med-ext',
    name: 'studio-exterior.jpg',
    url: '/images/viztr/studio-exterior.jpg',
    originalUrl: '/images/viztr/studio-exterior.jpg',
    type: 'image',
    format: 'JPG 8K',
    sizeBytes: 2980000,
    dimensions: '3840 × 2160',
    tags: ['studio', 'exterior', 'villa'],
    isPlaceholder: false,
    uploadedAt: '2026-10-02T10:00:00Z',
  },
  {
    id: 'med-int',
    name: 'studio-interior.jpg',
    url: '/images/viztr/studio-interior.jpg',
    originalUrl: '/images/viztr/studio-interior.jpg',
    type: 'image',
    format: 'JPG 8K',
    sizeBytes: 2740000,
    dimensions: '3840 × 2160',
    tags: ['studio', 'interior', 'penthouse'],
    isPlaceholder: false,
    uploadedAt: '2026-10-03T10:00:00Z',
  },
  {
    id: 'med-anim',
    name: 'studio-animation.jpg',
    url: '/images/viztr/studio-animation.jpg',
    originalUrl: '/images/viztr/studio-animation.jpg',
    type: 'image',
    format: 'JPG 4K',
    sizeBytes: 2510000,
    dimensions: '3840 × 2160',
    tags: ['studio', 'animation', 'walkthrough'],
    isPlaceholder: false,
    uploadedAt: '2026-10-04T10:00:00Z',
  },
  {
    id: 'med-webxr',
    name: 'xr-webxr.jpg',
    url: '/images/viztr/xr-webxr.jpg',
    originalUrl: '/images/viztr/xr-webxr.jpg',
    type: 'image',
    format: 'JPG 4K',
    sizeBytes: 2150000,
    dimensions: '3840 × 2160',
    tags: ['xr-world', 'webxr', 'spatial'],
    isPlaceholder: false,
    uploadedAt: '2026-10-05T10:00:00Z',
  },
  {
    id: 'med-webar',
    name: 'xr-webar.jpg',
    url: '/images/viztr/xr-webar.jpg',
    originalUrl: '/images/viztr/xr-webar.jpg',
    type: 'image',
    format: 'JPG 4K',
    sizeBytes: 2340000,
    dimensions: '3840 × 2160',
    tags: ['xr-world', 'webar', 'ar'],
    isPlaceholder: false,
    uploadedAt: '2026-10-06T10:00:00Z',
  },
  {
    id: 'med-splat',
    name: 'xr-vizsplat.jpg',
    url: '/images/viztr/xr-vizsplat.jpg',
    originalUrl: '/images/viztr/xr-vizsplat.jpg',
    type: 'image',
    format: 'JPG 4K',
    sizeBytes: 2620000,
    dimensions: '3840 × 2160',
    tags: ['xr-world', 'vizsplat', 'splat'],
    isPlaceholder: false,
    uploadedAt: '2026-10-07T10:00:00Z',
  },
  {
    id: 'med-reel',
    name: 'viztr-architectural-showreel-4k.mp4',
    url: '/images/viztr/studio-walkthrough.jpg',
    originalUrl: '/images/viztr/studio-walkthrough.jpg',
    type: 'video',
    format: 'MP4 4K60',
    sizeBytes: 48200000,
    dimensions: '3840 × 2160',
    tags: ['video', 'showreel', 'walkthrough'],
    isPlaceholder: false,
    uploadedAt: '2026-10-08T10:00:00Z',
  },
];

const DEFAULT_NAV_MENU: CMSNavItem[] = [
  {
    id: 'nav-studio',
    label: 'Studio',
    url: '/studio',
    isExternal: false,
    isVisible: true,
    order: 1,
    children: [
      { id: 'nav-studio-1', label: '01. Still Renders', url: '/studio/still-renders' },
      { id: 'nav-studio-2', label: '02. Architectural Walkthrough & Animation', url: '/studio/walkthrough-animation' },
    ],
  },
  {
    id: 'nav-xr',
    label: 'XR World',
    url: '/xr-world',
    isExternal: false,
    isVisible: true,
    order: 2,
    children: [
      { id: 'nav-xr-1', label: '01. WebXR', url: '/xr-world/webxr' },
      { id: 'nav-xr-2', label: '02. WebAR', url: '/xr-world/webar' },
      { id: 'nav-xr-3', label: '03. Virtual Reality', url: '/xr-world/virtual-reality' },
      { id: 'nav-xr-4', label: '04. Virtual Tour', url: '/xr-world/virtual-tour' },
      { id: 'nav-xr-5', label: '05. VizSplat', url: '/xr-world/vizsplat' },
    ],
  },
  { id: 'nav-packages', label: 'Packages', url: '/packages', isExternal: false, isVisible: true, order: 3 },
  { id: 'nav-portfolio', label: 'Portfolio', url: '/portfolio', isExternal: false, isVisible: true, order: 4 },
  { id: 'nav-about', label: 'About', url: '/about', isExternal: false, isVisible: true, order: 5 },
  {
    id: 'nav-contact',
    label: 'Contact',
    url: '/contact',
    isExternal: false,
    isVisible: true,
    order: 6,
    children: [
      { id: 'nav-contact-consult', label: 'Book Consultation', url: '/book-consultation' },
      { id: 'nav-contact-page', label: 'Contact', url: '/contact' },
    ],
  },
];

const DEFAULT_SOCIAL_LINKS: CMSSocialLink[] = [
  { id: 'soc-ig', platform: 'Instagram', url: 'https://instagram.com/viztr_official', handle: '@viztr_official', isVisible: true, order: 1 },
  { id: 'soc-x', platform: 'Twitter', url: 'https://x.com/viztr_official', handle: '@viztr_official', isVisible: true, order: 2 },
  { id: 'soc-li', platform: 'LinkedIn', url: 'https://linkedin.com/in/viztrofficial', handle: 'in/viztrofficial', isVisible: true, order: 3 },
  { id: 'soc-yt', platform: 'YouTube', url: 'https://www.youtube.com/@VizTR_Official', handle: '@VizTR_Official', isVisible: true, order: 4 },
  { id: 'soc-fb', platform: 'Facebook', url: 'https://facebook.com/profile.php?id=61581506345579', handle: 'VizTR Studio', isVisible: true, order: 5 },
];

const DEFAULT_THEME: CMSThemeCustomization = {
  colorPalette: {
    primary: '#63D7E8',
    accent: '#0B7A8C',
    background: '#101316',
  },
  typography: {
    headingFont: 'Manrope',
    bodyFont: 'Plus Jakarta Sans',
    headingScale: 'High (1.333)',
  },
  layoutMode: 'Spaced Architectural',
  sectionOrder: [
    { id: 'hero', name: 'Hero Banner', description: 'Full-bleed architectural hero and primary CTAs', isVisible: true },
    { id: 'proof-strip', name: 'Capability Metrics Strip', description: '4-column studio & XR capability summary', isVisible: true },
    { id: 'service-showcase', name: 'Synchronized Service Showcase', description: 'Interactive Studio and XR World sliding service cards', isVisible: true },
    { id: 'portfolio', name: 'Selected Portfolio Archive', description: 'Filterable commission cards with Lightbox, 360° & 3D', isVisible: true },
    { id: 'industry-solutions', name: 'Industry Solutions Matrix', description: 'Sector-specific visualization workflows for architects, developers & studios', isVisible: true },
    { id: 'testimonials', name: 'Client Testimonials', description: 'Attributable quotes from architects and real estate developers', isVisible: true },
    { id: 'platform-process', name: 'Central Platform & Process', description: 'End-to-end delivery flow and studio process stages', isVisible: true },
    { id: 'track-project', name: 'Live Client Project Tracker', description: 'Frontend project ID lookup connecting to milestone tracking', isVisible: true },
    { id: 'custom-blocks', name: 'Live Builder Custom Elements', description: 'Animated headings, rich copy, buttons, images & videos created in Live Editor', isVisible: true },
    { id: 'final-cta', name: 'Final Conversion Banner', description: 'Full-width project quote & consultation call to action', isVisible: true },
  ],
};

const DEFAULT_FORM_SETTINGS: CMSFormSettings = {
  adminNotificationEmail: 'viztr.studio@gmail.com',
  sendUserAutoReply: true,
  approvalWorkflowEnabled: true,
  googleFormsEnabled: false,
  googleFormsUrl: '',
};

const DEFAULT_BUILDER_ELEMENTS: CMSBuilderElement[] = [
  {
    id: 'blk-1',
    pageId: 'home',
    kind: 'heading',
    label: 'Editorial Studio Callout',
    content: 'Architectural Campaigns Built for Fast Global Launches',
    fontFamily: 'Manrope',
    fontSizePx: 30,
    color: '#F3F0E9',
    bold: true,
    italic: false,
    underline: false,
    align: 'left',
    animation: 'fade-up',
    isVisible: true,
  },
  {
    id: 'blk-2',
    pageId: 'home',
    kind: 'text',
    label: 'Studio Narrative Copy',
    content:
      'Every still image, walkthrough film, and mobile AR preview is delivered on one shared timeline with clear milestone approvals in your client portal.',
    fontFamily: 'Plus Jakarta Sans',
    fontSizePx: 16,
    color: '#D6DADF',
    bold: false,
    italic: false,
    underline: false,
    align: 'left',
    linkUrl: '/process',
    openInNewTab: false,
    animation: 'slide-left',
    isVisible: true,
  },
  {
    id: 'blk-3',
    pageId: 'home',
    kind: 'button',
    label: 'Primary Custom CTA',
    content: 'Book Consultation',
    fontFamily: 'Manrope',
    fontSizePx: 14,
    color: '#101316',
    backgroundColor: '#63D7E8',
    bold: true,
    italic: false,
    underline: false,
    align: 'left',
    linkUrl: '/book-consultation',
    openInNewTab: false,
    buttonStyle: 'primary',
    animation: 'hover-lift',
    isVisible: true,
  },
  {
    id: 'blk-4',
    pageId: 'home',
    kind: 'image',
    label: 'Featured Architectural Plate',
    content: 'Double-Height Travertine Penthouse Salon — 8K Still Render',
    fontFamily: 'Plus Jakarta Sans',
    fontSizePx: 13,
    color: '#D5DDE3',
    bold: false,
    italic: false,
    underline: false,
    align: 'left',
    mediaUrl: '/images/viztr/studio-interior.jpg',
    mediaAlt: 'Double-Height Travertine Penthouse Salon 8K Still Render',
    animation: 'ken-burns',
    isVisible: true,
  },
];

function reorderArray<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export interface CMSStoreState {
  pages: CMSPageItem[];
  blogPosts: CMSBlogPost[];
  services: CMSService[];
  packages: CMSPackage[];
  projects: CMSProject[];
  mediaLibrary: CMSMediaItem[];
  navigationMenu: CMSNavItem[];
  socialLinks: CMSSocialLink[];
  testimonials: CMSTestimonial[];
  themeCustomization: CMSThemeCustomization;
  formSettings: CMSFormSettings;
  builderElements: CMSBuilderElement[];
  lastSyncedAt: string | null;

  addPage: (item: CMSPageItem) => void;
  updatePage: (id: string, patch: Partial<CMSPageItem>) => void;
  bulkUpdatePagesStatus: (ids: string[], status: 'published' | 'draft') => void;
  deletePage: (id: string) => void;
  loadPageTemplate: (templateId: string) => CMSPageItem | null;
  toggleSectionVisibility: (sectionId: string) => void;
  reorderSections: (fromIdx: number, toIdx: number) => void;
  setSectionOrder: (nextOrder: CMSSectionOrderItem[]) => void;

  addBlogPost: (item: CMSBlogPost) => void;
  updateBlogPost: (id: string, patch: Partial<CMSBlogPost>) => void;
  deleteBlogPost: (id: string) => void;

  addService: (item: CMSService) => void;
  updateService: (id: string, patch: Partial<CMSService>) => void;
  deleteService: (id: string) => void;

  addPackage: (item: CMSPackage) => void;
  updatePackage: (id: string, patch: Partial<CMSPackage>) => void;
  deletePackage: (id: string) => void;

  addProject: (item: CMSProject) => void;
  updateProject: (id: string, patch: Partial<CMSProject>) => void;
  deleteProject: (id: string) => void;

  addMediaItem: (item: CMSMediaItem) => void;
  deleteMediaItem: (id: string) => void;
  replaceWithPlaceholder: (id: string) => void;
  restoreOriginalMedia: (id: string, fallbackUrl?: string) => void;

  addNavItem: (item: CMSNavItem) => void;
  updateNavItem: (id: string, patch: Partial<CMSNavItem>) => void;
  deleteNavItem: (id: string) => void;
  reorderNavItems: (fromIdx: number, toIdx: number) => void;
  toggleNavItemVisibility: (id: string) => void;

  addSocialLink: (item: CMSSocialLink) => void;
  updateSocialLink: (id: string, patch: Partial<CMSSocialLink>) => void;
  deleteSocialLink: (id: string) => void;
  reorderSocialLinks: (fromIdx: number, toIdx: number) => void;
  toggleSocialVisibility: (id: string) => void;

  addTestimonial: (item: CMSTestimonial) => void;
  updateTestimonial: (id: string, patch: Partial<CMSTestimonial>) => void;
  deleteTestimonial: (id: string) => void;
  toggleTestimonialVisibility: (id: string) => void;

  updateThemeCustomization: (patch: Partial<CMSThemeCustomization>) => void;
  updateFormSettings: (patch: Partial<CMSFormSettings>) => void;

  addBuilderElement: (el: Omit<CMSBuilderElement, 'id'>) => string;
  updateBuilderElement: (id: string, patch: Partial<CMSBuilderElement>) => void;
  deleteBuilderElement: (id: string) => void;
  duplicateBuilderElement: (id: string) => string | null;
  moveBuilderElement: (id: string, direction: 'up' | 'down') => void;

  hydrateFromServer: (payload: Partial<CMSStoreState>) => void;
  resetToDefaults: () => void;
}

const INITIAL_DATA = {
  pages: DEFAULT_PAGES,
  blogPosts: DEFAULT_BLOG_POSTS,
  services: DEFAULT_SERVICES,
  packages: DEFAULT_PACKAGES,
  projects: DEFAULT_PROJECTS,
  mediaLibrary: DEFAULT_MEDIA,
  navigationMenu: DEFAULT_NAV_MENU,
  socialLinks: DEFAULT_SOCIAL_LINKS,
  testimonials: DEFAULT_TESTIMONIALS,
  themeCustomization: DEFAULT_THEME,
  formSettings: DEFAULT_FORM_SETTINGS,
  builderElements: DEFAULT_BUILDER_ELEMENTS,
  lastSyncedAt: null as string | null,
};

export const useCMSStore = create<CMSStoreState>()(
  persist(
    (set, get) => ({
      ...INITIAL_DATA,

      addPage: (item) =>
        set((s) => ({
          pages: [
            ...s.pages,
            {
              ...item,
              id: item.id || `pg-${Date.now()}`,
              updatedAt: new Date().toISOString(),
            },
          ],
        })),
      updatePage: (id, patch) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          ),
        }));
        broadcastCMSLiveUpdate({ pages: get().pages });
      },
      bulkUpdatePagesStatus: (ids, status) => {
        if (!ids.length) return;
        const targetSet = new Set(ids);
        const now = new Date().toISOString();
        set((s) => ({
          pages: s.pages.map((p) =>
            targetSet.has(p.id)
              ? {
                  ...p,
                  status,
                  updatedAt: now,
                  publishedAt: status === 'published' ? p.publishedAt || now : p.publishedAt,
                }
              : p
          ),
        }));
        broadcastCMSLiveUpdate({ pages: get().pages });
      },
      deletePage: (id) => set((s) => ({ pages: s.pages.filter((p) => p.id !== id) })),
      loadPageTemplate: (templateId) => {
        const source = get().pages.find((p) => p.id === templateId) || get().pages[0] || null;
        if (!source) return null;
        return {
          ...source,
          id: '',
          title: `${source.title} (Copy)`,
          slug: `${source.slug === '/' ? '/home' : source.slug}-copy`,
          status: 'draft',
          updatedAt: new Date().toISOString(),
        };
      },

      toggleSectionVisibility: (sectionId) => {
        set((s) => ({
          themeCustomization: {
            ...s.themeCustomization,
            sectionOrder: s.themeCustomization.sectionOrder.map((sec) =>
              sec.id === sectionId ? { ...sec, isVisible: !sec.isVisible } : sec
            ),
          },
        }));
        broadcastCMSLiveUpdate({ themeCustomization: get().themeCustomization });
      },
      reorderSections: (fromIdx, toIdx) => {
        set((s) => ({
          themeCustomization: {
            ...s.themeCustomization,
            sectionOrder: reorderArray(s.themeCustomization.sectionOrder, fromIdx, toIdx),
          },
        }));
        broadcastCMSLiveUpdate({ themeCustomization: get().themeCustomization });
      },
      setSectionOrder: (nextOrder) => {
        set((s) => ({
          themeCustomization: {
            ...s.themeCustomization,
            sectionOrder: nextOrder,
          },
        }));
        broadcastCMSLiveUpdate({ themeCustomization: get().themeCustomization });
      },

      addBlogPost: (item) =>
        set((s) => ({
          blogPosts: [{ ...item, id: item.id || `blog-${Date.now()}` }, ...s.blogPosts],
        })),
      updateBlogPost: (id, patch) =>
        set((s) => ({
          blogPosts: s.blogPosts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deleteBlogPost: (id) =>
        set((s) => ({ blogPosts: s.blogPosts.filter((p) => p.id !== id) })),

      addService: (item) =>
        set((s) => ({
          services: [...s.services, { ...item, id: item.id || `svc-${Date.now()}` }],
        })),
      updateService: (id, patch) =>
        set((s) => ({
          services: s.services.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deleteService: (id) =>
        set((s) => ({ services: s.services.filter((p) => p.id !== id) })),

      addPackage: (item) =>
        set((s) => ({
          packages: [...s.packages, { ...item, id: item.id || `pkg-${Date.now()}` }],
        })),
      updatePackage: (id, patch) =>
        set((s) => ({
          packages: s.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deletePackage: (id) =>
        set((s) => ({ packages: s.packages.filter((p) => p.id !== id) })),

      addProject: (item) =>
        set((s) => ({
          projects: [{ ...item, id: item.id || `proj-${Date.now()}` }, ...s.projects],
        })),
      updateProject: (id, patch) =>
        set((s) => ({
          projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      deleteProject: (id) =>
        set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),

      addMediaItem: (item) =>
        set((s) => ({
          mediaLibrary: [
            {
              ...item,
              id: item.id || `med-${Date.now()}`,
              originalUrl: item.originalUrl || item.url,
              uploadedAt: item.uploadedAt || new Date().toISOString(),
            },
            ...s.mediaLibrary,
          ],
        })),
      deleteMediaItem: (id) =>
        set((s) => ({ mediaLibrary: s.mediaLibrary.filter((m) => m.id !== id) })),
      replaceWithPlaceholder: (id) =>
        set((s) => ({
          mediaLibrary: s.mediaLibrary.map((m) =>
            m.id === id
              ? {
                  ...m,
                  originalUrl: m.originalUrl || m.url,
                  url: '/images/viztr/studio-walkthrough.jpg',
                  isPlaceholder: true,
                }
              : m
          ),
        })),
      restoreOriginalMedia: (id, fallbackUrl) =>
        set((s) => ({
          mediaLibrary: s.mediaLibrary.map((m) =>
            m.id === id
              ? {
                  ...m,
                  url: m.originalUrl || fallbackUrl || m.url,
                  isPlaceholder: false,
                }
              : m
          ),
        })),

      addNavItem: (item) =>
        set((s) => ({
          navigationMenu: [
            ...s.navigationMenu,
            {
              ...item,
              id: item.id || `nav-${Date.now()}`,
              url: sanitizeSafeUrl(item.url, '/'),
            },
          ],
        })),
      updateNavItem: (id, patch) =>
        set((s) => ({
          navigationMenu: s.navigationMenu.map((n) =>
            n.id === id
              ? { ...n, ...patch, url: patch.url ? sanitizeSafeUrl(patch.url, n.url) : n.url }
              : n
          ),
        })),
      deleteNavItem: (id) =>
        set((s) => ({ navigationMenu: s.navigationMenu.filter((n) => n.id !== id) })),
      reorderNavItems: (fromIdx, toIdx) =>
        set((s) => ({
          navigationMenu: reorderArray(s.navigationMenu, fromIdx, toIdx).map((item, idx) => ({
            ...item,
            order: idx + 1,
          })),
        })),
      toggleNavItemVisibility: (id) =>
        set((s) => ({
          navigationMenu: s.navigationMenu.map((n) =>
            n.id === id ? { ...n, isVisible: !n.isVisible } : n
          ),
        })),

      addSocialLink: (item) =>
        set((s) => ({
          socialLinks: [
            ...s.socialLinks,
            {
              ...item,
              id: item.id || `soc-${Date.now()}`,
              url: sanitizeSafeUrl(item.url, 'https://viztr.studio'),
            },
          ],
        })),
      updateSocialLink: (id, patch) =>
        set((s) => ({
          socialLinks: s.socialLinks.map((n) =>
            n.id === id
              ? { ...n, ...patch, url: patch.url ? sanitizeSafeUrl(patch.url, n.url) : n.url }
              : n
          ),
        })),
      deleteSocialLink: (id) =>
        set((s) => ({ socialLinks: s.socialLinks.filter((n) => n.id !== id) })),
      reorderSocialLinks: (fromIdx, toIdx) =>
        set((s) => ({
          socialLinks: reorderArray(s.socialLinks, fromIdx, toIdx).map((item, idx) => ({
            ...item,
            order: idx + 1,
          })),
        })),
      toggleSocialVisibility: (id) =>
        set((s) => ({
          socialLinks: s.socialLinks.map((n) =>
            n.id === id ? { ...n, isVisible: !n.isVisible } : n
          ),
        })),

      addTestimonial: (item) =>
        set((s) => ({
          testimonials: [
            { ...item, id: item.id || `test-${Date.now()}`, createdAt: item.createdAt || new Date().toISOString() },
            ...s.testimonials,
          ],
        })),
      updateTestimonial: (id, patch) =>
        set((s) => ({
          testimonials: s.testimonials.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      deleteTestimonial: (id) =>
        set((s) => ({ testimonials: s.testimonials.filter((t) => t.id !== id) })),
      toggleTestimonialVisibility: (id) =>
        set((s) => ({
          testimonials: s.testimonials.map((t) =>
            t.id === id ? { ...t, isVisible: !t.isVisible } : t
          ),
        })),

      updateThemeCustomization: (patch) => {
        set((s) => ({
          themeCustomization: {
            ...s.themeCustomization,
            ...patch,
            colorPalette: {
              ...s.themeCustomization.colorPalette,
              ...(patch.colorPalette || {}),
            },
            typography: {
              ...s.themeCustomization.typography,
              ...(patch.typography || {}),
            },
            sectionOrder: patch.sectionOrder || s.themeCustomization.sectionOrder,
          },
        }));
        broadcastCMSLiveUpdate({ themeCustomization: get().themeCustomization });
      },

      updateFormSettings: (patch) =>
        set((s) => ({
          formSettings: { ...s.formSettings, ...patch },
        })),

      addBuilderElement: (el) => {
        const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({
          builderElements: [
            ...s.builderElements,
            {
              ...el,
              id,
              linkUrl: el.linkUrl ? sanitizeSafeUrl(el.linkUrl, '') : undefined,
              mediaUrl: el.mediaUrl ? sanitizeSafeUrl(el.mediaUrl, '/images/viztr/hero-pavilion.jpg') : undefined,
            },
          ],
        }));
        return id;
      },
      updateBuilderElement: (id, patch) =>
        set((s) => ({
          builderElements: s.builderElements.map((el) =>
            el.id === id
              ? {
                  ...el,
                  ...patch,
                  linkUrl:
                    patch.linkUrl !== undefined
                      ? patch.linkUrl
                        ? sanitizeSafeUrl(patch.linkUrl, '')
                        : ''
                      : el.linkUrl,
                }
              : el
          ),
        })),
      deleteBuilderElement: (id) =>
        set((s) => ({
          builderElements: s.builderElements.filter((el) => el.id !== id),
        })),
      duplicateBuilderElement: (id) => {
        let createdId: string | null = null;
        set((s) => {
          const idx = s.builderElements.findIndex((el) => el.id === id);
          if (idx === -1) return s;
          const copy: CMSBuilderElement = {
            ...s.builderElements[idx],
            id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: `${s.builderElements[idx].label} (Copy)`,
          };
          createdId = copy.id;
          const next = [...s.builderElements];
          next.splice(idx + 1, 0, copy);
          return { builderElements: next };
        });
        return createdId;
      },
      moveBuilderElement: (id, direction) =>
        set((s) => {
          const idx = s.builderElements.findIndex((el) => el.id === id);
          if (idx === -1) return s;
          const target = direction === 'up' ? idx - 1 : idx + 1;
          return { builderElements: reorderArray(s.builderElements, idx, target) };
        }),

      hydrateFromServer: (payload) =>
        set((s) => ({
          ...s,
          ...payload,
          themeCustomization: payload.themeCustomization
            ? {
                ...s.themeCustomization,
                ...payload.themeCustomization,
                colorPalette: {
                  ...s.themeCustomization.colorPalette,
                  ...(payload.themeCustomization.colorPalette || {}),
                },
                typography: {
                  ...s.themeCustomization.typography,
                  ...(payload.themeCustomization.typography || {}),
                },
                sectionOrder:
                  Array.isArray(payload.themeCustomization.sectionOrder) &&
                  payload.themeCustomization.sectionOrder.length > 0
                    ? payload.themeCustomization.sectionOrder
                    : s.themeCustomization.sectionOrder,
              }
            : s.themeCustomization,
          lastSyncedAt: new Date().toISOString(),
        })),

      resetToDefaults: () => set({ ...INITIAL_DATA, lastSyncedAt: new Date().toISOString() }),
    }),
    {
      name: 'viztr-cms-store-v3',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState || {}) as Partial<CMSStoreState>;
        return {
          ...currentState,
          ...persisted,
          pages: persisted.pages?.length
            ? ensurePagesOgDefaults(persisted.pages)
            : currentState.pages,
          blogPosts: persisted.blogPosts?.length ? persisted.blogPosts : currentState.blogPosts,
          services: persisted.services?.length ? persisted.services : currentState.services,
          packages: persisted.packages?.length ? persisted.packages : currentState.packages,
          projects: persisted.projects?.length ? persisted.projects : currentState.projects,
          mediaLibrary: persisted.mediaLibrary?.length ? persisted.mediaLibrary : currentState.mediaLibrary,
          navigationMenu: persisted.navigationMenu?.length ? persisted.navigationMenu : currentState.navigationMenu,
          socialLinks: persisted.socialLinks?.length ? persisted.socialLinks : currentState.socialLinks,
          testimonials: persisted.testimonials?.length ? persisted.testimonials : currentState.testimonials,
          builderElements: persisted.builderElements?.length
            ? persisted.builderElements
            : currentState.builderElements,
          formSettings: {
            ...currentState.formSettings,
            ...(persisted.formSettings || {}),
          },
          themeCustomization: {
            ...currentState.themeCustomization,
            ...(persisted.themeCustomization || {}),
            colorPalette: {
              ...currentState.themeCustomization.colorPalette,
              ...(persisted.themeCustomization?.colorPalette || {}),
            },
            typography: {
              ...currentState.themeCustomization.typography,
              ...(persisted.themeCustomization?.typography || {}),
            },
            sectionOrder: persisted.themeCustomization?.sectionOrder?.length
              ? ensureCoreHomepageSections(persisted.themeCustomization.sectionOrder)
              : currentState.themeCustomization.sectionOrder,
          },
        };
      },
    }
  )
);

function ensurePagesOgDefaults(items: CMSPageItem[]): CMSPageItem[] {
  const defaultById = new Map(DEFAULT_PAGES.map((p) => [p.id, p]));
  return items.map((item) => {
    const def = defaultById.get(item.id);
    const ogImage = item.seo?.ogImage || def?.seo?.ogImage || '/images/viztr/hero-pavilion.jpg';
    return {
      ...item,
      seo: {
        metaTitle: item.seo?.metaTitle ?? def?.seo?.metaTitle ?? item.title,
        metaDescription: item.seo?.metaDescription ?? def?.seo?.metaDescription ?? item.contentSummary,
        keywords: Array.isArray(item.seo?.keywords) ? item.seo.keywords : def?.seo?.keywords || [],
        canonicalUrl: item.seo?.canonicalUrl ?? def?.seo?.canonicalUrl,
        noIndex: item.seo?.noIndex ?? def?.seo?.noIndex ?? false,
        ogImage,
      },
    };
  });
}

function ensureCoreHomepageSections(items: CMSSectionOrderItem[]): CMSSectionOrderItem[] {
  const existingIds = new Set(items.map((item) => item.id));
  const missing = DEFAULT_THEME.sectionOrder.filter((def) => !existingIds.has(def.id));
  if (missing.length === 0) return items;

  const result = [...items];
  for (const def of missing) {
    if (def.id === 'service-showcase') {
      const portfolioIdx = result.findIndex((item) => item.id === 'portfolio');
      if (portfolioIdx >= 0) {
        result.splice(portfolioIdx, 0, def);
        continue;
      }
    }
    result.push(def);
  }
  return result;
}

export const CMS_LIVE_SYNC_CHANNEL = 'viztr-cms-live-sync';

export function broadcastCMSLiveUpdate(payload: Partial<CMSStoreState>): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CMS_LIVE_SYNC_CHANNEL);
    channel.postMessage({ type: 'cms:live-update', payload });
    channel.close();
  } catch {
    // Non-fatal in environments without BroadcastChannel support
  }
}

export interface PersistCMSResult {
  ok: boolean;
  persistedToSupabase: boolean;
  error?: string;
}

export async function persistCMSCustomizationToServer(
  overrideTheme?: CMSThemeCustomization
): Promise<PersistCMSResult> {
  try {
    const state = useCMSStore.getState();
    const themeCustomization = overrideTheme || state.themeCustomization;
    const res = await fetch('/api/cms/config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        themeCustomization,
        builderElements: state.builderElements,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        persistedToSupabase: false,
        error: typeof body?.error === 'string' ? body.error : `HTTP ${res.status}`,
      };
    }
    const body = await res.json().catch(() => ({}));
    useCMSStore.setState({ lastSyncedAt: new Date().toISOString() });
    broadcastCMSLiveUpdate({ themeCustomization });
    return {
      ok: true,
      persistedToSupabase: Boolean(body?.persistedToSupabase),
    };
  } catch {
    return {
      ok: false,
      persistedToSupabase: false,
      error: 'Network error while saving CMS customization',
    };
  }
}

