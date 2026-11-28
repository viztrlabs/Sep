import { createHmac } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/api-guard';
import { verifyProjectAccess } from '@/lib/auth/project-access';
import { getNextAuthSecret, timingSafeEqualString } from '@/lib/security/crypto';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EDITOR_LAUNCH_TTL_SECONDS = Number(process.env.EDITOR_LAUNCH_TTL_SECONDS || '3600');

function getEditorLaunchSecret(): string {
  const configured = process.env.EDITOR_LAUNCH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  return getNextAuthSecret();
}

function base64UrlEncode(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signLaunchToken(payload: Record<string, unknown>): string {
  const secret = getEditorLaunchSecret();
  const header = base64UrlEncode(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = base64UrlEncode(Buffer.from(JSON.stringify(payload)));
  const data = `${header}.${body}`;

  const signature = createHmac('sha256', secret).update(data).digest('base64');
  const encodedSignature = signature.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

  return `${data}.${encodedSignature}`;
}

function verifyLaunchToken(token: string): Record<string, unknown> | null {
  let secret: string;
  try {
    secret = getEditorLaunchSecret();
  } catch {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [header, body, signature] = parts;
  if (!header || !body || !signature) {
    return null;
  }

  const data = `${header}.${body}`;
  const expectedSignature = createHmac('sha256', secret).update(data).digest('base64');
  const encodedExpected = expectedSignature.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

  if (!timingSafeEqualString(signature, encodedExpected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireStaff(req);
    if (guard.error) return guard.error;

    const body = await req.json().catch(() => ({}));
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';

    if (!projectId) {
      return NextResponse.json({ success: false, error: 'projectId is required' }, { status: 400 });
    }

    const access = await verifyProjectAccess(guard.userId, projectId, guard.role, 'write');
    if (!access.allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const now = Math.floor(Date.now() / 1000);
    const payload: Record<string, unknown> = {
      sub: guard.userId,
      projectId,
      iss: 'viztr',
      iat: now,
      exp: now + EDITOR_LAUNCH_TTL_SECONDS,
      user: {
        id: guard.userId,
        name: guard.user?.name,
        email: guard.user?.email,
        role: guard.role,
      },
    };

    const token = signLaunchToken(payload);

    return NextResponse.json({ success: true, token });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'failed to create launch token' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return NextResponse.json({ success: false, error: 'Missing token' }, { status: 401 });
    }

    const payload = verifyLaunchToken(token);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Invalid or expired token' }, { status: 401 });
    }

    return NextResponse.json({ success: true, payload });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'failed to validate token' },
      { status: 500 }
    );
  }
}
