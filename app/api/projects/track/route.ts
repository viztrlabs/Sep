import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { requireAuth } from '@/lib/api-guard';
import { createInitialFrontendState } from '@/lib/frontend/mock-seed';
import { mockTrackedProjects, ALL_STAGES } from '@/data/projects-tracking';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const id = (request.nextUrl.searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json(
      { success: false, error: 'Missing project tracking id' },
      { status: 400 }
    );
  }

  const normalized = id.toUpperCase();

  try {
    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        const { data } = await db
          .from('projects')
          .select('*')
          .or(`id.eq.${id},code.eq.${normalized},slug.eq.${id.toLowerCase()}`)
          .limit(1)
          .maybeSingle();

        if (data) {
          const progress = Number(data.progress_percent ?? data.progress ?? 50);
          const stageIdx = Math.max(1, Math.min(7, Math.round((progress / 100) * 7) || 1));
          return NextResponse.json({
            success: true,
            source: 'supabase',
            project: {
              id: String(data.code || data.id),
              name: String(data.title || data.name || 'VizTR Commission'),
              clientName: String(data.client_organization || data.client_name || 'VizTR Client'),
              serviceCategory: String(data.typology || 'Architectural Visualization & Spatial XR'),
              currentStage: stageIdx,
              progressPercentage: progress,
              status: String(data.status || 'In Production'),
              targetCompletion: String(data.target_launch_date || 'Scheduled'),
              stages: ALL_STAGES.map((stg) => ({
                stage: stg.stage,
                name: stg.name,
                status:
                  stg.stage < stageIdx
                    ? 'completed'
                    : stg.stage === stageIdx
                    ? stageIdx === 7
                      ? 'completed'
                      : 'in-progress'
                    : 'pending',
                description: stg.desc,
              })),
            },
          });
        }
      }
    }

    const trackedMatch = mockTrackedProjects.find(
      (p) => p.id.toUpperCase() === normalized || p.accessCode.toUpperCase() === normalized
    );
    if (trackedMatch) {
      return NextResponse.json({
        success: true,
        source: 'local',
        project: trackedMatch,
      });
    }

    const seed = createInitialFrontendState();
    const seedMatch = seed.projects.find(
      (p) =>
        p.id.toUpperCase() === normalized ||
        p.code.toUpperCase() === normalized ||
        p.clientAccessCode.toUpperCase() === normalized
    );

    if (seedMatch) {
      const stageIdx = Math.max(
        1,
        Math.min(7, Math.round((seedMatch.progressPercent / 100) * 7) || 1)
      );
      return NextResponse.json({
        success: true,
        source: 'seed',
        project: {
          id: seedMatch.code,
          name: seedMatch.title,
          clientName: seedMatch.clientOrganization,
          serviceCategory:
            seedMatch.services.map((s) => s.title).join(' · ') || seedMatch.typology,
          currentStage: stageIdx,
          progressPercentage: seedMatch.progressPercent,
          status: seedMatch.status,
          targetCompletion: seedMatch.targetLaunchDate,
          stages: ALL_STAGES.map((stg, idx) => {
            const m = seedMatch.milestones[idx];
            return {
              stage: stg.stage,
              name: m?.title || stg.name,
              status:
                stg.stage < stageIdx
                  ? 'completed'
                  : stg.stage === stageIdx
                  ? stageIdx === 7
                    ? 'completed'
                    : 'in-progress'
                  : 'pending',
              date: m?.dueDate,
              description: m ? `Lead: ${m.owner} · ${stg.desc}` : stg.desc,
            };
          }),
        },
      });
    }

    return NextResponse.json(
      { success: false, error: `No commission found matching ID "${id}"` },
      { status: 404 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to query project tracking status' },
      { status: 500 }
    );
  }
}

const TrackUpdateSchema = z.object({
  id: z.string().min(1).max(80),
  progressPercent: z.number().min(0).max(100),
  status: z.string().min(1).max(60).optional(),
});

export async function POST(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin', 'editor', 'team']);
  if (guard.error) return guard.error;

  try {
    const raw = await request.json();
    const parsed = TrackUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid tracking update payload' },
        { status: 400 }
      );
    }

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        const { error } = await db
          .from('projects')
          .update({
            progress_percent: parsed.data.progressPercent,
            ...(parsed.data.status ? { status: parsed.data.status } : {}),
            updated_at: new Date().toISOString(),
          })
          .or(`id.eq.${parsed.data.id},code.eq.${parsed.data.id.toUpperCase()}`);
        if (error) {
          return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
      }
    }

    return NextResponse.json({
      success: true,
      updated: parsed.data,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to update project tracking' },
      { status: 500 }
    );
  }
}
