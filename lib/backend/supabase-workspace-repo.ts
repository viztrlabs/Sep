import crypto from 'crypto';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { CANONICAL_SERVICES_CATALOG, createInitialFrontendState } from '@/lib/frontend/mock-seed';
import type { AuthenticatedUser } from '@/lib/api-guard';
import type {
  ApprovalState,
  CanonicalServiceKey,
  CreateExperienceInput,
  CreateLeadInput,
  CreateProjectInput,
  Experience,
  ExperienceConfig,
  FrontendWorkspaceState,
  LeadEnquiry,
  MeetingRecord,
  Pano2VrPackageRegistration,
  Project,
  ProjectService,
  ProjectStatus,
  PublishExperienceInput,
  ServiceDeliveryStatus,
  TimeLogEntry,
} from '@/lib/frontend/types';

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'viztr-item'
  );
}

function mapDbProjectStatus(status: string | null | undefined): ProjectStatus {
  switch (status) {
    case 'in_progress':
      return 'in_production';
    case 'approved':
    case 'published':
      return 'published';
    case 'client_review':
      return 'client_review';
    case 'archived':
      return 'archived';
    case 'draft':
    default:
      return 'discovery';
  }
}

function mapFrontendProjectStatusToDb(status: ProjectStatus): string {
  switch (status) {
    case 'in_production':
      return 'in_progress';
    case 'client_review':
      return 'client_review';
    case 'published':
      return 'published';
    case 'archived':
      return 'archived';
    case 'discovery':
    case 'draft':
    default:
      return 'draft';
  }
}

function mapDbExperienceStatus(status: string | null | undefined): Experience['status'] {
  if (status === 'published') return 'published';
  if (status === 'preview' || status === 'staging') return 'staging';
  if (status === 'archived') return 'archived';
  return 'draft';
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function defaultEngineForService(serviceKey: CanonicalServiceKey): Experience['engine'] {
  switch (serviceKey) {
    case 'vizsplat':
      return 'supersplat';
    case 'virtual-tour':
      return 'marzipano';
    case 'webar':
      return 'webar-model-viewer';
    case 'virtual-reality':
      return 'vr-native-link';
    case 'webxr':
    case 'still-renders':
    case 'walkthrough-animation':
    default:
      return 'playcanvas';
  }
}

function defaultViewerRoute(serviceKey: CanonicalServiceKey): string {
  const entry = CANONICAL_SERVICES_CATALOG.find((s) => s.key === serviceKey);
  return entry?.publicHref ?? '/xr-world';
}

/**
 * Loads role-scoped, tenant-isolated workspace data from Supabase when configured.
 * Falls back gracefully per optional table so partial migrations never crash the API.
 */
export async function loadWorkspaceStateFromSupabase(
  user: AuthenticatedUser
): Promise<{ configured: boolean; state: Partial<FrontendWorkspaceState> }> {
  if (!isSupabaseAdminConfigured()) {
    return { configured: false, state: {} };
  }

  const admin = getSupabaseAdmin();
  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  const isStaff = isAdmin || user.role === 'editor' || user.role === 'team';

  // 1. Resolve tenant-scoped projects
  let scopedProjectIds: string[] | null = null;
  if (!isAdmin) {
    const { data: memberships, error: memErr } = await admin
      .from('project_members')
      .select('project_id')
      .eq('user_id', user.id);
    if (!memErr && Array.isArray(memberships)) {
      scopedProjectIds = memberships.map((m: { project_id: string }) => m.project_id);
    } else {
      const { data: legacyMemberships } = await admin
        .from('project_memberships')
        .select('project_id')
        .eq('user_id', user.id);
      scopedProjectIds = (legacyMemberships || []).map((m: { project_id: string }) => m.project_id);
    }
  }

  let projectsQuery = admin
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(100);

  if (!isAdmin) {
    if (!UUID_RE.test(user.id)) {
      return { configured: true, state: { projects: [], experiences: [], approvals: [], timeLogs: [] } };
    }
    const safeProjectIds = (scopedProjectIds || []).filter((id) => UUID_RE.test(id));
    if (safeProjectIds.length > 0) {
      projectsQuery = projectsQuery.or(
        `client_id.eq.${user.id},id.in.(${safeProjectIds.join(',')})`
      );
    } else {
      projectsQuery = projectsQuery.eq('client_id', user.id);
    }
  }

  const { data: rawProjects, error: projErr } = await projectsQuery;
  if (projErr) {
    throw new Error('Database query failed');
  }

  const projectRows = (rawProjects || []) as Array<Record<string, unknown>>;
  const projectIds = projectRows.map((p) => String(p.id));

  const safeQuery = async <T,>(
    fn: () => Promise<{ data: T[] | null; error: unknown }>
  ): Promise<T[]> => {
    try {
      const res = await fn();
      return Array.isArray(res.data) ? res.data : [];
    } catch {
      return [];
    }
  };

  const [
    rawServices,
    rawExperiences,
    rawConfigs,
    rawVersions,
    rawApprovals,
    rawTimeLogs,
    rawPackages,
    rawEnquiries,
    rawBookings,
    rawFlags,
    rawAuditLogs,
  ] = await Promise.all([
    projectIds.length > 0
      ? safeQuery<Record<string, unknown>>(() =>
          admin.from('project_services').select('*').in('project_id', projectIds)
        )
      : Promise.resolve([]),
    projectIds.length > 0
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('experiences')
            .select('*')
            .in('project_id', projectIds)
            .order('updated_at', { ascending: false })
        )
      : Promise.resolve([]),
    safeQuery<Record<string, unknown>>(() => admin.from('experience_configs').select('*').limit(200)),
    safeQuery<Record<string, unknown>>(() =>
      admin
        .from('experience_versions')
        .select('*')
        .order('version_number', { ascending: false })
        .limit(200)
    ),
    projectIds.length > 0
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('revision_approvals')
            .select('*')
            .in('project_id', projectIds)
            .order('created_at', { ascending: false })
        )
      : Promise.resolve([]),
    isStaff && projectIds.length > 0
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('time_logs')
            .select('*')
            .in('project_id', projectIds)
            .order('logged_date', { ascending: false })
            .limit(100)
        )
      : Promise.resolve([]),
    projectIds.length > 0
      ? safeQuery<Record<string, unknown>>(() =>
          admin.from('pano2vr_packages').select('*').in('project_id', projectIds)
        )
      : Promise.resolve([]),
    isAdmin
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('enquiries')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100)
        )
      : Promise.resolve([]),
    isAdmin
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('bookings')
            .select('*')
            .order('scheduled_for', { ascending: false })
            .limit(100)
        )
      : safeQuery<Record<string, unknown>>(() =>
          admin
            .from('bookings')
            .select('*')
            .eq('client_email', user.email)
            .order('scheduled_for', { ascending: false })
            .limit(50)
        ),
    isStaff
      ? safeQuery<Record<string, unknown>>(() => admin.from('feature_flags').select('*').limit(50))
      : Promise.resolve([]),
    user.role === 'super_admin'
      ? safeQuery<Record<string, unknown>>(() =>
          admin
            .from('audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(60)
        )
      : Promise.resolve([]),
  ]);

  const configByExpId = new Map<string, Record<string, unknown>>();
  rawConfigs.forEach((c) => configByExpId.set(String(c.experience_id), c));

  const versionsByExpId = new Map<string, Array<Record<string, unknown>>>();
  rawVersions.forEach((v) => {
    const key = String(v.experience_id);
    const list = versionsByExpId.get(key) || [];
    list.push(v);
    versionsByExpId.set(key, list);
  });

  const servicesByProject = new Map<string, ProjectService[]>();
  rawServices.forEach((s) => {
    const pid = String(s.project_id);
    const list = servicesByProject.get(pid) || [];
    list.push({
      id: String(s.id),
      projectId: pid,
      serviceKey: String(s.service_key) as CanonicalServiceKey,
      pillar: s.pillar === 'studio' ? 'studio' : 'xr-world',
      title: String(s.title),
      status: String(s.status || 'planned') as ServiceDeliveryStatus,
      progressPercent: Number(s.progress_percent ?? 0),
      leadArtist: String(s.lead_artist || 'Studio Team'),
      targetDeliveryDate: String(s.target_delivery_date || ''),
      deliverableCount: 0,
      experienceIds: [],
      notes: String(s.notes || ''),
    });
    servicesByProject.set(pid, list);
  });

  const projects: Project[] = projectRows.map((row) => {
    const id = String(row.id);
    const attachedServices = servicesByProject.get(id) || [];
    const fallbackKeys = Array.isArray(row.service_ids)
      ? (row.service_ids as string[])
      : ['still-renders'];

    const services: ProjectService[] =
      attachedServices.length > 0
        ? attachedServices
        : fallbackKeys.map((key) => {
            const cat = CANONICAL_SERVICES_CATALOG.find((c) => c.key === key);
            return {
              id: `svc-${id}-${key}`,
              projectId: id,
              serviceKey: (cat?.key ?? 'still-renders') as CanonicalServiceKey,
              pillar: cat?.pillar ?? 'studio',
              title: cat?.title ?? key,
              status: 'in_progress',
              progressPercent: 50,
              leadArtist: String(row.architect_name || 'Studio Team'),
              targetDeliveryDate: String(row.end_date || ''),
              deliverableCount: 0,
              experienceIds: [],
              notes: '',
            };
          });

    const avgProgress = services.length
      ? Math.round(services.reduce((a, s) => a + s.progressPercent, 0) / services.length)
      : 0;

    return {
      id,
      slug: String(row.slug || slugify(String(row.name || id))),
      code: String(row.code || id.slice(0, 8).toUpperCase() || 'VZT-LIVE'),
      title: String(row.name || 'Untitled Commission'),
      clientOrganization: String(row.client_company || row.client_name || 'Client Organization'),
      clientContactName: String(row.client_name || 'Client Contact'),
      clientContactEmail: String(row.client_email || ''),
      clientAccessCode: String(row.code || 'VZT-LIVE'),
      location: String(row.location || 'Global'),
      typology:
        row.division === 'xr-world' || row.xr_available
          ? 'Spatial XR Commission'
          : 'Architectural Visualization',
      status: mapDbProjectStatus(row.status as string),
      progressPercent: Number(row.progress ?? avgProgress ?? 0),
      budgetUsd: Number(row.booking_amount ?? 0),
      spentHours: Number(row.hours_spent ?? 0),
      allocatedHours: Number(row.estimated_hours ?? 120),
      startDate: String(
        row.start_date ||
          (typeof row.created_at === 'string' ? row.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10))
      ),
      targetLaunchDate: String(row.end_date || ''),
      leadArchitect: String(row.lead_architect || row.architect_name || 'Studio Lead'),
      heroImage: String(row.image || '/images/viztr/hero-pavilion.jpg'),
      summary: String(row.notes || ''),
      services,
      milestones: [],
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  });

  const experiences: Experience[] = rawExperiences.map((row) => {
    const id = String(row.id);
    const serviceKey = (String(row.service_type || 'webxr') as CanonicalServiceKey);
    const cfg = configByExpId.get(id);
    const sceneCfg = (cfg?.scene_config as Record<string, unknown> | undefined) || {};
    const versions = versionsByExpId.get(id) || [];

    return {
      id,
      projectId: String(row.project_id),
      projectServiceId: `svc-${row.project_id}-${serviceKey}`,
      serviceKey,
      title: String(row.title),
      slug: String(row.slug),
      engine: defaultEngineForService(serviceKey),
      status: mapDbExperienceStatus(row.status as string),
      viewerRoute: defaultViewerRoute(serviceKey),
      editorRoute: `/editor/${row.project_id}`,
      thumbnailUrl: String(row.cover_image_path || '/images/viztr/xr-webxr.jpg'),
      config: {
        id: String(cfg?.id || `cfg-${id}`),
        experienceId: id,
        engine: defaultEngineForService(serviceKey),
        environmentPreset: (String(
          sceneCfg.environmentPreset || 'studio_daylight'
        ) as ExperienceConfig['environmentPreset']),
        exposure: Number(sceneCfg.exposure ?? 1.0),
        fov: Number(sceneCfg.fov ?? 55),
        autoRotate: Boolean(sceneCfg.autoRotate ?? false),
        showFloorplanOverlay: Boolean(sceneCfg.showFloorplanOverlay ?? true),
        allowMeasurements: Boolean(sceneCfg.allowMeasurements ?? true),
        cameraPresetName: String(sceneCfg.cameraPresetName || 'Default Entry View'),
        entrySceneUrl: String(sceneCfg.entrySceneUrl || defaultViewerRoute(serviceKey)),
        hotspots: Array.isArray(cfg?.hotspots)
          ? (cfg?.hotspots as ExperienceConfig['hotspots'])
          : [],
        updatedAt: String(cfg?.updated_at || row.updated_at || new Date().toISOString()),
        updatedBy: 'Studio Editor',
      },
      publishHistory: versions.map((v, idx) => ({
        id: String(v.id),
        experienceId: id,
        version: String(v.label || `v1.${v.version_number}`),
        publishedAt: String(v.created_at),
        publishedBy: 'Studio Editor',
        shareCode: `VZT-${id.slice(0, 4).toUpperCase()}-V${v.version_number}`,
        publicUrl: `${defaultViewerRoute(serviceKey)}?exp=${encodeURIComponent(String(row.slug))}`,
        visibility:
          row.visibility === 'public'
            ? 'public_showcase'
            : row.visibility === 'unlisted'
            ? 'client_portal'
            : 'private_code',
        releaseNotes: String(
          ((v.config_snapshot as Record<string, unknown> | undefined)?.releaseNotes as string) ||
            'Published version snapshot.'
        ),
        isActive: idx === 0,
      })),
      activePublishId: row.active_version_id ? String(row.active_version_id) : undefined,
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  });

  const leads: LeadEnquiry[] = rawEnquiries.map((row) => ({
    id: String(row.id),
    fullName: String(row.name),
    company: String(row.company || ''),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : undefined,
    requestedServices: [String(row.service || 'still-renders') as CanonicalServiceKey],
    projectTypology: 'Architectural Commission',
    budgetRange: 'Custom Proposal',
    targetTimeline: 'Flexible',
    status: (row.status === 'won'
      ? 'converted'
      : row.status === 'closed'
      ? 'archived'
      : row.status === 'qualified' || row.status === 'proposal_sent'
      ? row.status
      : 'new') as LeadEnquiry['status'],
    notes: String(row.message || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  }));

  const meetings: MeetingRecord[] = rawBookings.map((row) => ({
    id: String(row.id),
    title: `${String(row.service_interest || 'VizTR')} Consultation`,
    clientName: String(row.client_name),
    scheduledFor: String(row.scheduled_for),
    durationMinutes: 45,
    channel: 'Video Call',
    status: (row.status === 'completed' || row.status === 'cancelled'
      ? row.status
      : 'scheduled') as MeetingRecord['status'],
    agenda: String(row.notes || ''),
  }));

  const approvals = rawApprovals.map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    projectServiceId: String(row.project_service_id || ''),
    targetTitle: String(row.target_title),
    targetType: (row.target_type === 'experience' ? 'experience' : 'deliverable') as
      | 'deliverable'
      | 'experience',
    requestedBy: String(row.requested_by),
    reviewerName: String(row.reviewer_name),
    state: String(row.state || 'pending') as ApprovalState,
    comment: String(row.comment || ''),
    createdAt: String(row.created_at),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : undefined,
  }));

  const timeLogs: TimeLogEntry[] = rawTimeLogs.map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    projectServiceId: row.project_service_id ? String(row.project_service_id) : undefined,
    memberName: String(row.member_name),
    role: String(row.member_role || 'Production Team'),
    hours: Number(row.hours ?? 0),
    date: String(row.logged_date),
    summary: String(row.summary),
  }));

  const tourPackages: Pano2VrPackageRegistration[] = rawPackages.map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    entryFile: String(row.entry_file || 'index.html'),
    fileCount: Number(row.file_count ?? 1),
    totalBytes: Number(row.total_bytes ?? 0),
    registeredAt: String(row.created_at),
    viewerUrl: String(row.viewer_url || '/xr-world/virtual-tour'),
  }));

  const fallback = createInitialFrontendState();

  return {
    configured: true,
    state: {
      projects: projects.length > 0 ? projects : fallback.projects,
      experiences: experiences.length > 0 ? experiences : fallback.experiences,
      approvals: approvals.length > 0 ? approvals : fallback.approvals,
      timeLogs: timeLogs.length > 0 ? timeLogs : fallback.timeLogs,
      tourPackages: tourPackages.length > 0 ? tourPackages : fallback.tourPackages,
      leads: leads.length > 0 ? leads : fallback.leads,
      meetings: meetings.length > 0 ? meetings : fallback.meetings,
      featureFlags:
        rawFlags.length > 0
          ? rawFlags.map((f) => ({
              key: String(f.key),
              label: String(f.name || f.key),
              category: 'xr_runtime',
              description: String(f.description || ''),
              enabled: Boolean(f.enabled),
              updatedAt: String(f.updated_at || new Date().toISOString()),
            }))
          : fallback.featureFlags,
      auditEvents:
        rawAuditLogs.length > 0
          ? rawAuditLogs.map((a) => ({
              id: String(a.id),
              timestamp: String(a.created_at),
              actor: String((a.metadata as Record<string, unknown> | undefined)?.actorName || 'System'),
              actorRole: (String(a.actor_role || 'admin') as 'super_admin' | 'admin' | 'editor' | 'client' | 'user'),
              action: String(a.action),
              target: String(a.resource_id || a.resource_type),
              severity: 'info',
            }))
          : fallback.auditEvents,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                       Parameterized Mutation Helpers                       */
/* -------------------------------------------------------------------------- */

export async function persistLeadToSupabase(input: CreateLeadInput): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured()) return { persisted: false };
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('enquiries')
    .insert({
      name: input.fullName,
      email: input.email,
      phone: input.phone || null,
      company: input.company || null,
      service: input.requestedServices[0] || 'still-renders',
      message: input.notes || `${input.projectTypology} (${input.budgetRange}, ${input.targetTimeline})`,
      source: 'website',
      status: 'new',
    })
    .select('id')
    .single();
  if (error) return { persisted: false };
  return { persisted: true, id: data?.id };
}

export async function persistProjectToSupabase(
  user: AuthenticatedUser,
  input: CreateProjectInput
): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured()) return { persisted: false };
  const admin = getSupabaseAdmin();
  const slug = `${slugify(input.title)}-${Date.now().toString(36)}`;
  const code = `VZT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
  const rawAccessCode = `${slug.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}`;
  const hasStudio = input.initialServices.some(
    (s) => s === 'still-renders' || s === 'walkthrough-animation'
  );
  const hasXr = input.initialServices.some(
    (s) => s !== 'still-renders' && s !== 'walkthrough-animation'
  );
  const division = hasStudio && hasXr ? 'hybrid' : hasXr ? 'xr-world' : 'studio';

  const { data: created, error } = await admin
    .from('projects')
    .insert({
      code,
      slug,
      name: input.title,
      client_name: input.clientOrganization,
      location: input.location,
      division,
      service_ids: input.initialServices,
      status: 'draft',
      access_code_hash: sha256(rawAccessCode),
      end_date: input.targetLaunchDate || null,
      estimated_hours: input.allocatedHours,
      booking_amount: input.budgetUsd,
      notes: input.summary,
      created_by: user.id,
    })
    .select('id')
    .single();

  if (error || !created?.id) return { persisted: false };

  // Also insert canonical project_services rows when migration 0007 is present
  await admin.from('project_services').insert(
    input.initialServices.map((key) => {
      const cat = CANONICAL_SERVICES_CATALOG.find((c) => c.key === key);
      return {
        project_id: created.id,
        service_key: key,
        pillar: cat?.pillar ?? 'xr-world',
        title: cat?.title ?? key,
        status: 'planned',
        progress_percent: 0,
        lead_artist: user.name || 'Studio Lead',
        target_delivery_date: input.targetLaunchDate || null,
      };
    })
  );

  return { persisted: true, id: created.id };
}

export async function persistProjectStatusToSupabase(
  projectId: string,
  status: ProjectStatus
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('projects')
    .update({ status: mapFrontendProjectStatusToDb(status) })
    .eq('id', projectId);
  return !error;
}

export async function persistExperienceToSupabase(
  user: AuthenticatedUser,
  input: CreateExperienceInput
): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured()) return { persisted: false };
  const admin = getSupabaseAdmin();
  const xrType =
    input.serviceKey === 'still-renders' || input.serviceKey === 'walkthrough-animation'
      ? 'webxr'
      : input.serviceKey;

  const { data, error } = await admin
    .from('experiences')
    .insert({
      project_id: input.projectId,
      slug: `${slugify(input.title)}-${Date.now().toString(36)}`,
      title: input.title,
      service_type: xrType,
      status: 'draft',
      visibility: 'private',
      created_by: user.id,
    })
    .select('id')
    .single();

  if (error || !data?.id) return { persisted: false };
  return { persisted: true, id: data.id };
}

export async function persistExperienceConfigToSupabase(
  user: AuthenticatedUser,
  experienceId: string,
  patch: Partial<ExperienceConfig>
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const admin = getSupabaseAdmin();
  const { error } = await admin.from('experience_configs').upsert(
    {
      experience_id: experienceId,
      scene_config: {
        environmentPreset: patch.environmentPreset,
        exposure: patch.exposure,
        fov: patch.fov,
        autoRotate: patch.autoRotate,
        showFloorplanOverlay: patch.showFloorplanOverlay,
        allowMeasurements: patch.allowMeasurements,
        cameraPresetName: patch.cameraPresetName,
        entrySceneUrl: patch.entrySceneUrl,
      },
      hotspots: patch.hotspots ?? [],
      updated_by: user.id,
    },
    { onConflict: 'experience_id' }
  );
  return !error;
}

export async function persistPublishSnapshotToSupabase(
  user: AuthenticatedUser,
  input: PublishExperienceInput
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const admin = getSupabaseAdmin();

  const { data: latest } = await admin
    .from('experience_versions')
    .select('version_number')
    .eq('experience_id', input.experienceId)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersionNum = Number(latest?.version_number ?? 0) + 1;

  const { data: versionRow, error } = await admin
    .from('experience_versions')
    .insert({
      experience_id: input.experienceId,
      version_number: nextVersionNum,
      label: input.version,
      config_snapshot: {
        visibility: input.visibility,
        releaseNotes: input.releaseNotes,
      },
      published_by: user.id,
    })
    .select('id')
    .single();

  if (error || !versionRow?.id) return false;

  const dbVisibility =
    input.visibility === 'public_showcase'
      ? 'public'
      : input.visibility === 'client_portal'
      ? 'unlisted'
      : 'private';

  await admin
    .from('experiences')
    .update({
      status: input.visibility === 'public_showcase' ? 'published' : 'preview',
      visibility: dbVisibility,
      active_version_id: versionRow.id,
      published_at: new Date().toISOString(),
    })
    .eq('id', input.experienceId);

  return true;
}

export async function persistApprovalDecisionToSupabase(
  user: AuthenticatedUser,
  approvalId: string,
  state: ApprovalState,
  comment: string,
  reviewerName: string
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(approvalId)) return false;
  const admin = getSupabaseAdmin();

  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  if (!isAdmin) {
    const { data: approvalRow } = await admin
      .from('revision_approvals')
      .select('project_id')
      .eq('id', approvalId)
      .maybeSingle();

    if (!approvalRow?.project_id) return false;

    const [{ data: ownedProject }, { data: membership }] = await Promise.all([
      admin
        .from('projects')
        .select('id')
        .eq('id', approvalRow.project_id)
        .eq('client_id', user.id)
        .maybeSingle(),
      admin
        .from('project_memberships')
        .select('id')
        .eq('project_id', approvalRow.project_id)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (!ownedProject && !membership) return false;
  }

  const { error } = await admin
    .from('revision_approvals')
    .update({
      state,
      comment,
      reviewer_name: reviewerName,
      resolved_at: state === 'pending' ? null : new Date().toISOString(),
    })
    .eq('id', approvalId);
  return !error;
}

export async function persistTimeLogToSupabase(
  user: AuthenticatedUser,
  entry: Omit<TimeLogEntry, 'id'>
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const admin = getSupabaseAdmin();
  const { error } = await admin.from('time_logs').insert({
    project_id: entry.projectId,
    project_service_id: entry.projectServiceId || null,
    user_id: user.id,
    member_name: entry.memberName,
    member_role: entry.role,
    hours: entry.hours,
    logged_date: entry.date,
    summary: entry.summary,
  });
  return !error;
}

export async function persistFeatureFlagToggleToSupabase(
  user: AuthenticatedUser,
  key: string,
  enabled: boolean
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('feature_flags')
    .update({ enabled, updated_by: user.id })
    .eq('key', key);
  return !error;
}

export async function persistTourPackageToSupabase(
  user: AuthenticatedUser,
  input: Omit<Pano2VrPackageRegistration, 'id' | 'registeredAt' | 'viewerUrl'>
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(input.projectId)) return false;
  const admin = getSupabaseAdmin();
  const { error } = await admin.from('pano2vr_packages').insert({
    project_id: input.projectId,
    title: input.title,
    entry_file: input.entryFile,
    file_count: input.fileCount,
    total_bytes: input.totalBytes,
    viewer_url: `/xr-world/virtual-tour?package=${encodeURIComponent(slugify(input.title))}`,
    registered_by: UUID_RE.test(user.id) ? user.id : null,
  });
  return !error;
}

/**
 * Verifies whether an authenticated user has access to a given project UUID
 * (admins/super_admins always pass; other users must be client_id or a project member).
 */
export async function verifyUserProjectAccess(
  user: AuthenticatedUser,
  projectId: string
): Promise<boolean> {
  if (!UUID_RE.test(projectId)) return false;
  if (user.role === 'super_admin' || user.role === 'admin') return true;
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(user.id)) return false;

  const admin = getSupabaseAdmin();
  const [{ data: ownedProject }, { data: membership }] = await Promise.all([
    admin
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('client_id', user.id)
      .maybeSingle(),
    admin
      .from('project_memberships')
      .select('id')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  return Boolean(ownedProject || membership);
}

export async function persistAttachProjectServiceToSupabase(
  projectId: string,
  serviceKey: CanonicalServiceKey,
  leadArtist: string,
  targetDeliveryDate: string
): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(projectId)) {
    return { persisted: false };
  }
  const admin = getSupabaseAdmin();
  const cat = CANONICAL_SERVICES_CATALOG.find((c) => c.key === serviceKey);
  const { data, error } = await admin
    .from('project_services')
    .upsert(
      {
        project_id: projectId,
        service_key: serviceKey,
        pillar: cat?.pillar ?? 'xr-world',
        title: cat?.title ?? serviceKey,
        status: 'planned',
        progress_percent: 0,
        lead_artist: leadArtist || 'Studio Team',
        target_delivery_date: targetDeliveryDate || null,
        notes: 'Attached via Project Service workflow.',
      },
      { onConflict: 'project_id,service_key' }
    )
    .select('id')
    .maybeSingle();

  if (error) return { persisted: false };
  return { persisted: true, id: data?.id };
}

export async function persistProjectServiceStatusToSupabase(
  projectId: string,
  serviceId: string,
  status: ServiceDeliveryStatus,
  progressPercent: number
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(projectId) || !UUID_RE.test(serviceId)) {
    return false;
  }
  const admin = getSupabaseAdmin();
  const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const { error } = await admin
    .from('project_services')
    .update({ status, progress_percent: clamped })
    .eq('id', serviceId)
    .eq('project_id', projectId);
  return !error;
}

export async function persistApprovalRequestToSupabase(input: {
  projectId: string;
  projectServiceId?: string;
  targetTitle: string;
  targetType: 'deliverable' | 'experience';
  requestedBy: string;
  reviewerName: string;
  comment: string;
}): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(input.projectId)) {
    return { persisted: false };
  }
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('revision_approvals')
    .insert({
      project_id: input.projectId,
      project_service_id:
        input.projectServiceId && UUID_RE.test(input.projectServiceId)
          ? input.projectServiceId
          : null,
      target_title: input.targetTitle,
      target_type: input.targetType,
      requested_by: input.requestedBy,
      reviewer_name: input.reviewerName,
      state: 'pending',
      comment: input.comment,
    })
    .select('id')
    .single();
  if (error) return { persisted: false };
  return { persisted: true, id: data?.id };
}

export async function persistLeadStatusToSupabase(
  leadId: string,
  status: LeadEnquiry['status']
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(leadId)) return false;
  const dbStatus =
    status === 'converted'
      ? 'won'
      : status === 'archived'
      ? 'closed'
      : status === 'qualified' || status === 'proposal_sent'
      ? status
      : 'new';
  const admin = getSupabaseAdmin();
  const { error } = await admin.from('enquiries').update({ status: dbStatus }).eq('id', leadId);
  return !error;
}

export async function persistMeetingToSupabase(
  user: AuthenticatedUser,
  input: Omit<MeetingRecord, 'id'>
): Promise<{ persisted: boolean; id?: string }> {
  if (!isSupabaseAdminConfigured()) return { persisted: false };
  const admin = getSupabaseAdmin();
  const dbStatus =
    input.status === 'completed' || input.status === 'cancelled' ? input.status : 'confirmed';
  const { data, error } = await admin
    .from('bookings')
    .insert({
      client_name: input.clientName,
      client_email: user.email,
      service_interest: input.title,
      scheduled_for: input.scheduledFor,
      status: dbStatus,
      notes: input.agenda || '',
    })
    .select('id')
    .single();
  if (error) return { persisted: false };
  return { persisted: true, id: data?.id };
}

export async function persistEndVrSessionToSupabase(
  user: AuthenticatedUser,
  sessionId: string
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(sessionId)) return false;
  const admin = getSupabaseAdmin();
  const isAdmin = user.role === 'super_admin' || user.role === 'admin';

  let query = admin
    .from('vr_sessions')
    .update({ status: 'ended', ended_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (!isAdmin) {
    query = query.eq('user_id', user.id);
  }

  const { error } = await query;
  return !error;
}

export async function persistUserProfileToSupabase(
  user: AuthenticatedUser,
  patch: {
    name?: string;
    title?: string;
    organization?: string;
    timezone?: string;
    twoFactorEnabled?: boolean;
    notifications?: {
      approvals?: boolean;
      deliverables?: boolean;
      meetings?: boolean;
      weeklyDigest?: boolean;
    };
  }
): Promise<boolean> {
  if (!isSupabaseAdminConfigured() || !UUID_RE.test(user.id)) return false;
  const admin = getSupabaseAdmin();

  // Explicitly allowlist ONLY safe non-privileged profile fields (never role or status)
  const updatePayload: Record<string, unknown> = {};
  if (typeof patch.name === 'string' && patch.name.trim()) {
    updatePayload.full_name = patch.name.trim();
  }
  if (typeof patch.organization === 'string') {
    updatePayload.company = patch.organization.trim();
  }
  if (typeof patch.title === 'string') {
    updatePayload.job_title = patch.title.trim();
  }
  if (typeof patch.timezone === 'string' && patch.timezone.trim()) {
    updatePayload.timezone = patch.timezone.trim();
  }
  if (typeof patch.twoFactorEnabled === 'boolean') {
    updatePayload.two_factor_enabled = patch.twoFactorEnabled;
  }
  if (patch.notifications && typeof patch.notifications === 'object') {
    updatePayload.notification_prefs = {
      approvals: Boolean(patch.notifications.approvals),
      deliverables: Boolean(patch.notifications.deliverables),
      meetings: Boolean(patch.notifications.meetings),
      weeklyDigest: Boolean(patch.notifications.weeklyDigest),
    };
  }

  if (Object.keys(updatePayload).length === 0) return true;

  const { error } = await admin.from('profiles').update(updatePayload).eq('id', user.id);
  return !error;
}

export interface VerifiedClientAccessProject {
  id: string;
  slug: string;
  code: string;
  title: string;
  clientOrganization: string;
  status: ProjectStatus;
}

/**
 * Verifies a client access code or scoped project access token strictly via SHA-256 hash.
 * Returns only minimal safe project metadata (never internal budgets, notes, or PII).
 */
export async function verifyClientAccessCodeInSupabase(
  rawCode: string
): Promise<{ configured: boolean; project: VerifiedClientAccessProject | null }> {
  if (!isSupabaseAdminConfigured()) {
    return { configured: false, project: null };
  }

  const normalized = rawCode.trim().toUpperCase();
  if (!normalized || normalized.length < 4 || normalized.length > 64) {
    return { configured: true, project: null };
  }

  const codeHash = sha256(normalized);
  const admin = getSupabaseAdmin();

  // 1. Check direct hashed project access code
  const { data: projectRow } = await admin
    .from('projects')
    .select('id, slug, code, name, client_name, status')
    .eq('access_code_hash', codeHash)
    .neq('status', 'archived')
    .maybeSingle();

  if (projectRow?.id) {
    return {
      configured: true,
      project: {
        id: String(projectRow.id),
        slug: String(projectRow.slug),
        code: String(projectRow.code),
        title: String(projectRow.name),
        clientOrganization: String(projectRow.client_name),
        status: mapDbProjectStatus(projectRow.status),
      },
    };
  }

  // 2. Check scoped project_access_tokens (non-revoked, non-expired)
  const { data: tokenRow } = await admin
    .from('project_access_tokens')
    .select('project_id, expires_at, revoked_at')
    .eq('token_hash', codeHash)
    .is('revoked_at', null)
    .maybeSingle();

  if (tokenRow?.project_id) {
    const expired =
      tokenRow.expires_at && new Date(String(tokenRow.expires_at)).getTime() < Date.now();
    if (!expired) {
      const { data: tokenProject } = await admin
        .from('projects')
        .select('id, slug, code, name, client_name, status')
        .eq('id', tokenRow.project_id)
        .neq('status', 'archived')
        .maybeSingle();

      if (tokenProject?.id) {
        return {
          configured: true,
          project: {
            id: String(tokenProject.id),
            slug: String(tokenProject.slug),
            code: String(tokenProject.code),
            title: String(tokenProject.name),
            clientOrganization: String(tokenProject.client_name),
            status: mapDbProjectStatus(tokenProject.status),
          },
        };
      }
    }
  }

  return { configured: true, project: null };
}

