export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/api-guard';
import { applyRateLimit } from '@/lib/api/validation';
import { getContactStore, updateContactStatusInStore } from '@/lib/contact-store';
import { sendEmail } from '@/lib/email-service';

const RespondSchema = z.object({
  action: z.enum(['approve', 'respond', 'archive']),
  replyMessage: z.string().trim().min(1).max(3000).optional(),
  notifyUser: z.boolean().optional().default(true),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;

  const rateLimited = await applyRateLimit(request, { limit: 30, window: '60 s' });
  if (rateLimited) return rateLimited;

  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = RespondSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid response payload', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const submissions = await getContactStore();
    const existing = submissions.find((s) => s.id === id);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Submission not found' }, { status: 404 });
    }

    const nextStatus = parsed.data.action === 'archive' ? 'archived' : 'responded';
    const updated = (await updateContactStatusInStore(id, nextStatus)) || {
      ...existing,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    };

    let emailDispatched = false;
    const serviceLabel = existing.service_interest || existing.service || 'Architectural Visualization';
    if (parsed.data.notifyUser && existing.email) {
      try {
        const res = await sendEmail({
          to: existing.email,
          subject:
            parsed.data.action === 'approve'
              ? `VizTR Project Brief Approved — ${serviceLabel}`
              : `Re: Your VizTR Inquiry — ${serviceLabel}`,
          text:
            parsed.data.replyMessage ||
            `Hello ${existing.name},\n\nThank you for contacting VizTR. Your project inquiry has been reviewed and approved by our visual directors. We will follow up with your itemized schedule shortly.\n\nBest regards,\nVizTR Studio & XR World`,
        });
        emailDispatched = res.ok;
      } catch {
        emailDispatched = false;
      }
    }

    return NextResponse.json({
      success: true,
      data: updated,
      emailDispatched,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to process submission workflow' },
      { status: 500 }
    );
  }
}
