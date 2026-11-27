import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit, requireSuperAdmin, sanitizeString } from '@/lib/api-guard';
import { getSupabaseRepository } from '@/lib/repositories';
import { encryptSecret, fingerprintSecret } from '@/lib/security/crypto';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROPERTY_ID_REGEX = /^[0-9]{4,20}$/;

function redactCredentialRecord(record: any) {
  if (!record || typeof record !== 'object') return null;
  const { privateKey, private_key, encryptedPrivateKey, encrypted_private_key, ...safeFields } = record;
  return {
    ...safeFields,
    hasPrivateKey: Boolean(privateKey || private_key || encryptedPrivateKey || encrypted_private_key),
    keyFingerprint: record.keyFingerprint || record.key_fingerprint || null,
  };
}

// GET /api/admin/ga4/credentials - Get active GA4 credentials (redacted — never exposes private key)
export async function GET(req: NextRequest) {
  try {
    const rateLimited = enforceRateLimit(req, 'admin:ga4:get', 60, 60_000);
    if (rateLimited) return rateLimited;

    const guard = await requireSuperAdmin(req);
    if (guard.error) return guard.error;

    const repo = getSupabaseRepository();
    const active = await repo.ga4Credentials.findActive();

    return NextResponse.json({
      success: true,
      data: redactCredentialRecord(active),
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch GA4 credentials' },
      { status: 500 }
    );
  }
}

// POST /api/admin/ga4/credentials - Create new encrypted GA4 credentials
export async function POST(req: NextRequest) {
  try {
    const rateLimited = enforceRateLimit(req, 'admin:ga4:write', 20, 60_000);
    if (rateLimited) return rateLimited;

    const guard = await requireSuperAdmin(req);
    if (guard.error) return guard.error;

    const body = await req.json();
    const propertyId = sanitizeString(body?.propertyId, 32);
    const serviceAccountEmail = sanitizeString(body?.serviceAccountEmail, 254).toLowerCase();
    const rawPrivateKey = typeof body?.privateKey === 'string' ? body.privateKey.trim() : '';

    if (!propertyId || !serviceAccountEmail || !rawPrivateKey) {
      return NextResponse.json(
        { success: false, error: 'Property ID, service account email, and private key are required' },
        { status: 400 }
      );
    }

    if (!PROPERTY_ID_REGEX.test(propertyId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid GA4 Property ID format (digits only)' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(serviceAccountEmail)) {
      return NextResponse.json(
        { success: false, error: 'Invalid service account email format' },
        { status: 400 }
      );
    }

    if (!rawPrivateKey.includes('BEGIN PRIVATE KEY') || !rawPrivateKey.includes('END PRIVATE KEY')) {
      return NextResponse.json(
        { success: false, error: 'Invalid private key format. Must be PEM format with BEGIN/END PRIVATE KEY' },
        { status: 400 }
      );
    }

    const encryptedPrivateKey = encryptSecret(rawPrivateKey);
    const keyFingerprint = fingerprintSecret(rawPrivateKey);

    const repo = getSupabaseRepository();
    const created = await repo.ga4Credentials.create({
      propertyId,
      serviceAccountEmail,
      privateKey: encryptedPrivateKey,
      keyFingerprint,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });

    return NextResponse.json({
      success: true,
      data: redactCredentialRecord(created),
      message: 'GA4 credentials encrypted and saved successfully',
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to create GA4 credentials' },
      { status: 500 }
    );
  }
}

// PUT /api/admin/ga4/credentials - Update encrypted GA4 credentials
export async function PUT(req: NextRequest) {
  try {
    const rateLimited = enforceRateLimit(req, 'admin:ga4:write', 20, 60_000);
    if (rateLimited) return rateLimited;

    const guard = await requireSuperAdmin(req);
    if (guard.error) return guard.error;

    const body = await req.json();
    const id = sanitizeString(body?.id, 128);

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Credentials ID is required' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};

    if (body.propertyId !== undefined) {
      const propertyId = sanitizeString(body.propertyId, 32);
      if (!PROPERTY_ID_REGEX.test(propertyId)) {
        return NextResponse.json({ success: false, error: 'Invalid GA4 Property ID format' }, { status: 400 });
      }
      updatePayload.propertyId = propertyId;
    }

    if (body.serviceAccountEmail !== undefined) {
      const email = sanitizeString(body.serviceAccountEmail, 254).toLowerCase();
      if (!EMAIL_REGEX.test(email)) {
        return NextResponse.json({ success: false, error: 'Invalid service account email format' }, { status: 400 });
      }
      updatePayload.serviceAccountEmail = email;
    }

    if (body.privateKey) {
      const rawPrivateKey = typeof body.privateKey === 'string' ? body.privateKey.trim() : '';
      if (!rawPrivateKey.includes('BEGIN PRIVATE KEY') || !rawPrivateKey.includes('END PRIVATE KEY')) {
        return NextResponse.json(
          { success: false, error: 'Invalid private key format. Must be PEM format with BEGIN/END PRIVATE KEY' },
          { status: 400 }
        );
      }
      updatePayload.privateKey = encryptSecret(rawPrivateKey);
      updatePayload.keyFingerprint = fingerprintSecret(rawPrivateKey);
    }

    if (body.isActive !== undefined) {
      updatePayload.isActive = Boolean(body.isActive);
    }

    const repo = getSupabaseRepository();
    const updated = await repo.ga4Credentials.update(id, updatePayload);

    return NextResponse.json({
      success: true,
      data: redactCredentialRecord(updated),
      message: 'GA4 credentials updated successfully',
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to update GA4 credentials' },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/ga4/credentials - Delete GA4 credentials
export async function DELETE(req: NextRequest) {
  try {
    const rateLimited = enforceRateLimit(req, 'admin:ga4:write', 20, 60_000);
    if (rateLimited) return rateLimited;

    const guard = await requireSuperAdmin(req);
    if (guard.error) return guard.error;

    const { searchParams } = new URL(req.url);
    const id = sanitizeString(searchParams.get('id'), 128);

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Credentials ID is required' },
        { status: 400 }
      );
    }

    const repo = getSupabaseRepository();
    await repo.ga4Credentials.delete(id);

    return NextResponse.json({
      success: true,
      message: 'GA4 credentials deleted successfully',
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to delete GA4 credentials' },
      { status: 500 }
    );
  }
}
