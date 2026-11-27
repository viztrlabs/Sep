import { homepageData } from '@/data/homepage';

export type SectionType =
  | 'hero'
  | 'marquee'
  | 'four-pillars'
  | 'studio'
  | 'xr-world'
  | 'creator'
  | 'solutions'
  | 'showreel'
  | 'portfolio-preview'
  | 'xr-experience'
  | 'track-project'
  | 'benefits'
  | 'how-it-works'
  | 'use-cases'
  | 'testimonials'
  | 'faq'
  | 'final-cta';

export interface SiteSectionStyle {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  background?: string;
  align?: 'left' | 'center' | 'right';
}

export interface SiteTextField {
  kind: 'text';
  id: string;
  label: string;
  value: string;
  multiline?: boolean;
  rich?: boolean;
}

export interface SiteMediaField {
  kind: 'media';
  id: string;
  label: string;
  mediaType: 'image' | 'video';
  urls: string[];
  placeholderUrl?: string;
  isPlaceholder?: boolean;
  multiple?: boolean;
}

export interface SiteListItemFieldDef {
  id: string;
  label: string;
  kind?: 'text' | 'media';
  multiline?: boolean;
}

export interface SiteListField {
  kind: 'list';
  id: string;
  label: string;
  itemSchema: SiteListItemFieldDef[];
  items: Array<{ id: string; values: Record<string, string> }>;
}

export type SiteField = SiteTextField | SiteMediaField | SiteListField;

export interface SiteSection {
  id: string;
  type: SectionType;
  name: string;
  isVisible: boolean;
  style: SiteSectionStyle;
  fields: SiteField[];
}

export interface SitePage {
  id: string;
  route: string;
  name: string;
  sections: SiteSection[];
}

export interface SiteContent {
  version: number;
  pages: SitePage[];
}

function textField(id: string, label: string, value: string, opts?: { multiline?: boolean; rich?: boolean }): SiteTextField {
  return { kind: 'text', id, label, value, ...opts };
}

function mediaField(
  id: string,
  label: string,
  mediaType: 'image' | 'video',
  urls: string[],
  opts?: { placeholderUrl?: string; isPlaceholder?: boolean; multiple?: boolean }
): SiteMediaField {
  return { kind: 'media', id, label, mediaType, urls, ...opts };
}

function buildDefaultHomeSections(): SiteSection[] {
  return [
    {
      id: 'hero',
      type: 'hero',
      name: 'Hero',
      isVisible: true,
      style: {},
      fields: [
        textField('eyebrowPrimary', 'Eyebrow Primary', 'ARCHITECTURAL VISUALIZATION & XR'),
        textField('eyebrowSecondary', 'Eyebrow Secondary', 'Real-Time Spatial Computing'),
        textField('headline', 'Headline', homepageData.hero.headline),
        textField('subheadline', 'Subheadline', homepageData.hero.subheadline),
        textField('description', 'Description', homepageData.hero.description, { multiline: true, rich: true }),
        textField('primaryCtaLabel', 'Primary CTA Label', homepageData.hero.primaryCTA.label),
        textField('primaryCtaHref', 'Primary CTA Link', homepageData.hero.primaryCTA.href),
        textField('secondaryCtaLabel', 'Secondary CTA Label', homepageData.hero.secondaryCTA.label),
        textField('secondaryCtaHref', 'Secondary CTA Link', homepageData.hero.secondaryCTA.href),
        textField('scrollLabel', 'Scroll Label', 'Scroll to explore'),
        mediaField('heroImages', 'Hero Images', 'image', [...homepageData.hero.images], { multiple: true }),
      ],
    },
    {
      id: 'marquee',
      type: 'marquee',
      name: 'Marquee',
      isVisible: true,
      style: {},
      fields: [
        {
          kind: 'list',
          id: 'items',
          label: 'Marquee Items',
          itemSchema: [{ id: 'text', label: 'Text' }],
          items: homepageData.marquee.items.map((t, i) => ({ id: `m-${i}`, values: { text: t } })),
        },
      ],
    },
    {
      id: 'four-pillars',
      type: 'four-pillars',
      name: 'Four Pillars',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.serviceCategories.title),
        textField('subtitle', 'Subtitle', homepageData.serviceCategories.subtitle),
      ],
    },
    {
      id: 'studio',
      type: 'studio',
      name: 'VizTR Studio',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.studio.title),
        textField('tagline', 'Tagline', homepageData.studio.tagline),
      ],
    },
    {
      id: 'xr-world',
      type: 'xr-world',
      name: 'XR World',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.xrWorld.title),
        textField('tagline', 'Tagline', homepageData.xrWorld.tagline),
        textField('ctaLabel', 'CTA Label', homepageData.xrWorld.cta.label),
        textField('ctaHref', 'CTA Link', homepageData.xrWorld.cta.href),
      ],
    },
    {
      id: 'creator',
      type: 'creator',
      name: 'VizTR Creator',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.creator.title),
        textField('tagline', 'Tagline', homepageData.creator.tagline),
        textField('ctaLabel', 'CTA Label', homepageData.creator.cta.label),
        textField('ctaHref', 'CTA Link', homepageData.creator.cta.href),
      ],
    },
    {
      id: 'solutions',
      type: 'solutions',
      name: 'Solutions',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.solutions.title),
        textField('subtitle', 'Subtitle', homepageData.solutions.subtitle),
      ],
    },
    {
      id: 'showreel',
      type: 'showreel',
      name: 'Showreel',
      isVisible: true,
      style: {},
      fields: [
        textField('title', 'Title', homepageData.showreel.title),
        textField('subtitle', 'Subtitle', homepageData.showreel.subtitle),
        textField('ctaText', 'CTA Text', homepageData.showreel.ctaText),
        textField('ctaHref', 'CTA Link', homepageData.showreel.ctaHref),
        mediaField('poster', 'Poster Image', 'image', [homepageData.showreel.poster]),
        mediaField('videoUrl', 'Showreel Video', 'video', [homepageData.showreel.videoUrl]),
      ],
    },
    {
      id: 'portfolio-preview',
      type: 'portfolio-preview',
      name: 'Portfolio Preview',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'xr-experience',
      type: 'xr-experience',
      name: 'XR Experience',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'track-project',
      type: 'track-project',
      name: 'Track Project',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'benefits',
      type: 'benefits',
      name: 'Benefits',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'how-it-works',
      type: 'how-it-works',
      name: 'How It Works',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'use-cases',
      type: 'use-cases',
      name: 'Use Cases',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'testimonials',
      type: 'testimonials',
      name: 'Testimonials',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'faq',
      type: 'faq',
      name: 'FAQ',
      isVisible: true,
      style: {},
      fields: [],
    },
    {
      id: 'final-cta',
      type: 'final-cta',
      name: 'Final CTA',
      isVisible: true,
      style: {},
      fields: [],
    },
  ];
}

export function buildDefaultSiteContent(): SiteContent {
  return {
    version: 2,
    pages: [
      {
        id: 'home',
        route: '/',
        name: 'Home',
        sections: buildDefaultHomeSections(),
      },
    ],
  };
}

export function getDefaultSection(type: SectionType): SiteSection {
  const defaults = buildDefaultSiteContent();
  const found = defaults.pages[0].sections.find((s) => s.type === type);
  return (
    found ?? {
      id: type,
      type,
      name: type,
      isVisible: true,
      style: {},
      fields: [],
    }
  );
}

export function getSectionDef(type: SectionType): SiteSection {
  return getDefaultSection(type);
}

export function getTextField(section: SiteSection | null | undefined, fieldId: string, fallback = ''): string {
  const f = section?.fields?.find((x) => x.kind === 'text' && x.id === fieldId) as SiteTextField | undefined;
  return f && typeof f.value === 'string' && f.value.length > 0 ? f.value : fallback;
}

export function getMediaUrls(section: SiteSection | null | undefined, fieldId: string, fallback: string[] = []): string[] {
  const f = section?.fields?.find((x) => x.kind === 'media' && x.id === fieldId) as SiteMediaField | undefined;
  return f && Array.isArray(f.urls) && f.urls.length > 0 ? f.urls : fallback;
}

export function isMediaPlaceholder(section: SiteSection | null | undefined, fieldId: string): boolean {
  const f = section?.fields?.find((x) => x.kind === 'media' && x.id === fieldId) as SiteMediaField | undefined;
  return Boolean(f?.isPlaceholder);
}

export function getListItems(section: SiteSection | null | undefined, fieldId: string): Array<{ id: string; values: Record<string, string> }> {
  const f = section?.fields?.find((x) => x.kind === 'list' && x.id === fieldId) as SiteListField | undefined;
  return f && Array.isArray(f.items) ? f.items : [];
}

export function getListItemValues(
  section: SiteSection | null | undefined,
  fieldId: string,
  fallback: Array<Record<string, string>> = []
): Array<Record<string, string>> {
  const items = getListItems(section, fieldId);
  return items.length > 0 ? items.map((i) => i.values) : fallback;
}
