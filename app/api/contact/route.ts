export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { applyRateLimit } from '@/lib/rate-limit';
import { generateRequestId, addRequestIdHeaders } from '@/lib/api/validation';
import {
  getContactStore,
  addContactToStore,
  applyContactFilters,
  paginateContacts,
  computeContactStats,
} from '@/lib/contact-store';
import { requireAuth } from '@/lib/api-guard';

const ContactBodySchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(254),
  company: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(40).optional(),
  service_interest: z.string().trim().max(120).optional(),
  service: z.string().trim().max(120).optional(),
  message: z.string().trim().max(4000).optional(),
});

// POST /api/contact - Submit contact form (public endpoint)
export async function POST(request: NextRequest) {
  const requestId = generateRequestId();
  const rateLimitResponse = await applyRateLimit(request, { limit: 10, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const body = await request.json().catch(() => ({}));
    const validated = ContactBodySchema.parse(body);

    const now = new Date().toISOString();
    const existing = await getContactStore();
    const svc = validated.service_interest || validated.service;
    const newSubmission = {
      id: `CONT-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`,
      name: validated.name,
      email: validated.email,
      company: validated.company,
      phone: validated.phone,
      service: svc,
      service_interest: svc,
      message: validated.message,
      status: 'new' as const,
      createdAt: now,
      created_at: now,
      updated_at: now,
    };

    await addContactToStore(newSubmission);

    try {
      const { sendContactNotification } = await import('@/lib/email-service');
      await sendContactNotification({
        id: newSubmission.id,
        name: newSubmission.name,
        email: newSubmission.email,
        company: newSubmission.company,
        service_interest: newSubmission.service_interest,
        message: newSubmission.message,
      });
    } catch {
      // Keep submission resilient
    }

    return addRequestIdHeaders(
      NextResponse.json(
        { success: true, data: newSubmission, meta: { timestamp: now, requestId } },
        { status: 201 }
      ),
      requestId
    );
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
        { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to submit contact form' } },
        { status: 500 }
      ),
      requestId
    );
  }
}

// GET /api/contact - List contact submissions (admin)
export async function GET(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  const requestId = generateRequestId();
  const rateLimitResponse = await applyRateLimit(request, { limit: 100, window: '60 s' });
  if (rateLimitResponse) return addRequestIdHeaders(rateLimitResponse, requestId);

  try {
    const searchParams = request.nextUrl.searchParams;
    const allContacts = await getContactStore();
    const filtered = applyContactFilters(allContacts, {
      search: searchParams.get('search') || undefined,
      status: searchParams.get('status') || undefined,
      service_interest: searchParams.get('service_interest') || undefined,
    });

    const page = parseInt(searchParams.get('page') || '1', 10) || 1;
    const limit = parseInt(searchParams.get('pageSize') || '20', 10) || 20;
    const paginated = paginateContacts(filtered, page, limit);

    return addRequestIdHeaders(
      NextResponse.json({
        success: true,
        data: paginated.data,
        total: paginated.total,
        page: paginated.page,
        pageSize: paginated.limit,
        totalPages: paginated.totalPages,
        stats: computeContactStats(allContacts),
      }),
      requestId
    );
  } catch {
    return addRequestIdHeaders(
      NextResponse.json(
        { success: false, error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch contact submissions' } },
        { status: 500 }
      ),
      requestId
    );
  }
}
