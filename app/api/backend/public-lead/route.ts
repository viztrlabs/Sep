export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { persistLeadToSupabase } from '@/lib/backend/supabase-workspace-repo';
import { appendLocalLead } from '@/lib/backend/local-workspace-store';
import type { CanonicalServiceKey } from '@/lib/frontend/types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_SERVICES: readonly CanonicalServiceKey[] = [
  'still-renders',
  'walkthrough-animation',
  'webxr',
  'webar',
  'virtual-reality',
  'virtual-tour',
  'vizsplat',
];

/**
 * POST /api/backend/public-lead
 * Rate-limited public lead intake route persisting enquiries to Supabase when configured.
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  const rateLimited = enforceRateLimit(req, 'backend:public-lead', 15, 60_000);
  if (rateLimited) return rateLimited;

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const fullName = sanitizeString(payload.fullName, 120);
  const email = sanitizeString(payload.email, 160).toLowerCase();
  const company = sanitizeString(payload.company, 160);
  const phone = sanitizeString(payload.phone, 40);
  const notes = sanitizeString(payload.notes, 2000);
  const projectTypology = sanitizeString(payload.projectTypology, 120) || 'Architectural Project';
  const budgetRange = sanitizeString(payload.budgetRange, 80) || 'Custom';
  const targetTimeline = sanitizeString(payload.targetTimeline, 80) || 'Flexible';

  if (!fullName || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { success: false, error: 'Valid full name and email address are required' },
      { status: 400 }
    );
  }

  const rawServices = Array.isArray(payload.requestedServices) ? payload.requestedServices : [];
  const requestedServices = rawServices.filter(
    (s): s is CanonicalServiceKey =>
      typeof s === 'string' && (ALLOWED_SERVICES as readonly string[]).includes(s)
  );

  const leadInput = {
    fullName,
    email,
    company,
    phone: phone || undefined,
    requestedServices:
      requestedServices.length > 0 ? requestedServices : (['still-renders'] as CanonicalServiceKey[]),
    projectTypology,
    budgetRange,
    targetTimeline,
    notes,
  };

  if (!isSupabaseAdminConfigured()) {
    const localLead = appendLocalLead(leadInput);
    return NextResponse.json({
      success: true,
      configured: false,
      persisted: true,
      mode: 'local_preview',
      id: localLead.id,
    });
  }

  const result = await persistLeadToSupabase(leadInput);

  return NextResponse.json({
    success: true,
    configured: true,
    persisted: result.persisted,
    id: result.id,
  });
}
