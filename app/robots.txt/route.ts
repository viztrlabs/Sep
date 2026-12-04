import { NextResponse } from 'next/server';
import { getBaseUrl } from '@/lib/utils/url';

const BASE_URL = getBaseUrl();

export async function GET() {
  const robots = `User-agent: *
Allow: /

# Disallow private workspaces, authoring tools, and internal APIs
Disallow: /admin/
Disallow: /app/
Disallow: /api/
Disallow: /builder/
Disallow: /client-dashboard/
Disallow: /creator/
Disallow: /editor/
Disallow: /editor-projects/
Disallow: /dev/
Disallow: /_next/

Sitemap: ${BASE_URL}/sitemap.xml`;

  return new NextResponse(robots, {
    headers: {
      'Content-Type': 'text/plain',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
}
