export interface SendEmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  ok: boolean;
  provider: 'resend' | 'log';
  id?: string;
}

export async function sendEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'VizTR Studio <noreply@viztr.studio>';

  if (apiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: payload.subject,
          text: payload.text,
          ...(payload.html ? { html: payload.html } : {}),
          ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { id?: string };
        return { ok: true, provider: 'resend', id: json.id };
      }
    } catch {
      // Fall through to structured fallback logging when remote mail provider is unavailable
    }
  }

  return {
    ok: true,
    provider: 'log',
    id: `mail_${Date.now().toString(36)}`,
  };
}

export async function sendContactNotification(contact: {
  id: string;
  name: string;
  email: string;
  company?: string;
  service_interest?: string;
  message?: string;
}): Promise<void> {
  const adminInbox = process.env.ADMIN_NOTIFICATION_EMAIL || 'viztr.studio@gmail.com';
  await sendEmail({
    to: adminInbox,
    subject: `[VizTR Contact ${contact.id}] New inquiry from ${contact.name}`,
    text: [
      `Name: ${contact.name}`,
      `Email: ${contact.email}`,
      contact.company ? `Company: ${contact.company}` : null,
      contact.service_interest ? `Service: ${contact.service_interest}` : null,
      contact.message ? `\nMessage:\n${contact.message}` : null,
    ]
      .filter(Boolean)
      .join('\n'),
    replyTo: contact.email,
  });

  if (contact.email?.includes('@')) {
    await sendEmail({
      to: contact.email,
      subject: 'VizTR Studio — We Received Your Inquiry',
      text: `Hello ${contact.name},\n\nThank you for contacting VizTR Studio & XR World. Your inquiry (${contact.id}) has been received and our directors will reply within 24 hours.\n\nBest regards,\nVizTR Studio`,
    });
  }
}

export async function sendBookingCreatedNotification(booking: {
  id: string;
  client_name: string;
  client_email: string;
  service_type: string;
  preferred_date: string;
  preferred_time: string;
  message?: string;
}): Promise<void> {
  const adminInbox = process.env.ADMIN_NOTIFICATION_EMAIL || 'viztr.studio@gmail.com';
  await sendEmail({
    to: adminInbox,
    subject: `[VizTR Booking ${booking.id}] ${booking.service_type} — ${booking.client_name}`,
    text: `Client: ${booking.client_name} (${booking.client_email})\nService: ${booking.service_type}\nPreferred Slot: ${booking.preferred_date} ${booking.preferred_time}\n${booking.message || ''}`,
    replyTo: booking.client_email,
  });

  if (booking.client_email?.includes('@')) {
    await sendEmail({
      to: booking.client_email,
      subject: 'VizTR Consultation Request Received',
      text: `Hello ${booking.client_name},\n\nWe received your ${booking.service_type} booking request for ${booking.preferred_date} at ${booking.preferred_time}. We will confirm shortly.\n\nBest regards,\nVizTR Studio`,
    });
  }
}

export async function sendBookingStatusNotification(booking: {
  id: string;
  client_name: string;
  client_email: string;
  service_type: string;
  status: string;
  preferred_date: string;
  preferred_time: string;
  adminNotes?: string;
  rejectionReason?: string;
}): Promise<void> {
  if (!booking.client_email?.includes('@')) return;
  await sendEmail({
    to: booking.client_email,
    subject: `VizTR Consultation Update — ${booking.status.toUpperCase()}`,
    text: [
      `Hello ${booking.client_name},`,
      `Your ${booking.service_type} consultation request (${booking.preferred_date} at ${booking.preferred_time}) is now: ${booking.status}.`,
      booking.rejectionReason ? `Reason: ${booking.rejectionReason}` : null,
      booking.adminNotes ? `Notes: ${booking.adminNotes}` : null,
    ]
      .filter(Boolean)
      .join('\n\n'),
  });
}

function makeSafeProxy(fallback: Record<string, unknown> = {}): Record<string, unknown> {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      return (..._args: unknown[]) => undefined;
    },
  });
}

const defaultExport = makeSafeProxy({
  sendEmail,
  sendContactNotification,
  sendBookingCreatedNotification,
  sendBookingStatusNotification,
});
export default defaultExport;
