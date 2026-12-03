import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { requireAuth } from '@/lib/api-guard';
import { sendMilestoneApprovalNotification } from '@/lib/email-service';

const ApproveMilestoneSchema = z.object({
  approvalId: z.string().min(1).max(120),
  projectId: z.string().min(1).max(120),
  targetTitle: z.string().max(240).optional(),
  decision: z.enum(['approved', 'changes_requested']).default('approved'),
  note: z.string().max(1000).optional(),
  approvedBy: z.string().max(120).optional(),
});

const DATA_DIR = path.join(process.cwd(), '.data');
const APPROVALS_FILE = path.join(DATA_DIR, 'milestone-approvals.json');

export async function POST(request: NextRequest) {
  const hasClientCookie = Boolean(request.cookies?.get?.('viztr-client-token')?.value);
  if (!hasClientCookie) {
    const guard = await requireAuth(request, ['super_admin', 'admin', 'client']);
    if (guard.error) return guard.error;
  }

  try {
    const raw = await request.json();
    const parsed = ApproveMilestoneSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid approval payload', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const approvedAt = new Date().toISOString();
    const record = {
      ...parsed.data,
      approvedAt,
    };

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        try {
          await db
            .from('project_approvals')
            .upsert(
              {
                id: record.approvalId,
                project_id: record.projectId,
                target_title: record.targetTitle || 'Milestone Sign-Off',
                state: record.decision,
                comment: record.note || '',
                decided_by: record.approvedBy || 'Client Portal User',
                updated_at: approvedAt,
              },
              { onConflict: 'id' }
            );
        } catch {
          // Non-fatal if table does not exist in local Supabase project
        }
      }
    }

    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      let existing: Array<Record<string, unknown>> = [];
      try {
        const content = await fs.readFile(APPROVALS_FILE, 'utf8');
        const parsedFile = JSON.parse(content);
        if (Array.isArray(parsedFile)) existing = parsedFile;
      } catch {
        existing = [];
      }
      const next = [record, ...existing.filter((item) => item.approvalId !== record.approvalId)];
      await fs.writeFile(APPROVALS_FILE, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }

    await sendMilestoneApprovalNotification(record);

    return NextResponse.json({
      success: true,
      approval: record,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to record milestone approval' },
      { status: 500 }
    );
  }
}
