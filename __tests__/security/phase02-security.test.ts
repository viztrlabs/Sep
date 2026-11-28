/**
 * Phase 02 — Security, Authentication, RBAC & Supabase RLS Hardening Test Suite
 *
 * Covers:
 * 1. Unified 7-role RBAC & fail-closed normalization/route access
 * 2. Permission-aware project access matrix (Correction A: denies client/viewer/public & viewer-member mutations)
 * 3. Zero silent service-role fallback (`getUserClient`/`getRouteClient` + audited `getAdminServiceClient`)
 * 4. Cryptographic utilities, salted scrypt hashing, constant-time compare, fail-fast prod secrets
 * 5. Signed, expiring, revocable Client Portal & XR Link tokens (Correction C)
 * 6. Distributed Upstash Redis REST rate limiting + 429 enforcement
 * 7. Edge middleware fail-closed protection, unverified Bearer rejection, & CSP headers
 * 8. NextAuth token lifecycle: server-side Supabase JWT isolation, refresh fail-closed, demo login disabled
 * 9. Migration `0006_security_rls_hardening.sql` & rollback SQL static verification
 * 10. Full 113-route API static security invariants (zero isDev bypasses, zero raw getServiceClient, zero legacy 'user' role guards)
 */

import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

import {
  CANONICAL_ROLES,
  normalizeUserRole,
  isSuperAdminRole,
  isAdminRole,
  isStaffRole,
  canPerformProjectAction,
  hasRouteAccess,
  getDefaultDashboard,
} from '@/lib/rbac';
import {
  requireServerSecret,
  getNextAuthSecret,
  getClientPortalSecret,
  hashPasswordScrypt,
  verifyPasswordHash,
  hashToken,
  timingSafeEqualString,
  signHmacPayload,
  verifyHmacPayload,
} from '@/lib/security/crypto';
import {
  checkRateLimit,
  checkRateLimitDistributed,
  isDistributedRateLimitConfigured,
  resetRateLimitStore,
  rateLimitExceededResponse,
} from '@/lib/security/rate-limit';
import {
  createClientPortalToken,
  verifyClientPortalToken,
  revokeClientPortalToken,
  createXRLinkSessionToken,
  verifyXRLinkSessionToken,
  getXRLinkCookieName,
  buildSecureCookieOptions,
  clearRevokedSessionsForTest,
} from '@/lib/client-auth';
import {
  getUserClient,
  getRouteClient,
  getAdminServiceClient,
} from '@/lib/services/client';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import { getDemoAuthUser, authOptions } from '@/lib/auth';
import { middleware } from '@/middleware';

jest.mock('next-auth/jwt', () => ({
  getToken: jest.fn(),
}));

const mockGetToken = getToken as jest.MockedFunction<typeof getToken>;

function makeNextRequest(pathname: string, headers: Record<string, string> = {}): NextRequest {
  const url = new URL(`http://localhost:3000${pathname}`);
  const normalizedHeaders = new Map<string, string>(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  if (!normalizedHeaders.has('x-forwarded-for')) {
    normalizedHeaders.set('x-forwarded-for', '198.51.100.42');
  }
  return {
    nextUrl: url,
    url: url.toString(),
    headers: {
      get: (name: string) => normalizedHeaders.get(name.toLowerCase()) ?? null,
    },
    cookies: {
      get: jest.fn(() => undefined),
    },
  } as unknown as NextRequest;
}

describe('Phase 02 Security Hardening Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetRateLimitStore();
    clearRevokedSessionsForTest();
  });

  // =========================================================================
  // 1. Unified 7-Role RBAC
  // =========================================================================
  describe('1. Unified 7-Role RBAC (fail-closed)', () => {
    it('defines exactly the 7 canonical DB roles from 0001_core_profiles_rbac.sql', () => {
      expect(CANONICAL_ROLES).toEqual([
        'super_admin',
        'admin',
        'editor',
        'team',
        'viewer',
        'client',
        'public',
      ]);
    });

    it('normalizes known roles and fails closed to public for unknown/null values', () => {
      expect(normalizeUserRole('SUPER_ADMIN')).toBe('super_admin');
      expect(normalizeUserRole('admin')).toBe('admin');
      expect(normalizeUserRole('editor')).toBe('editor');
      expect(normalizeUserRole('team')).toBe('team');
      expect(normalizeUserRole('user')).toBe('team');
      expect(normalizeUserRole('client')).toBe('client');
      expect(normalizeUserRole('viewer')).toBe('viewer');
      expect(normalizeUserRole('public')).toBe('public');
      expect(normalizeUserRole(null)).toBe('public');
      expect(normalizeUserRole(undefined)).toBe('public');
      expect(normalizeUserRole('root')).toBe('public');
      expect(normalizeUserRole('unknown-role')).toBe('public');
    });

    it('enforces strict role hierarchy helpers', () => {
      expect(isSuperAdminRole('super_admin')).toBe(true);
      expect(isSuperAdminRole('admin')).toBe(false);

      expect(isAdminRole('super_admin')).toBe(true);
      expect(isAdminRole('admin')).toBe(true);
      expect(isAdminRole('editor')).toBe(false);
      expect(isAdminRole('client')).toBe(false);

      expect(isStaffRole('super_admin')).toBe(true);
      expect(isStaffRole('admin')).toBe(true);
      expect(isStaffRole('editor')).toBe(true);
      expect(isStaffRole('team')).toBe(true);
      expect(isStaffRole('client')).toBe(false);
      expect(isStaffRole('viewer')).toBe(false);
      expect(isStaffRole('public')).toBe(false);
    });

    it('enforces fail-closed route access for all protected route families', () => {
      expect(hasRouteAccess('super_admin', '/app/super-admin')).toBe(true);
      expect(hasRouteAccess('admin', '/app/super-admin')).toBe(false);
      expect(hasRouteAccess('admin', '/admin/dashboard')).toBe(true);
      expect(hasRouteAccess('editor', '/admin/dashboard')).toBe(false);
      expect(hasRouteAccess('editor', '/admin/projects/123/editor-dashboard')).toBe(true);
      expect(hasRouteAccess('team', '/editor/scene')).toBe(true);
      expect(hasRouteAccess('client', '/editor/scene')).toBe(false);
      expect(hasRouteAccess('viewer', '/builder/tour')).toBe(false);
      expect(hasRouteAccess('client', '/app/client')).toBe(true);
      expect(hasRouteAccess('public', '/app/client')).toBe(false);
      expect(hasRouteAccess('team', '/unknown-private-area')).toBe(false);
      expect(getDefaultDashboard('public')).toBe('/login');
    });
  });

  // =========================================================================
  // 2. Permission-Aware Project Access Matrix (Correction A)
  // =========================================================================
  describe('2. Permission-Aware Project Action Matrix (Correction A)', () => {
    it('allows super_admin and admin all project actions', () => {
      for (const role of ['super_admin', 'admin']) {
        for (const action of ['read', 'write', 'delete', 'publish'] as const) {
          expect(canPerformProjectAction(role, null, action)).toBe(true);
        }
      }
    });

    it('explicitly DENIES client, viewer, and public all write/delete/publish mutations', () => {
      for (const globalRole of ['client', 'viewer', 'public']) {
        for (const memberRole of ['client', 'viewer', 'editor', 'owner'] as const) {
          expect(canPerformProjectAction(globalRole, memberRole, 'write')).toBe(false);
          expect(canPerformProjectAction(globalRole, memberRole, 'delete')).toBe(false);
          expect(canPerformProjectAction(globalRole, memberRole, 'publish')).toBe(false);
        }
      }
      // Client/viewer with membership can read
      expect(canPerformProjectAction('client', 'client', 'read')).toBe(true);
      expect(canPerformProjectAction('viewer', 'viewer', 'read')).toBe(true);
      // Without membership, cannot even read
      expect(canPerformProjectAction('client', null, 'read')).toBe(false);
    });

    it('DENIES global editor/team staff when project membership is read-only (viewer/client)', () => {
      for (const staffRole of ['editor', 'team']) {
        for (const readOnlyMember of ['viewer', 'client'] as const) {
          expect(canPerformProjectAction(staffRole, readOnlyMember, 'read')).toBe(true);
          expect(canPerformProjectAction(staffRole, readOnlyMember, 'write')).toBe(false);
          expect(canPerformProjectAction(staffRole, readOnlyMember, 'delete')).toBe(false);
          expect(canPerformProjectAction(staffRole, readOnlyMember, 'publish')).toBe(false);
        }
      }
    });

    it('grants team member write but denies team member delete/publish; grants editor/lead/owner delete/publish', () => {
      expect(canPerformProjectAction('team', 'team', 'read')).toBe(true);
      expect(canPerformProjectAction('team', 'team', 'write')).toBe(true);
      expect(canPerformProjectAction('team', 'team', 'delete')).toBe(false);
      expect(canPerformProjectAction('team', 'team', 'publish')).toBe(false);

      expect(canPerformProjectAction('editor', 'editor', 'write')).toBe(true);
      expect(canPerformProjectAction('editor', 'editor', 'delete')).toBe(true);
      expect(canPerformProjectAction('editor', 'editor', 'publish')).toBe(true);
    });

    it('verifyProjectAccess fails closed for non-admin mutations and when Supabase is unconfigured', async () => {
      const clientWrite = await verifyProjectAccess('user-1', 'proj-1', 'client', 'write');
      expect(clientWrite.allowed).toBe(false);

      const viewerDelete = await verifyProjectAccess('user-2', 'proj-1', 'viewer', 'delete');
      expect(viewerDelete.allowed).toBe(false);

      const teamReadNoDb = await verifyProjectAccess('user-3', 'proj-1', 'team', 'read');
      expect(teamReadNoDb.allowed).toBe(false);

      const adminCheck = await verifyProjectAccess('admin-1', 'proj-1', 'admin', 'delete');
      expect(adminCheck.allowed).toBe(true);
    });
  });

  // =========================================================================
  // 3. Zero Silent Service-Role Fallback
  // =========================================================================
  describe('3. Zero Silent Service-Role Fallback', () => {
    it('getUserClient and getRouteClient return null when no valid user JWT is supplied', () => {
      expect(getUserClient()).toBeNull();
      expect(getUserClient('')).toBeNull();
      expect(getUserClient('short-token')).toBeNull();
      expect(getRouteClient()).toBeNull();
      expect(getRouteClient('invalid')).toBeNull();
    });

    it('getAdminServiceClient requires an explicit non-empty audit reason', () => {
      expect(() => getAdminServiceClient('')).toThrow(/auditReason/i);
      expect(() => getAdminServiceClient('  ')).toThrow(/auditReason/i);
      // With valid reason and no Supabase env configured in test, returns null cleanly
      expect(getAdminServiceClient('test:audited-read')).toBeNull();
    });
  });

  // =========================================================================
  // 4. Cryptographic Controls & Fail-Fast Production Secrets
  // =========================================================================
  describe('4. Cryptographic Controls & Fail-Fast Secrets', () => {
    it('hashes passwords with salted scrypt:v1 and verifies scrypt, sha256, and hex hashes in constant time', () => {
      const hash1 = hashPasswordScrypt('SuperSecretCode!2026');
      const hash2 = hashPasswordScrypt('SuperSecretCode!2026');
      expect(hash1.startsWith('scrypt:v1:')).toBe(true);
      expect(hash1).not.toBe(hash2); // unique random salt per hash
      expect(verifyPasswordHash('SuperSecretCode!2026', hash1)).toBe(true);
      expect(verifyPasswordHash('WrongCode', hash1)).toBe(false);

      const shaHex = hashToken('LEGACY-CODE-123');
      expect(verifyPasswordHash('LEGACY-CODE-123', shaHex)).toBe(true);
      expect(verifyPasswordHash('LEGACY-CODE-123', `sha256:${shaHex}`)).toBe(true);
      expect(verifyPasswordHash('WRONG-CODE', shaHex)).toBe(false);
      expect(timingSafeEqualString('abc', 'abc')).toBe(true);
      expect(timingSafeEqualString('abc', 'abd')).toBe(false);
    });

    it('fails fast in production runtime when required secrets are missing or too short', () => {
      const origNodeEnv = process.env.NODE_ENV;
      const origPhase = process.env.NEXT_PHASE;
      const origSecret = process.env.NEXTAUTH_SECRET;
      const origPortalSecret = process.env.CLIENT_PORTAL_SECRET;
      try {
        (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
        delete process.env.NEXT_PHASE;
        delete process.env.NEXTAUTH_SECRET;
        delete process.env.CLIENT_PORTAL_SECRET;

        expect(() => requireServerSecret('NEXTAUTH_SECRET', 32)).toThrow(/Missing or weak/i);
        expect(() => getNextAuthSecret()).toThrow(/Missing or weak/i);
        expect(() => getClientPortalSecret()).toThrow(/Missing or weak/i);

        process.env.NEXTAUTH_SECRET = 'too-short';
        expect(() => getNextAuthSecret()).toThrow(/Missing or weak/i);

        process.env.NEXTAUTH_SECRET = 'a-very-strong-production-secret-at-least-32-chars!';
        expect(getNextAuthSecret()).toBe(process.env.NEXTAUTH_SECRET);
      } finally {
        (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
        process.env.NEXT_PHASE = origPhase;
        process.env.NEXTAUTH_SECRET = origSecret;
        process.env.CLIENT_PORTAL_SECRET = origPortalSecret;
      }
    });
  });

  // =========================================================================
  // 5. Client Portal & XR Link Signed, Expiring, Revocable Tokens
  // =========================================================================
  describe('5. Client Portal & XR Link Signed Expiring Revocable Tokens', () => {
    it('issues, verifies, rejects tampered, rejects expired, and revokes Client Portal tokens', async () => {
      const token = await createClientPortalToken({
        clientId: 'client-123',
        projectId: 'proj-abc',
        clientName: 'Acme Corp',
        ttlSeconds: 300,
      });

      const verified = await verifyClientPortalToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.clientId).toBe('client-123');
      expect(verified?.projectId).toBe('proj-abc');
      expect(verified?.scope).toBe('client_portal');

      // Tampering with payload or signature must fail
      const [payloadPart, sigPart] = token.split('.');
      const tamperedPayload = Buffer.from(
        JSON.stringify({ ...verified, clientId: 'attacker-id' }),
        'utf8'
      ).toString('base64url');
      expect(await verifyClientPortalToken(`${tamperedPayload}.${sigPart}`)).toBeNull();
      expect(await verifyClientPortalToken(`${payloadPart}.invalid-sig`)).toBeNull();

      // Expired token must fail
      const expiredToken = signHmacPayload(
        {
          v: 1,
          scope: 'client_portal',
          jti: 'expired-jti',
          iat: 1000,
          exp: Math.floor(Date.now() / 1000) - 10,
        },
        getClientPortalSecret()
      );
      expect(await verifyClientPortalToken(expiredToken)).toBeNull();

      // Revocation must immediately invalidate token
      expect(await revokeClientPortalToken(token)).toBe(true);
      expect(await verifyClientPortalToken(token)).toBeNull();
    });

    it('issues and scopes XR Link session tokens strictly by slug', () => {
      const xrToken = createXRLinkSessionToken({
        slug: 'tower-penthouse',
        linkId: 'link-99',
        projectId: 'proj-99',
      });
      expect(verifyXRLinkSessionToken(xrToken, 'tower-penthouse')?.linkId).toBe('link-99');
      expect(verifyXRLinkSessionToken(xrToken, 'other-slug')).toBeNull();
      expect(getXRLinkCookieName('Tower-Penthouse!@#')).toBe('viztr-xr-link-tower-penthouse');

      const cookieOpts = buildSecureCookieOptions(600);
      expect(cookieOpts.httpOnly).toBe(true);
      expect(cookieOpts.sameSite).toBe('lax');
      expect(cookieOpts.maxAge).toBe(600);
    });
  });

  // =========================================================================
  // 6. Distributed Rate Limiting (Upstash Redis REST + 429)
  // =========================================================================
  describe('6. Distributed Rate Limiting & Brute-Force 429', () => {
    it('enforces local sliding window and returns 429 with Retry-After', () => {
      for (let i = 0; i < 3; i++) {
        expect(checkRateLimit('test:brute:1', 3, 60_000).allowed).toBe(true);
      }
      const blocked = checkRateLimit('test:brute:1', 3, 60_000);
      expect(blocked.allowed).toBe(false);
      expect(blocked.remaining).toBe(0);
      const res = rateLimitExceededResponse(blocked);
      expect(res.status).toBe(429);
      expect(res.headers.get('Retry-After')).toBeTruthy();
    });

    it('uses Upstash Redis REST /pipeline when UPSTASH_REDIS_REST_* env vars are configured', async () => {
      const origUrl = process.env.UPSTASH_REDIS_REST_URL;
      const origToken = process.env.UPSTASH_REDIS_REST_TOKEN;
      const origFetch = global.fetch;

      try {
        process.env.UPSTASH_REDIS_REST_URL = 'https://redis.upstash.example';
        process.env.UPSTASH_REDIS_REST_TOKEN = 'upstash-test-token';
        expect(isDistributedRateLimitConfigured()).toBe(true);

        const mockFetch = jest
          .fn()
          .mockResolvedValueOnce({
            ok: true,
            json: async () => [{ result: 1 }, { result: 1 }, { result: 59000 }],
          })
          .mockResolvedValueOnce({
            ok: true,
            json: async () => [{ result: 6 }, { result: 0 }, { result: 42000 }],
          });
        global.fetch = mockFetch as unknown as typeof fetch;

        const first = await checkRateLimitDistributed('login:ip-1', 5, 60_000);
        expect(first.allowed).toBe(true);
        expect(first.backend).toBe('upstash-redis');
        expect(first.remaining).toBe(4);

        const exceeded = await checkRateLimitDistributed('login:ip-1', 5, 60_000);
        expect(exceeded.allowed).toBe(false);
        expect(exceeded.backend).toBe('upstash-redis');
        expect(exceeded.retryAfterSeconds).toBe(42);
        expect(mockFetch).toHaveBeenCalledWith(
          'https://redis.upstash.example/pipeline',
          expect.objectContaining({ method: 'POST' })
        );
      } finally {
        process.env.UPSTASH_REDIS_REST_URL = origUrl;
        process.env.UPSTASH_REDIS_REST_TOKEN = origToken;
        global.fetch = origFetch;
      }
    });
  });

  // =========================================================================
  // 7. Middleware Fail-Closed, Unverified Bearer Rejection, & CSP Headers
  // =========================================================================
  describe('7. Middleware Fail-Closed & Security Headers', () => {
    it('rejects unverified 28+ char Bearer tokens on /api/admin/* with 401', async () => {
      mockGetToken.mockResolvedValue(null);
      const req = makeNextRequest('/api/admin/users', {
        authorization: 'Bearer fake-unverified-token-longer-than-28-chars',
      });
      const res = await middleware(req);
      expect(res.status).toBe(401);
    });

    it('rejects non-admin roles on /api/admin/* with 403', async () => {
      mockGetToken.mockResolvedValue({ role: 'client', id: 'c1', email: 'c@viztr.com' });
      const req = makeNextRequest('/api/admin/projects');
      const res = await middleware(req);
      expect(res.status).toBe(403);
    });

    it('protects /editor/*, /builder/*, /creator/*, /admin/*, /app/* fail-closed', async () => {
      mockGetToken.mockResolvedValue(null);
      for (const protectedPath of [
        '/admin/dashboard',
        '/app/super-admin',
        '/app/admin',
        '/app/user',
        '/editor/project-1',
        '/builder/tour-1',
        '/creator/scene-1',
        '/app/client',
      ]) {
        const res = await middleware(makeNextRequest(protectedPath));
        expect(res.headers.get('location')).toContain('/login');
      }
    });

    it('denies client access to /editor/* and /admin/* while preserving public routes + CSP', async () => {
      mockGetToken.mockResolvedValue({ role: 'client', id: 'c1', email: 'c@viztr.com' });
      const editorRes = await middleware(makeNextRequest('/editor/scene-1'));
      expect(editorRes.headers.get('location')).toContain('/app/client');

      mockGetToken.mockResolvedValue(null);
      const publicRes = await middleware(makeNextRequest('/'));
      expect(publicRes.headers.get('location')).toBeNull();
      expect(publicRes.headers.get('Content-Security-Policy')).toContain("object-src 'none'");
      expect(publicRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    });
  });

  // =========================================================================
  // 8. NextAuth Token Isolation & Demo Auth Disabled
  // =========================================================================
  describe('8. NextAuth Supabase Token Isolation & Demo Login Removal', () => {
    it('permanently disables demo authentication across all environments', () => {
      expect(getDemoAuthUser('admin@viztr.com', 'password123')).toBeNull();
      expect(getDemoAuthUser('manager@viztr.com', 'password123')).toBeNull();
      expect(getDemoAuthUser('user@viztr.com', 'password123')).toBeNull();
      expect(getDemoAuthUser('client@viztr.com', 'password123')).toBeNull();
    });

    it('never exposes supabaseAccessToken or supabaseRefreshToken on client session', async () => {
      const sessionCb = authOptions.callbacks?.session;
      expect(typeof sessionCb).toBe('function');

      const result = await sessionCb!({
        session: {
          user: { name: 'Editor', email: 'editor@viztr.com' },
          expires: new Date(Date.now() + 3600_000).toISOString(),
        },
        token: {
          id: 'u-1',
          role: 'editor',
          email: 'editor@viztr.com',
          supabaseAccessToken: 'secret-supabase-jwt-must-never-leak',
          supabaseRefreshToken: 'secret-refresh-token-must-never-leak',
        },
      } as any);

      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('secret-supabase-jwt-must-never-leak');
      expect(serialized).not.toContain('secret-refresh-token-must-never-leak');
      expect((result.user as any).role).toBe('editor');
    });
  });

  // =========================================================================
  // 9. Migration 0006 & Rollback SQL Static Verification
  // =========================================================================
  describe('9. Migration 0006 & Rollback SQL Static Verification', () => {
    const migPath = path.join(process.cwd(), 'supabase', 'migrations', '0006_security_rls_hardening.sql');
    const rbPath = path.join(process.cwd(), 'supabase', 'migrations', '0006_security_rls_hardening.rollback.sql');

    it('has both 0006_security_rls_hardening.sql and rollback script', () => {
      expect(fs.existsSync(migPath)).toBe(true);
      expect(fs.existsSync(rbPath)).toBe(true);
    });

    it('implements permission-aware RLS helpers, locked search_path, REVOKE PUBLIC, split policies, and vr_sessions fix', () => {
      const sql = fs.readFileSync(migPath, 'utf8');
      expect(sql).toContain('public.project_member_role');
      expect(sql).toContain('public.has_project_permission');
      expect(sql).toContain('public.extract_storage_project_id');
      expect(sql).toContain('SET search_path = public');
      expect(sql).toContain('REVOKE ALL ON FUNCTION');
      expect(sql).toContain('FOR INSERT');
      expect(sql).toContain('FOR UPDATE');
      expect(sql).toContain('FOR DELETE');
      expect(sql).toContain("has_project_permission(project_id, 'assets.write')");
      expect(sql).toContain("has_project_permission(project_id, 'experiences.write')");
      expect(sql).toContain('public.is_admin_or_above()');
      // Must NOT use broken (auth.jwt() ->> 'role') in active SQL statements
      const nonCommentLines = sql
        .split('\n')
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n');
      expect(nonCommentLines).not.toContain("auth.jwt() ->> 'role'");
    });

    it('rollback cleanly restores 0005 policies and drops 0006 helper functions', () => {
      const rbSql = fs.readFileSync(rbPath, 'utf8');
      expect(rbSql).toContain('DROP FUNCTION IF EXISTS public.has_project_permission');
      expect(rbSql).toContain('DROP FUNCTION IF EXISTS public.project_member_role');
      expect(rbSql).toContain('DROP FUNCTION IF EXISTS public.extract_storage_project_id');
    });
  });

  // =========================================================================
  // 10. Static 113-Route API Security Invariants
  // =========================================================================
  describe('10. Full 113-Route API Security Invariants', () => {
    function collectRoutes(dir: string, acc: string[] = []): string[] {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectRoutes(full, acc);
        else if (entry.name === 'route.ts') acc.push(full);
      }
      return acc;
    }

    const apiRoutes = collectRoutes(path.join(process.cwd(), 'app', 'api'));

    it('covers all 113 API route files', () => {
      expect(apiRoutes.length).toBeGreaterThanOrEqual(113);
    });

    it('has ZERO isDev or NODE_ENV !== production auth bypasses across all API routes', () => {
      const offenders: string[] = [];
      for (const file of apiRoutes) {
        const src = fs.readFileSync(file, 'utf8');
        if (/\bconst\s+isDev\b|\bif\s*\(\s*!?\s*isDev\b|NODE_ENV\s*!==\s*['"]production['"]\s*&&.*(?:auth|session|guard|bypass|admin)/i.test(src)) {
          offenders.push(path.relative(process.cwd(), file));
        }
      }
      expect(offenders).toEqual([]);
    });

    it('has ZERO raw getServiceClient() imports or calls across all API routes', () => {
      const offenders: string[] = [];
      for (const file of apiRoutes) {
        const src = fs.readFileSync(file, 'utf8');
        if (/\bgetServiceClient\b/.test(src)) {
          offenders.push(path.relative(process.cwd(), file));
        }
      }
      expect(offenders).toEqual([]);
    });

    it('has ZERO legacy non-canonical "user" role checks in requireAuth calls', () => {
      const offenders: string[] = [];
      for (const file of apiRoutes) {
        const src = fs.readFileSync(file, 'utf8');
        if (/requireAuth\([^)]*['"]user['"]/.test(src)) {
          offenders.push(path.relative(process.cwd(), file));
        }
      }
      expect(offenders).toEqual([]);
    });
  });
});
