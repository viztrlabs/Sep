import { NextResponse } from 'next/server';
import { blogPosts } from '@/data/pages';
import { portfolioProjects } from '@/data/portfolio';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://viztr.com';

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
  { url: '/technology', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/process', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/faq', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/request-quote', priority: 0.9, changeFrequency: 'monthly' },
  { url: '/about', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/contact', priority: 0.8, changeFrequency: 'monthly' },
  { url: '/book-consultation', priority: 0.7, changeFrequency: 'monthly' },
  { url: '/solutions', priority: 0.8, changeFrequency: 'weekly' },
  { url: '/blog', priority: 0.7, changeFrequency: 'weekly' },
  { url: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' },
  { url: '/terms-conditions', priority: 0.3, changeFrequency: 'yearly' },
];

export async function GET() {
  const urls: string[] = [];

  for (const page of staticPages) {
    urls.push(`  <url>
    <loc>${BASE_URL}${page.url}</loc>
    <priority>${page.priority}</priority>
    <changefreq>${page.changeFrequency}</changefreq>
  </url>`);
  }

  for (const project of portfolioProjects) {
    urls.push(`  <url>
    <loc>${BASE_URL}/portfolio/${project.id}</loc>
    <priority>0.7</priority>
    <changefreq>monthly</changefreq>
  </url>`);
  }

  for (const post of blogPosts) {
    urls.push(`  <url>
    <loc>${BASE_URL}/blog/${post.slug}</loc>
    <priority>0.6</priority>
    <changefreq>monthly</changefreq>
  </url>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
