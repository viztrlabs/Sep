import { NextResponse } from 'next/server';
import { blogPosts as defaultBlogPosts } from '@/data/pages';
import { portfolioProjects } from '@/data/portfolio';
import { getServerCMSConfig } from '@/lib/cms-server-store';
import { getBaseUrl } from '@/lib/utils/url';

export const dynamic = 'force-dynamic';

const BASE_URL = getBaseUrl();

const staticPages = [
  { url: '/', priority: 1.0, changeFrequency: 'daily' },
  { url: '/studio', priority: 0.9, changeFrequency: 'weekly' },
  { url: '/studio/still-renders', priority: 0.85, changeFrequency: 'monthly' },
  { url: '/studio/walkthrough-animation', priority: 0.85, changeFrequency: 'monthly' },
  { url: '/xr-world', priority: 0.9, changeFrequency: 'weekly' },
  { url: '/xr-world/webxr', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/xr-world/webar', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/xr-world/virtual-reality', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/xr-world/virtual-tour', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/xr-world/vizsplat', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/portfolio', priority: 0.9, changeFrequency: 'weekly' },
  { url: '/packages', priority: 0.85, changeFrequency: 'weekly' },
  { url: '/pricing', priority: 0.85, changeFrequency: 'weekly' },
  { url: '/technology', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/process', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/track', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/track-project', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/faq', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/request-quote', priority: 0.9, changeFrequency: 'monthly' },
  { url: '/about', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/contact', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/book-consultation', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/solutions', priority: 0.8, changeFrequency: 'weekly' },
  { url: '/blog', priority: 0.75, changeFrequency: 'weekly' },
  { url: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' },
  { url: '/terms-conditions', priority: 0.3, changeFrequency: 'yearly' },
];

export async function GET() {
  const cms = await getServerCMSConfig();
  const cmsPages = Array.isArray(cms.data?.pages) ? cms.data.pages : [];
  const cmsPosts = Array.isArray(cms.data?.blogPosts) ? cms.data.blogPosts : [];

  const draftSlugs = new Set(
    cmsPages
      .filter((p) => p.status && p.status !== 'published' && typeof p.slug === 'string')
      .map((p) => String(p.slug))
  );

  const urlMap = new Map<string, { priority: number; changeFrequency: string }>();

  for (const page of staticPages) {
    if (!draftSlugs.has(page.url)) {
      urlMap.set(page.url, { priority: page.priority, changeFrequency: page.changeFrequency });
    }
  }

  for (const page of cmsPages) {
    if (page.status === 'published' && typeof page.slug === 'string' && page.slug.startsWith('/')) {
      if (!urlMap.has(page.slug)) {
        urlMap.set(page.slug, { priority: 0.75, changeFrequency: 'weekly' });
      }
    }
  }

  for (const project of portfolioProjects) {
    urlMap.set(`/portfolio/${project.id}`, { priority: 0.7, changeFrequency: 'monthly' });
  }

  if (cmsPosts.length > 0) {
    for (const post of cmsPosts) {
      if (post.status === 'published' && typeof post.slug === 'string' && post.slug) {
        urlMap.set(`/blog/${post.slug}`, { priority: 0.65, changeFrequency: 'monthly' });
      }
    }
  } else {
    for (const post of defaultBlogPosts) {
      urlMap.set(`/blog/${post.slug}`, { priority: 0.65, changeFrequency: 'monthly' });
    }
  }

  const urls = Array.from(urlMap.entries()).map(
    ([loc, meta]) => `  <url>
    <loc>${BASE_URL}${loc}</loc>
    <priority>${meta.priority}</priority>
    <changefreq>${meta.changeFrequency}</changefreq>
  </url>`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600',
    },
  });
}
