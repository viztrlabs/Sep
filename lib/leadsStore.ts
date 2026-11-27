import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { sanitizeString } from '@/lib/api-guard';

export const ALLOWED_LEAD_TYPES = [
  'contact',
  'quote',
  'consultation',
  'booking',
  'newsletter',
  'partnership',
  'career',
] as const;

export type LeadType = (typeof ALLOWED_LEAD_TYPES)[number];

export interface PersistedLead {
  id: string;
  type: LeadType;
  receivedAt: string;
  source: 'supabase' | 'memory';
}

const memoryLeads: Array<PersistedLead & Record<string, unknown>> = [];

export function isLeadType(value: string): value is LeadType {
  return (ALLOWED_LEAD_TYPES as readonly string[]).includes(value);
}

export async function saveLead(type: LeadType, rawBody: Record<string, unknown>): Promise<PersistedLead> {
  const receivedAt = new Date().toISOString();
  const name = sanitizeString(rawBody.name || rawBody.fullName || rawBody.firstName, 160) || 'Website Visitor';
  const email = sanitizeString(rawBody.email, 254).toLowerCase();
  const company = sanitizeString(rawBody.company || rawBody.firm || rawBody.organization, 160) || null;
  const phone = sanitizeString(rawBody.phone, 40) || null;
  const serviceSlug = sanitizeString(rawBody.service || rawBody.serviceSlug || rawBody.projectType, 120) || null;
  const budgetRange = sanitizeString(rawBody.budget || rawBody.budgetRange, 100) || null;
  const timeline = sanitizeString(rawBody.timeline || rawBody.deadline, 100) || null;
  const message = sanitizeString(rawBody.message || rawBody.notes || rawBody.brief, 4000) || null;

  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();

    if (type === 'newsletter' && email) {
      const { data, error } = await admin
        .from('newsletter_subscribers')
        .upsert({ email, status: 'subscribed' }, { onConflict: 'email' })
        .select('id, subscribed_at')
        .single();
      if (!error && data) {
        return { id: data.id, type, receivedAt: data.subscribed_at || receivedAt, source: 'supabase' };
      }
    }

    if (type === 'booking' || type === 'consultation') {
      const { data, error } = await admin
        .from('bookings')
        .insert({
          client_name: name,
          client_email: email || 'pending@viztr.studio',
          company,
          service_slug: serviceSlug,
          scheduled_at:
            typeof rawBody.scheduledAt === 'string' && !Number.isNaN(Date.parse(rawBody.scheduledAt))
              ? rawBody.scheduledAt
              : receivedAt,
          notes: message,
          status: 'pending',
        })
        .select('id, created_at')
        .single();
      if (!error && data) {
        return { id: data.id, type, receivedAt: data.created_at || receivedAt, source: 'supabase' };
      }
    }

    const { data, error } = await admin
      .from('enquiries')
      .insert({
        full_name: name,
        email: email || 'pending@viztr.studio',
        company,
        phone,
        service_slug: serviceSlug,
        budget_range: budgetRange,
        timeline,
        message,
        source_page: sanitizeString(rawBody.sourcePage || rawBody.page, 255) || `/forms/${type}`,
        status: 'new',
        metadata: { formType: type },
      })
      .select('id, created_at')
      .single();

    if (!error && data) {
      return { id: data.id, type, receivedAt: data.created_at || receivedAt, source: 'supabase' };
    }
  }

  // Bounded fallback when Supabase env vars are not yet connected
  const fallbackId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const record = {
    id: fallbackId,
    type,
    name,
    email,
    company,
    serviceSlug,
    budgetRange,
    timeline,
    message,
    receivedAt,
    source: 'memory' as const,
  };
  memoryLeads.unshift(record);
  if (memoryLeads.length > 200) memoryLeads.length = 200;

  return { id: fallbackId, type, receivedAt, source: 'memory' };
}

export async function listLeads(limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  if (isSupabaseAdminConfigured()) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('enquiries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (!error && data) return data;
  }
  return memoryLeads.slice(0, safeLimit);
}
