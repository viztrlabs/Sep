import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { requireAuth } from '@/lib/api-guard';

export const dynamic = 'force-dynamic';

const LEADS_FILE = path.join(process.cwd(), '.data', 'leads.json');
const CONVERTED_PROJECTS_FILE = path.join(process.cwd(), '.data', 'converted-projects.json');

export interface LeadRecord {
  id: string;
  formType: string;
  name: string;
  email: string;
  company?: string;
  budget?: string;
  timeline?: string;
  services?: string[];
  message?: string;
  projectTitle?: string;
  status:
    | 'New'
    | 'Under Review'
    | 'Reviewed'
    | 'Qualified'
    | 'Proposal Sent'
    | 'Under Contract'
    | 'Converted'
    | 'Active Project';
  convertedProjectId?: string;
  clientAccessCode?: string;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_LEADS: LeadRecord[] = [
  {
    id: 'lead_demo_001',
    formType: 'quote',
    name: 'Elena Vance',
    email: 'elena@vancecapital.ae',
    company: 'Vance Waterfront Holdings',
    budget: '$15,000 – $35,000',
    timeline: 'Standard (2–4 Weeks)',
    services: ['still-renders', 'walkthrough-animation', 'webxr'],
    message: '42-story waterfront residential tower launching Q1 in Dubai Marina.',
    projectTitle: 'Marina Sovereign Tower',
    status: 'New',
    createdAt: '2026-12-01T10:30:00.000Z',
    updatedAt: '2026-12-01T10:30:00.000Z',
  },
];

async function readLeads(): Promise<LeadRecord[]> {
  try {
    const raw = await fs.readFile(LEADS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as LeadRecord[];
  } catch {
    // Fall back to defaults
  }
  return DEFAULT_LEADS;
}

async function writeLeads(leads: LeadRecord[]): Promise<void> {
  try {
    await fs.mkdir(path.dirname(LEADS_FILE), { recursive: true });
    await fs.writeFile(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf8');
  } catch {
    // Ignore read-only environments
  }
}

export async function GET(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;
  const leads = await readLeads();
  return NextResponse.json({ success: true, leads });
}

const PatchStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum([
    'New',
    'Under Review',
    'Reviewed',
    'Qualified',
    'Proposal Sent',
    'Under Contract',
    'Converted',
    'Active Project',
  ]),
});

export async function PATCH(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;
  try {
    const raw = await request.json();
    const parsed = PatchStatusSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid status update' }, { status: 400 });
    }
    const leads = await readLeads();
    const updated = leads.map((l) =>
      l.id === parsed.data.id
        ? { ...l, status: parsed.data.status, updatedAt: new Date().toISOString() }
        : l
    );
    await writeLeads(updated);
    return NextResponse.json({ success: true, leads: updated });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to update lead' }, { status: 500 });
  }
}

const ConvertSchema = z.object({
  id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const guard = await requireAuth(request, ['super_admin', 'admin']);
  if (guard.error) return guard.error;
  try {
    const raw = await request.json();
    const parsed = ConvertSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid lead id' }, { status: 400 });
    }

    const leads = await readLeads();
    const target = leads.find((l) => l.id === parsed.data.id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Lead not found' }, { status: 404 });
    }

    const suffix = String(Math.floor(100 + Math.random() * 899));
    const provisionedId = target.convertedProjectId || `VZT-2026-${suffix}`;
    const accessCode =
      target.clientAccessCode || `VZT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const now = new Date().toISOString();

    const convertedProject = {
      id: provisionedId,
      code: provisionedId,
      title: target.projectTitle || `${target.company || target.name} Commission`,
      clientName: target.name,
      clientEmail: target.email,
      clientOrganization: target.company || target.name,
      clientAccessCode: accessCode,
      services: [
        { id: 'svc-stills', serviceKey: 'stills', title: '8K Still Renders', status: 'active', progress: 0 },
        { id: 'svc-cinema', serviceKey: 'cinema', title: 'Walkthrough Cinema', status: 'active', progress: 0 },
        { id: 'svc-webxr', serviceKey: 'webxr', title: 'Interactive WebXR', status: 'active', progress: 0 },
        { id: 'svc-webar', serviceKey: 'webar', title: 'Tabletop AR', status: 'active', progress: 0 },
        { id: 'svc-tour', serviceKey: 'virtual-tour', title: 'Virtual Tour', status: 'active', progress: 0 },
        { id: 'svc-vizsplat', serviceKey: 'vizsplat', title: 'VizSplat', status: 'active', progress: 0 },
      ],
      requestedServiceKeys: target.services || ['still-renders', 'webxr'],
      budget: target.budget || 'Custom',
      status: 'active',
      createdAt: now,
    };

    if (isSupabaseAdminConfigured()) {
      const db = getSupabaseAdmin();
      if (db) {
        try {
          await db.from('projects').upsert(
            {
              id: provisionedId,
              code: provisionedId,
              title: convertedProject.title,
              client_organization: convertedProject.clientOrganization,
              client_access_code: accessCode,
              status: 'active',
              progress_percent: 15,
              created_at: now,
            },
            { onConflict: 'id' }
          );
        } catch {
          // Non-fatal fallback
        }
      }
    }

    try {
      await fs.mkdir(path.dirname(CONVERTED_PROJECTS_FILE), { recursive: true });
      let existing: Array<Record<string, unknown>> = [];
      try {
        const rawProj = await fs.readFile(CONVERTED_PROJECTS_FILE, 'utf8');
        const parsedProj = JSON.parse(rawProj);
        if (Array.isArray(parsedProj)) existing = parsedProj;
      } catch {
        existing = [];
      }
      await fs.writeFile(
        CONVERTED_PROJECTS_FILE,
        JSON.stringify([convertedProject, ...existing.filter((p) => p.id !== provisionedId)], null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal
    }

    const updatedLeads = leads.map((l) =>
      l.id === target.id
        ? {
            ...l,
            status: 'Active Project' as const,
            convertedProjectId: provisionedId,
            clientAccessCode: accessCode,
            updatedAt: now,
          }
        : l
    );
    await writeLeads(updatedLeads);

    return NextResponse.json({
      success: true,
      project: convertedProject,
      leads: updatedLeads,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to convert lead' }, { status: 500 });
  }
}
