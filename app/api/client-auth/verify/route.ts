export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimitAsync } from '@/lib/api-guard';
import { generateRequestId, addRequestIdHeaders } from '@/lib/api/validation';
import { listClientDirectory } from '@/lib/client-directory';
import {
  CLIENT_PORTAL_COOKIE,
  buildSecureCookieOptions,
  createClientPortalToken,
} from '@/lib/client-auth';
import {
  hashToken,
  timingSafeEqualString,
  verifyPasswordHash,
} from '@/lib/security/crypto';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const VerifyClientSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  accessCode: z.string().trim().min(1).max(128),
});

// POST /api/client-auth/verify - Verify project ID + access code
export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const rateLimitResponse = await enforceRateLimitAsync(
    request,
    'client-auth:verify',
    10,
    60_000
  );
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const body = await request.json().catch(() => ({}));
    const validated = VerifyClientSchema.parse(body);

    // 1. Primary path: verify against Supabase projects.access_code_hash or project_access_tokens
    if (isSupabaseAdminConfigured()) {
      try {
        const admin = getSupabaseAdmin();
        const { data: project } = await admin
          .from('projects')
          .select('id, title, client_id, access_code_hash')
          .or(`id.eq.${validated.projectId},slug.eq.${validated.projectId}`)
          .maybeSingle();

        if (project) {
          let verified = false;
          let accessTokenId: string | undefined;

          if (
            project.access_code_hash &&
            verifyPasswordHash(validated.accessCode, project.access_code_hash)
          ) {
            verified = true;
          } else {
            const codeDigest = hashToken(validated.accessCode);
            const { data: tokenRow } = await admin
              .from('project_access_tokens')
              .select('id, expires_at, revoked_at')
              .eq('project_id', project.id)
              .eq('token_hash', codeDigest)
              .is('revoked_at', null)
              .maybeSingle();

            if (
              tokenRow &&
              (!tokenRow.expires_at ||
                new Date(tokenRow.expires_at).getTime() > Date.now())
            ) {
              verified = true;
              accessTokenId = tokenRow.id;
            }
          }

          if (verified) {
            const token = await createClientPortalToken({
              projectId: project.id,
              clientId: project.client_id || project.id,
              clientName: project.title || 'Project Client',
              accessTokenId,
            });

            const response = NextResponse.json(
              {
                success: true,
                data: {
                  projectId: project.id,
                  clientId: project.client_id || project.id,
                  clientName: project.title || 'Project Client',
                },
                meta: { timestamp: new Date().toISOString(), requestId },
              },
              { status: 200 }
            );

            response.cookies.set(
              CLIENT_PORTAL_COOKIE,
              token,
              buildSecureCookieOptions(60 * 60 * 12)
            );
            return addRequestIdHeaders(response, requestId);
          }
        }
      } catch {
        // Fall through to directory check if project lookup is not UUID or table unavailable
      }
    }

    // 2. Fallback client directory check using constant-time comparison (never echo accessCode)
    const clients = await listClientDirectory({ id: validated.projectId });

    const client = clients.find((c) => {
      const idMatches =
        timingSafeEqualString(c.id, validated.projectId) ||
        timingSafeEqualString(c.id.toUpperCase(), validated.projectId.toUpperCase());
      const codeMatches =
        timingSafeEqualString(c.portalAccessCode, validated.accessCode) ||
        timingSafeEqualString(
          c.portalAccessCode.toUpperCase(),
          validated.accessCode.toUpperCase()
        );
      return idMatches && codeMatches;
    });

    if (!client) {
      return addRequestIdHeaders(
        NextResponse.json(
          {
            success: false,
            error: {
              code: 'AUTH_ERROR',
              message: 'Invalid Project ID or Access Code',
            },
          },
          { status: 401 }
        ),
        requestId
      );
    }

    const token = await createClientPortalToken({
      clientId: client.id,
      projectId: client.id,
      clientName: client.name,
      clientFirm: client.firmName,
      clientEmail: client.email,
      assignedDirector: client.assignedDirector,
      tier: client.tier,
    });

    const response = NextResponse.json(
      {
        success: true,
        data: {
          clientId: client.id,
          clientName: client.name,
          clientFirm: client.firmName,
          clientEmail: client.email,
          assignedDirector: client.assignedDirector,
          tier: client.tier,
          activeProjects: client.activeProjects,
        },
        meta: { timestamp: new Date().toISOString(), requestId },
      },
      { status: 200 }
    );

    response.cookies.set(
      CLIENT_PORTAL_COOKIE,
      token,
      buildSecureCookieOptions(60 * 60 * 12)
    );

    return addRequestIdHeaders(response, requestId);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return addRequestIdHeaders(
        NextResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: error.issues?.[0]?.message || 'Invalid request',
              issues: error.issues,
            },
          },
          { status: 400 }
        ),
        requestId
      );
    }
    return addRequestIdHeaders(
      NextResponse.json(
        {
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'Authentication failed' },
        },
        { status: 500 }
      ),
      requestId
    );
  }
}
