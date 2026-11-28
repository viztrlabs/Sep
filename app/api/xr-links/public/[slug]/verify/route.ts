export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync } from '@/lib/api-guard';
import { getXRLinkBySlug } from '@/lib/xr-links-store';
import { verifyPasswordHash } from '@/lib/security/crypto';
import {
  buildSecureCookieOptions,
  createXRLinkSessionToken,
  getXRLinkCookieName,
} from '@/lib/client-auth';

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const rateLimited = await enforceRateLimitAsync(
    req,
    'xr-links:verify',
    10,
    60_000
  );
  if (rateLimited) return rateLimited;

  const { slug } = await ctx.params;
  if (!slug || typeof slug !== 'string') {
    return NextResponse.json(
      { success: false, error: 'Invalid link slug' },
      { status: 400 }
    );
  }

  const link = await getXRLinkBySlug(slug);
  if (!link || link.status !== 'active') {
    return NextResponse.json(
      { success: false, error: 'Link not found' },
      { status: 404 }
    );
  }

  if (link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now()) {
    return NextResponse.json(
      { success: false, error: 'This shared link has expired' },
      { status: 410 }
    );
  }

  if (!link.passwordProtected || !link.accessPasswordHash) {
    return NextResponse.json(
      { success: false, error: 'This link does not require password verification' },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const submitted = typeof body?.password === 'string' ? body.password : '';
  if (!submitted) {
    return NextResponse.json(
      { success: false, error: 'Password is required' },
      { status: 400 }
    );
  }

  const verified = verifyPasswordHash(submitted, link.accessPasswordHash);
  if (!verified) {
    return NextResponse.json(
      { success: false, error: 'Incorrect password' },
      { status: 401 }
    );
  }

  const ttlSeconds = link.expiresAt
    ? Math.max(
        60,
        Math.min(
          60 * 60 * 6,
          Math.floor((new Date(link.expiresAt).getTime() - Date.now()) / 1000)
        )
      )
    : 60 * 60 * 6;

  const sessionToken = createXRLinkSessionToken({
    slug: link.slug,
    linkId: link.id,
    projectId: link.projectId,
    ttlSeconds,
  });

  const response = NextResponse.json({
    success: true,
    slug: link.slug,
  });

  response.cookies.set(
    getXRLinkCookieName(link.slug),
    sessionToken,
    buildSecureCookieOptions(ttlSeconds)
  );

  return response;
}
