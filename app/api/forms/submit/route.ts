import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { enforceRateLimit } from '@/lib/api-guard';
import { sendFormSubmissionNotifications } from '@/lib/email-service';

const FormSubmitSchema = z.object({
  formType: z.enum(['contact', 'quote', 'consultation']).default('quote'),
  name: z.string().min(1).max(120),
  email: z.string().email().max(180),
  company: z.string().max(160).optional(),
  budget: z.string().max(120).optional(),
  timeline: z.string().max(120).optional(),
  services: z.array(z.string().max(80)).max(20).optional(),
  message: z.string().max(3000).optional(),
  projectTitle: z.string().max(200).optional(),
});

const LEADS_FILE = path.join(process.cwd(), '.data', 'leads.json');
const SUBMISSIONS_FILE = path.join(process.cwd(), '.data', 'submissions.json');

export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(request, 'forms-submit', 5, 10 * 60_000);
  if (rateLimited) return rateLimited;

  try {
    const raw = await request.json();
    const parsed = FormSubmitSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid form payload', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const leadId = `lead_${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const record = {
      id: leadId,
      ...parsed.data,
      status: 'New' as const,
      createdAt: now,
      updatedAt: now,
    };

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        try {
          await db.from('leads').insert({
            id: leadId,
            name: record.name,
            email: record.email,
            company: record.company || null,
            budget: record.budget || null,
            timeline: record.timeline || null,
            services: record.services || [],
            message: record.message || '',
            status: 'New',
            source: record.formType,
            created_at: now,
          });
        } catch {
          // Non-fatal fallback to local JSON store
        }
      }
    }

    try {
      await fs.mkdir(path.dirname(LEADS_FILE), { recursive: true });
      let existing: Array<Record<string, unknown>> = [];
      try {
        const content = await fs.readFile(LEADS_FILE, 'utf8');
        const parsedFile = JSON.parse(content);
        if (Array.isArray(parsedFile)) existing = parsedFile;
      } catch {
        existing = [];
      }
      const updatedList = JSON.stringify([record, ...existing], null, 2);
      await fs.writeFile(LEADS_FILE, updatedList, 'utf8');
      await fs.writeFile(SUBMISSIONS_FILE, updatedList, 'utf8');
    } catch {
      // Non-fatal in read-only environments
    }

    const notifications = await sendFormSubmissionNotifications(record);

    return NextResponse.json({
      success: true,
      lead: record,
      notifications,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to submit form' },
      { status: 500 }
    );
  }
}
