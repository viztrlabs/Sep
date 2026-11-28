import crypto from 'crypto';
import {
  getClientPortalSecret,
  signHmacPayload,
  verifyHmacPayload,
} from '@/lib/security/crypto';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

export const CLIENT_PORTAL_COOKIE = 'viztr-client-token';
export const XR_LINK_COOKIE_PREFIX = 'viztr-xr-link-';

const DEFAULT_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const MAX_REVOKED_ENTRIES = 5000;
const revokedJtis = new Map<string, number>();

export interface ClientPortalTokenInput {
  clientId?: string;
  projectId?: string;
  clientName?: string;
  clientFirm?: string;
  clientEmail?: string;
  assignedDirector?: string;
  tier?: string;
  accessTokenId?: string;
  ttlSeconds?: number;
}

export interface ClientPortalTokenPayload extends Record<string, unknown> {
  v: 1;
  scope: 'client_portal';
  jti: string;
  iat: number;
  exp: number;
  clientId?: string;
  projectId?: string;
  clientName?: string;
  clientFirm?: string;
  clientEmail?: string;
  assignedDirector?: string;
  tier?: string;
  accessTokenId?: string;
}

export interface XRLinkSessionPayload extends Record<string, unknown> {
  v: 1;
  scope: 'xr_link';
  jti: string;
  iat: number;
  exp: number;
  slug: string;
  linkId: string;
  projectId?: string;
}

function pruneRevoked(): void {
  if (revokedJtis.size <= MAX_REVOKED_ENTRIES) return;
  const now = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp < now) revokedJtis.delete(jti);
  }
}

export function revokeSessionJti(jti: string, expSeconds?: number): void {
  if (!jti) return;
  pruneRevoked();
  revokedJtis.set(jti, expSeconds ?? Math.floor(Date.now() / 1000) + DEFAULT_TTL_SECONDS);
}

export function isSessionJtiRevoked(jti: string): boolean {
  const exp = revokedJtis.get(jti);
  if (exp === undefined) return false;
  if (exp < Math.floor(Date.now() / 1000)) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

export function clearRevokedSessionsForTest(): void {
  revokedJtis.clear();
}

export function buildSecureCookieOptions(maxAgeSeconds = DEFAULT_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: maxAgeSeconds,
    path: '/',
  };
}

/**
 * Create a signed, expiring, revocable HMAC-SHA256 client portal session token.
 * Note: Never embed raw access codes inside the signed payload.
 */
export async function createClientPortalToken(
  input: ClientPortalTokenInput
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(input.ttlSeconds ?? DEFAULT_TTL_SECONDS, 60 * 60 * 24));

  const payload: ClientPortalTokenPayload = {
    v: 1,
    scope: 'client_portal',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttl,
    clientId: input.clientId,
    projectId: input.projectId,
    clientName: input.clientName,
    clientFirm: input.clientFirm,
    clientEmail: input.clientEmail,
    assignedDirector: input.assignedDirector,
    tier: input.tier,
    accessTokenId: input.accessTokenId,
  };

  return signHmacPayload(payload, getClientPortalSecret());
}

/**
 * Verify signature, scope, expiration, in-memory revocation, and (when linked to
 * `project_access_tokens` and Supabase is configured) database revocation state.
 */
export async function verifyClientPortalToken(
  token: string | undefined | null
): Promise<ClientPortalTokenPayload | null> {
  if (!token) return null;
  const payload = verifyHmacPayload<ClientPortalTokenPayload>(token, getClientPortalSecret());
  if (!payload || payload.v !== 1 || payload.scope !== 'client_portal' || !payload.jti) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    return null;
  }

  if (isSessionJtiRevoked(payload.jti)) {
    return null;
  }

  if (payload.accessTokenId && isSupabaseAdminConfigured()) {
    try {
      const admin = getSupabaseAdmin();
      const { data } = await admin
        .from('project_access_tokens')
        .select('id, revoked_at, expires_at')
        .eq('id', payload.accessTokenId)
        .maybeSingle();

      if (!data || data.revoked_at) {
        return null;
      }
      if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
        return null;
      }
    } catch {
      return null;
    }
  }

  return payload;
}

export async function revokeClientPortalToken(token: string): Promise<boolean> {
  const payload = verifyHmacPayload<ClientPortalTokenPayload>(token, getClientPortalSecret());
  if (!payload?.jti) return false;
  revokeSessionJti(payload.jti, payload.exp);
  return true;
}

export function createXRLinkSessionToken(input: {
  slug: string;
  linkId: string;
  projectId?: string;
  ttlSeconds?: number;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(input.ttlSeconds ?? 60 * 60 * 6, 60 * 60 * 24));
  const payload: XRLinkSessionPayload = {
    v: 1,
    scope: 'xr_link',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttl,
    slug: input.slug,
    linkId: input.linkId,
    projectId: input.projectId,
  };
  return signHmacPayload(payload, getClientPortalSecret());
}

export function verifyXRLinkSessionToken(
  token: string | undefined | null,
  expectedSlug?: string
): XRLinkSessionPayload | null {
  if (!token) return null;
  const payload = verifyHmacPayload<XRLinkSessionPayload>(token, getClientPortalSecret());
  if (!payload || payload.v !== 1 || payload.scope !== 'xr_link' || !payload.jti) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    return null;
  }

  if (isSessionJtiRevoked(payload.jti)) {
    return null;
  }

  if (expectedSlug && payload.slug !== expectedSlug) {
    return null;
  }

  return payload;
}

export function getXRLinkCookieName(slug: string): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  return `${XR_LINK_COOKIE_PREFIX}${safe}`;
}
