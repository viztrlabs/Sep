export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimitAsync } from '@/lib/api-guard';
import { getXRLinkBySlug, type XRLinkRecord } from '@/lib/xr-links-store';
import {
  getXRLinkCookieName,
  verifyXRLinkSessionToken,
} from '@/lib/client-auth';

type PublicXRLink = Omit<XRLinkRecord, 'accessPasswordHash'>;

function toPublicUnlocked(link: XRLinkRecord): PublicXRLink {
  const { accessPasswordHash: _hash, ...rest } = link;
  return rest;
}

function toPublicLocked(link: XRLinkRecord) {
  return {
    id: link.id,
    name: link.name,
    slug: link.slug,
    thumbnailUrl: link.thumbnailUrl,
    engineType: link.engineType,
    passwordProtected: true,
    expiresAt: link.expiresAt,
    status: link.status,
  };
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const rateLimited = await enforceRateLimitAsync(
    req,
    'xr-links:public:get',
    60,
    60_000
  );
  if (rateLimited) return rateLimited;

  const { slug } = await ctx.params;
  if (!slug || typeof slug !== 'string') {
    return NextResponse.json({ success: false, error: 'Invalid slug' }, { status: 400 });
  }

  const link = await getXRLinkBySlug(slug);

  if (!link || link.status === 'draft' || link.status === 'archived') {
    return NextResponse.json(
      { success: false, error: !link ? 'Link not found' : 'Link not available' },
      { status: 404 }
    );
  }

  if (link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now()) {
    return NextResponse.json(
      { success: false, error: 'This shared link has expired', expired: true },
      { status: 410 }
    );
  }

  if (link.passwordProtected) {
    const cookieToken = req.cookies.get(getXRLinkCookieName(link.slug))?.value;
    const verified = verifyXRLinkSessionToken(cookieToken, link.slug);
    if (!verified) {
      return NextResponse.json({
        success: true,
        passwordRequired: true,
        xrLink: toPublicLocked(link),
      });
    }
  }

  return NextResponse.json({
    success: true,
    passwordRequired: false,
    xrLink: toPublicUnlocked(link),
  });
}
