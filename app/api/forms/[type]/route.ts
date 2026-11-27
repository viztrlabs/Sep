export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit } from '@/lib/api-guard';
import { isLeadType, saveLead } from '@/lib/leadsStore';
import { addContactToStore } from '@/lib/contact-store';
import { sendEmail } from '@/lib/email-service';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> }
) {
  const rateLimited = enforceRateLimit(request, 'public:forms', 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const { type } = await params;
    const body = await request.json();

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid form payload' }, { status: 400 });
    }

    // Honeypot spam protection check
    if (body._hp_field || body.honeypot) {
      return NextResponse.json({ success: false, error: 'Spam detected' }, { status: 400 });
    }

    if (!isLeadType(type)) {
      return NextResponse.json({ success: false, error: 'Invalid form submission type' }, { status: 400 });
    }

    const lead = await saveLead(type, body);

    const submitterEmail = typeof body.email === 'string' ? body.email.trim() : '';
    const submitterName = typeof body.name === 'string' ? body.name.trim() : 'Client';
    const serviceInterest =
      typeof body.service === 'string'
        ? body.service.trim()
        : typeof body.service_interest === 'string'
        ? body.service_interest.trim()
        : undefined;
    const messageText = typeof body.message === 'string' ? body.message.trim() : '';

    // Mirror non-Supabase fallback submissions into ContactManager store
    if ((type === 'contact' || type === 'quote') && lead.source === 'memory') {
      const now = new Date().toISOString();
      await addContactToStore({
        id: lead.id || `CT-${Date.now().toString(36).toUpperCase()}`,
        name: submitterName,
        email: submitterEmail,
        phone: typeof body.phone === 'string' ? body.phone.trim() : undefined,
        company: typeof body.company === 'string' ? body.company.trim() : undefined,
        service: serviceInterest,
        service_interest: serviceInterest,
        message: messageText,
        status: 'new',
        createdAt: now,
        created_at: now,
        updated_at: now,
      });
    }

    // Dispatch admin & user email notifications (best-effort, non-blocking failure)
    const adminInbox = process.env.ADMIN_NOTIFICATION_EMAIL || 'viztr.studio@gmail.com';
    const notificationsSent = { admin: false, user: false };

    try {
      const adminRes = await sendEmail({
        to: adminInbox,
        subject: `[VizTR ${type.toUpperCase()}] New inquiry from ${submitterName}`,
        text: [
          `Submission Type: ${type}`,
          `Name: ${submitterName}`,
          submitterEmail ? `Email: ${submitterEmail}` : null,
          serviceInterest ? `Service: ${serviceInterest}` : null,
          messageText ? `\nDetails:\n${messageText}` : null,
        ]
          .filter(Boolean)
          .join('\n'),
        replyTo: submitterEmail || undefined,
      });
      notificationsSent.admin = adminRes.ok;

      if (submitterEmail && submitterEmail.includes('@')) {
        const userRes = await sendEmail({
          to: submitterEmail,
          subject: 'VizTR Studio — We Received Your Architectural Brief',
          text: `Hello ${submitterName},\n\nThank you for contacting VizTR. We have logged your ${type} inquiry${
            serviceInterest ? ` for ${serviceInterest}` : ''
          } and our visual directors will respond with an itemized schedule within 24 hours.\n\nBest regards,\nVizTR Studio & XR World`,
        });
        notificationsSent.user = userRes.ok;
      }
    } catch {
      // Keep submission resilient if mail transport is offline
    }

    return NextResponse.json(
      {
        success: true,
        id: lead.id,
        type,
        source: lead.source,
        notifications: notificationsSent,
        message: `Form of type ${type} received and persisted.`,
        receivedAt: lead.receivedAt,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Internal server error processing form' },
      { status: 500 }
    );
  }
}
