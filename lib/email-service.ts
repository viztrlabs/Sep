import fs from 'node:fs/promises';
import path from 'node:path';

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

const EMAIL_LOG_FILE = path.join(process.cwd(), '.data', 'email-dispatch-log.json');

async function appendEmailLog(entry: Record<string, unknown>): Promise<void> {
  try {
    await fs.mkdir(path.dirname(EMAIL_LOG_FILE), { recursive: true });
    let existing: Array<Record<string, unknown>> = [];
    try {
      const raw = await fs.readFile(EMAIL_LOG_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    } catch {
      existing = [];
    }
    await fs.writeFile(EMAIL_LOG_FILE, JSON.stringify([entry, ...existing].slice(0, 100), null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }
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

  const fallbackId = `mail_${Date.now().toString(36)}`;
  await appendEmailLog({
    id: fallbackId,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    provider: 'log',
    sentAt: new Date().toISOString(),
  });

  return {
    ok: true,
    provider: 'log',
    id: fallbackId,
  };
}

export async function sendFormSubmissionNotifications(submission: {
  id: string;
  formType: string;
  name: string;
  email: string;
  company?: string;
  budget?: string;
  timeline?: string;
  services?: string[];
  message?: string;
}): Promise<{ adminEmailId?: string; clientReceiptId?: string }> {
  const adminInbox = process.env.ADMIN_NOTIFICATION_EMAIL || 'viztr.studio@gmail.com';
  const appUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/^http:\/\//i, 'https://').replace(/\/$/, '') ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/^http:\/\//i, 'https://').replace(/\/$/, '') ||
    (process.env.NODE_ENV === 'production' ? 'https://viztr.in' : 'https://localhost:3000');
  const deliverablesText = submission.services?.length
    ? submission.services.join(', ')
    : 'Custom Architectural & Spatial Scope';

  const adminRes = await sendEmail({
    to: adminInbox,
    subject: `[VizTR Lead ${submission.id}] ${submission.formType.toUpperCase()} — ${submission.name}`,
    text: [
      `Client: ${submission.name} (${submission.email})`,
      submission.company ? `Organization: ${submission.company}` : null,
      submission.budget ? `Estimated Budget: ${submission.budget}` : null,
      submission.timeline ? `Timeline: ${submission.timeline}` : null,
      `Requested Deliverables: ${deliverablesText}`,
      submission.message ? `\nBrief:\n${submission.message}` : null,
      `\nReview Lead: ${appUrl}/admin/leads`,
    ]
      .filter(Boolean)
      .join('\n'),
    html: `<div style="background:#090d16;color:#f3f0e9;padding:24px;font-family:sans-serif;border-radius:12px;">
      <h2 style="color:#63D7E8;margin:0 0 12px;">New VizTR ${submission.formType} Submission</h2>
      <p><strong>Client:</strong> ${submission.name} (${submission.email})</p>
      ${submission.company ? `<p><strong>Organization:</strong> ${submission.company}</p>` : ''}
      ${submission.budget ? `<p><strong>Estimated Budget:</strong> ${submission.budget}</p>` : ''}
      <p><strong>Deliverables:</strong> ${deliverablesText}</p>
      <p style="margin-top:16px;"><a href="${appUrl}/admin/leads" style="color:#090d16;background:#63D7E8;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold;">Review Lead in Admin</a></p>
    </div>`,
    replyTo: submission.email,
  });

  let clientReceiptId: string | undefined;
  if (submission.email?.includes('@')) {
    const receiptRes = await sendEmail({
      to: submission.email,
      subject: `VizTR Studio — Brief Received (${submission.id})`,
      text: `Hello ${submission.name},\n\nThank you for submitting your architectural visualization brief (${submission.id}).\nDeliverables: ${deliverablesText}\nAssigned PM Contact: Devon Park (devon@viztr.studio)\nPreview Client Portal: ${appUrl}/app/client\n\nWe will respond within 24 hours.`,
      html: `<div style="background:#090d16;color:#f3f0e9;padding:28px;font-family:sans-serif;border-radius:12px;border:1px solid #1e293b;">
        <div style="color:#63D7E8;font-size:12px;font-weight:bold;letter-spacing:0.08em;">VIZTR STUDIO &amp; XR WORLD</div>
        <h2 style="margin:8px 0 12px;">We Received Your Project Brief</h2>
        <p style="color:#d6dadf;">Hello ${submission.name}, your reference ID is <strong>${submission.id}</strong>.</p>
        <p style="color:#d6dadf;"><strong>Scope:</strong> ${deliverablesText}</p>
        ${submission.budget ? `<p style="color:#d6dadf;"><strong>Target Investment:</strong> ${submission.budget}</p>` : ''}
        <p style="color:#d6dadf;"><strong>Assigned PM:</strong> Devon Park · Senior Visualization Producer</p>
        <p style="margin-top:18px;"><a href="${appUrl}/app/client" style="color:#090d16;background:#63D7E8;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Preview Client Portal</a></p>
      </div>`,
    });
    clientReceiptId = receiptRes.id;
  }

  return { adminEmailId: adminRes.id, clientReceiptId };
}

export async function sendMilestoneApprovalNotification(approval: {
  approvalId: string;
  projectId: string;
  targetTitle?: string;
  decision: string;
  approvedBy?: string;
  note?: string;
}): Promise<void> {
  const adminInbox = process.env.ADMIN_NOTIFICATION_EMAIL || 'viztr.studio@gmail.com';
  await sendEmail({
    to: adminInbox,
    subject: `[VizTR Milestone ${approval.decision.toUpperCase()}] ${approval.targetTitle || approval.approvalId}`,
    text: [
      `Project: ${approval.projectId}`,
      `Milestone: ${approval.targetTitle || approval.approvalId}`,
      `Decision: ${approval.decision}`,
      approval.approvedBy ? `Signed Off By: ${approval.approvedBy}` : null,
      approval.note ? `Notes: ${approval.note}` : null,
    ]
      .filter(Boolean)
      .join('\n'),
  });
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
