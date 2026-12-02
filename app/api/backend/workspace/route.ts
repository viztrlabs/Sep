export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  enforceRateLimit,
  requireAuth,
  sanitizeString,
  verifyOriginHeader,
} from '@/lib/api-guard';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  loadWorkspaceStateFromSupabase,
  persistApprovalDecisionToSupabase,
  persistApprovalRequestToSupabase,
  persistAttachProjectServiceToSupabase,
  persistEndVrSessionToSupabase,
  persistExperienceConfigToSupabase,
  persistExperienceToSupabase,
  persistFeatureFlagToggleToSupabase,
  persistLeadStatusToSupabase,
  persistMeetingToSupabase,
  persistProjectServiceStatusToSupabase,
  persistProjectStatusToSupabase,
  persistProjectToSupabase,
  persistPublishSnapshotToSupabase,
  persistTimeLogToSupabase,
  persistTourPackageToSupabase,
  persistUserProfileToSupabase,
} from '@/lib/backend/supabase-workspace-repo';
import {
  appendLocalMeeting,
  appendLocalTimeLog,
  appendLocalTourPackage,
  attachLocalProjectService,
  convertLocalLeadToProject,
  createLocalApprovalRequest,
  createLocalExperience,
  createLocalProject,
  endLocalVrSession,
  loadLocalWorkspaceState,
  publishLocalExperience,
  toggleLocalFeatureFlag,
  updateLocalApprovalDecision,
  updateLocalExperienceConfig,
  updateLocalLeadStatus,
  updateLocalProjectServiceStatus,
  updateLocalProjectStatus,
  upsertLocalPublishedSphrSpace,
} from '@/lib/backend/local-workspace-store';
import {
  CANONICAL_SPHR_SPACES,
  parseSphrBootstrapJson,
  type SphrSpaceConfig,
} from '@/lib/xr/bootstrap';
import { generatePasscodeSalt, hashSpacePasscode } from '@/lib/xr/passcode';
import type {
  ApprovalState,
  CanonicalServiceKey,
  ExperienceRuntimeEngine,
  LeadEnquiry,
  ProjectStatus,
  PublishSnapshot,
  ServiceDeliveryStatus,
} from '@/lib/frontend/types';

const ALLOWED_SERVICES: readonly CanonicalServiceKey[] = [
  'still-renders',
  'walkthrough-animation',
  'webxr',
  'webar',
  'virtual-reality',
  'virtual-tour',
  'vizsplat',
];

const ALLOWED_ENGINES: readonly ExperienceRuntimeEngine[] = [
  'playcanvas',
  'supersplat',
  'marzipano',
  'pano2vr',
  'webar-model-viewer',
  'vr-native-link',
];

const ALLOWED_PROJECT_STATUSES: readonly ProjectStatus[] = [
  'draft',
  'discovery',
  'in_production',
  'client_review',
  'published',
  'archived',
];

const ALLOWED_APPROVAL_STATES: readonly ApprovalState[] = [
  'pending',
  'changes_requested',
  'approved',
];

const ALLOWED_SERVICE_STATUSES: readonly ServiceDeliveryStatus[] = [
  'planned',
  'in_progress',
  'review',
  'approved',
  'delivered',
];

const ALLOWED_LEAD_STATUSES: readonly LeadEnquiry['status'][] = [
  'new',
  'qualified',
  'proposal_sent',
  'converted',
  'archived',
];

/**
 * GET /api/backend/workspace
 * Returns live role-scoped workspace state from Supabase when configured,
 * or signals `configured: false` so FrontendDataProvider cleanly stays in local preview mode.
 */
export async function GET(req: NextRequest) {
  const rateLimited = enforceRateLimit(req, 'backend:workspace:get', 90, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  if (!isSupabaseAdminConfigured()) {
    const localState = loadLocalWorkspaceState();
    return NextResponse.json({
      success: true,
      configured: false,
      mode: 'local_preview',
      state: localState,
    });
  }

  try {
    const result = await loadWorkspaceStateFromSupabase(guard.user);
    return NextResponse.json({
      success: true,
      configured: result.configured,
      mode: result.configured ? 'supabase' : 'local_preview',
      state: result.state,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to load workspace state' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/backend/workspace
 * Authenticated, origin-checked, role-enforced server mutation proxy for VizTR workflows.
 */
export async function POST(req: NextRequest) {
  if (!verifyOriginHeader(req)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin' }, { status: 403 });
  }

  const rateLimited = enforceRateLimit(req, 'backend:workspace:post', 60, 60_000);
  if (rateLimited) return rateLimited;

  const guard = await requireAuth(req);
  if (guard.error || !guard.user) return guard.error!;

  const useSupabase = isSupabaseAdminConfigured();

  let body: { action?: string; payload?: Record<string, unknown> };
  try {
    body = (await req.json()) as { action?: string; payload?: Record<string, unknown> };
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  const action = typeof body?.action === 'string' ? body.action : '';
  const payload = (body?.payload && typeof body.payload === 'object' ? body.payload : {}) as Record<
    string,
    unknown
  >;

  const isSuperAdmin = guard.user.role === 'super_admin';
  const isAdmin = isSuperAdmin || guard.user.role === 'admin';
  const isStaff = isAdmin || guard.user.role === 'editor' || guard.user.role === 'team';

  try {
    switch (action) {
      case 'create_project': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const title = sanitizeString(payload.title, 160);
        const clientOrganization = sanitizeString(payload.clientOrganization, 160);
        if (!title || !clientOrganization) {
          return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
        }
        const rawServices = Array.isArray(payload.initialServices) ? payload.initialServices : [];
        const initialServices = rawServices.filter((s): s is CanonicalServiceKey =>
          typeof s === 'string' && (ALLOWED_SERVICES as readonly string[]).includes(s)
        );
        const projectInput = {
          title,
          clientOrganization,
          clientContactName: sanitizeString(payload.clientContactName, 120),
          clientContactEmail: sanitizeString(payload.clientContactEmail, 160),
          location: sanitizeString(payload.location, 120) || 'Global',
          typology: sanitizeString(payload.typology, 120) || 'Architectural Commission',
          budgetUsd: Math.max(0, Number(payload.budgetUsd) || 0),
          allocatedHours: Math.max(1, Number(payload.allocatedHours) || 120),
          targetLaunchDate: sanitizeString(payload.targetLaunchDate, 30),
          summary: sanitizeString(payload.summary, 1000),
          initialServices:
            initialServices.length > 0 ? initialServices : (['still-renders'] as CanonicalServiceKey[]),
        };
        if (!useSupabase) {
          const created = createLocalProject(projectInput);
          return NextResponse.json({ success: true, configured: false, persisted: true, id: created.id });
        }
        const res = await persistProjectToSupabase(guard.user, projectInput);
        return NextResponse.json({ success: true, configured: true, ...res });
      }

      case 'update_project_status': {
        if (!isAdmin) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const status = payload.status as ProjectStatus;
        if (!projectId || !ALLOWED_PROJECT_STATUSES.includes(status)) {
          return NextResponse.json({ success: false, error: 'Invalid status update' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = updateLocalProjectStatus(projectId, status);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistProjectStatusToSupabase(projectId, status);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'create_experience': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const title = sanitizeString(payload.title, 160);
        const serviceKey = payload.serviceKey as CanonicalServiceKey;
        const engine = payload.engine as ExperienceRuntimeEngine;
        if (
          !projectId ||
          !title ||
          !ALLOWED_SERVICES.includes(serviceKey) ||
          !ALLOWED_ENGINES.includes(engine)
        ) {
          return NextResponse.json({ success: false, error: 'Invalid experience payload' }, { status: 400 });
        }
        const expInput = {
          projectId,
          projectServiceId: sanitizeString(payload.projectServiceId, 80),
          serviceKey,
          title,
          engine,
        };
        if (!useSupabase) {
          const created = createLocalExperience(expInput);
          return NextResponse.json({ success: true, configured: false, persisted: true, id: created.id });
        }
        const res = await persistExperienceToSupabase(guard.user, expInput);
        return NextResponse.json({ success: true, configured: true, ...res });
      }

      case 'update_experience_config': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const experienceId = sanitizeString(payload.experienceId, 80);
        const patch = (payload.patch && typeof payload.patch === 'object'
          ? payload.patch
          : {}) as Record<string, unknown>;
        if (!experienceId) {
          return NextResponse.json({ success: false, error: 'Missing experienceId' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = updateLocalExperienceConfig(experienceId, patch);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistExperienceConfigToSupabase(guard.user, experienceId, patch);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'publish_experience': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const experienceId = sanitizeString(payload.experienceId, 80);
        const version = sanitizeString(payload.version, 32);
        const visibility = payload.visibility as PublishSnapshot['visibility'];
        if (
          !experienceId ||
          !version ||
          !['private_code', 'client_portal', 'public_showcase'].includes(visibility)
        ) {
          return NextResponse.json({ success: false, error: 'Invalid publish payload' }, { status: 400 });
        }
        const publishInput = {
          experienceId,
          version,
          visibility,
          releaseNotes: sanitizeString(payload.releaseNotes, 1000),
          publishedBy: guard.user.name || guard.user.email,
        };
        if (!useSupabase) {
          const persisted = publishLocalExperience(publishInput);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistPublishSnapshotToSupabase(guard.user, publishInput);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'submit_approval_decision': {
        const approvalId = sanitizeString(payload.approvalId, 80);
        const state = payload.decision as ApprovalState;
        if (!approvalId || !ALLOWED_APPROVAL_STATES.includes(state)) {
          return NextResponse.json({ success: false, error: 'Invalid approval decision' }, { status: 400 });
        }
        const comment = sanitizeString(payload.comment, 1000);
        const reviewerName = guard.user.name || sanitizeString(payload.reviewerName, 120);
        if (!useSupabase) {
          const persisted = updateLocalApprovalDecision(approvalId, state, comment, reviewerName);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistApprovalDecisionToSupabase(
          guard.user,
          approvalId,
          state,
          comment,
          reviewerName
        );
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'log_hours': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const hours = Number(payload.hours);
        const summary = sanitizeString(payload.summary, 400);
        if (!projectId || !Number.isFinite(hours) || hours <= 0 || hours > 24 || !summary) {
          return NextResponse.json({ success: false, error: 'Invalid time log payload' }, { status: 400 });
        }
        const logInput = {
          projectId,
          memberName: guard.user.name || sanitizeString(payload.memberName, 120),
          role: sanitizeString(payload.role, 80) || guard.user.role,
          hours,
          date: sanitizeString(payload.date, 20) || new Date().toISOString().slice(0, 10),
          summary,
        };
        if (!useSupabase) {
          const persisted = appendLocalTimeLog(logInput);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistTimeLogToSupabase(guard.user, logInput);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'toggle_feature_flag': {
        if (!isSuperAdmin) {
          return NextResponse.json({ success: false, error: 'Super Admin required' }, { status: 403 });
        }
        const key = sanitizeString(payload.key, 80);
        const enabled = Boolean(payload.enabled);
        if (!key) {
          return NextResponse.json({ success: false, error: 'Missing flag key' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = toggleLocalFeatureFlag(key, enabled);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistFeatureFlagToggleToSupabase(guard.user, key, enabled);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'register_tour_package': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const title = sanitizeString(payload.title, 160);
        if (!projectId || !title) {
          return NextResponse.json({ success: false, error: 'Invalid tour package payload' }, { status: 400 });
        }
        const pkgInput = {
          projectId,
          title,
          entryFile: sanitizeString(payload.entryFile, 120) || 'index.html',
          fileCount: Math.max(1, Number(payload.fileCount) || 1),
          totalBytes: Math.max(0, Number(payload.totalBytes) || 0),
        };
        if (!useSupabase) {
          const persisted = appendLocalTourPackage(pkgInput);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistTourPackageToSupabase(guard.user, pkgInput);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'attach_project_service': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const serviceKey = payload.serviceKey as CanonicalServiceKey;
        if (!projectId || !ALLOWED_SERVICES.includes(serviceKey)) {
          return NextResponse.json({ success: false, error: 'Invalid service attachment' }, { status: 400 });
        }
        const leadArtist = sanitizeString(payload.leadArtist, 120) || guard.user.name || 'Studio Team';
        const targetDeliveryDate = sanitizeString(payload.targetDeliveryDate, 30);
        if (!useSupabase) {
          const created = attachLocalProjectService(
            projectId,
            serviceKey,
            leadArtist,
            targetDeliveryDate
          );
          return NextResponse.json({
            success: true,
            configured: false,
            persisted: Boolean(created),
            id: created?.id,
          });
        }
        const res = await persistAttachProjectServiceToSupabase(
          projectId,
          serviceKey,
          leadArtist,
          targetDeliveryDate
        );
        return NextResponse.json({ success: true, configured: true, ...res });
      }

      case 'update_project_service_status': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const serviceId = sanitizeString(payload.serviceId, 80);
        const status = payload.status as ServiceDeliveryStatus;
        const progressPercent = Number(payload.progressPercent);
        if (
          !projectId ||
          !serviceId ||
          !ALLOWED_SERVICE_STATUSES.includes(status) ||
          !Number.isFinite(progressPercent)
        ) {
          return NextResponse.json({ success: false, error: 'Invalid service status update' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = updateLocalProjectServiceStatus(
            projectId,
            serviceId,
            status,
            progressPercent
          );
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistProjectServiceStatusToSupabase(
          projectId,
          serviceId,
          status,
          progressPercent
        );
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'create_approval_request': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const projectId = sanitizeString(payload.projectId, 80);
        const targetTitle = sanitizeString(payload.targetTitle, 180);
        const targetType = payload.targetType === 'experience' ? 'experience' : 'deliverable';
        if (!projectId || !targetTitle) {
          return NextResponse.json({ success: false, error: 'Invalid approval request' }, { status: 400 });
        }
        const reqInput = {
          projectId,
          projectServiceId: sanitizeString(payload.projectServiceId, 80) || '',
          targetTitle,
          targetType: targetType as 'deliverable' | 'experience',
          requestedBy: guard.user.name || sanitizeString(payload.requestedBy, 120) || 'Studio Team',
          reviewerName: sanitizeString(payload.reviewerName, 120) || 'Client Reviewer',
          comment: sanitizeString(payload.comment, 1000),
        };
        if (!useSupabase) {
          const id = createLocalApprovalRequest(reqInput);
          return NextResponse.json({ success: true, configured: false, persisted: true, id });
        }
        const res = await persistApprovalRequestToSupabase({
          ...reqInput,
          projectServiceId: reqInput.projectServiceId || undefined,
        });
        return NextResponse.json({ success: true, configured: true, ...res });
      }

      case 'update_lead_status': {
        if (!isAdmin) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const leadId = sanitizeString(payload.leadId, 80);
        const status = payload.status as LeadEnquiry['status'];
        if (!leadId || !ALLOWED_LEAD_STATUSES.includes(status)) {
          return NextResponse.json({ success: false, error: 'Invalid lead status' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = updateLocalLeadStatus(leadId, status);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistLeadStatusToSupabase(leadId, status);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'convert_lead': {
        if (!isAdmin) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const leadId = sanitizeString(payload.leadId, 80);
        const rawProject = (payload.projectInput && typeof payload.projectInput === 'object'
          ? payload.projectInput
          : payload) as Record<string, unknown>;
        const title = sanitizeString(rawProject.title, 160);
        const clientOrganization = sanitizeString(rawProject.clientOrganization, 160);
        if (!leadId || !title || !clientOrganization) {
          return NextResponse.json(
            { success: false, error: 'leadId, title, and clientOrganization are required' },
            { status: 400 }
          );
        }
        const rawServices = Array.isArray(rawProject.initialServices) ? rawProject.initialServices : [];
        const initialServices = rawServices.filter((s): s is CanonicalServiceKey =>
          typeof s === 'string' && (ALLOWED_SERVICES as readonly string[]).includes(s)
        );
        const projectInput = {
          title,
          clientOrganization,
          clientContactName: sanitizeString(rawProject.clientContactName, 120),
          clientContactEmail: sanitizeString(rawProject.clientContactEmail, 160),
          location: sanitizeString(rawProject.location, 120) || 'Global',
          typology: sanitizeString(rawProject.typology, 120) || 'Architectural Commission',
          budgetUsd: Math.max(0, Number(rawProject.budgetUsd) || 0),
          allocatedHours: Math.max(1, Number(rawProject.allocatedHours) || 120),
          targetLaunchDate: sanitizeString(rawProject.targetLaunchDate, 30) || '2027-03-15',
          summary: sanitizeString(rawProject.summary, 1000),
          initialServices:
            initialServices.length > 0 ? initialServices : (['still-renders'] as CanonicalServiceKey[]),
        };
        if (!useSupabase) {
          const converted = convertLocalLeadToProject(leadId, projectInput);
          return NextResponse.json({
            success: true,
            configured: false,
            persisted: true,
            project: converted.project,
            draftQuote: converted.draftQuote,
            lead: converted.lead,
          });
        }
        const projectRes = await persistProjectToSupabase(guard.user, projectInput);
        await persistLeadStatusToSupabase(leadId, 'converted');
        return NextResponse.json({
          success: true,
          configured: true,
          persisted: true,
          ...projectRes,
        });
      }

      case 'publish_sphr_space': {
        if (!isStaff) {
          return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const rawSlug = sanitizeString(payload.slug, 100).toLowerCase();
        if (!rawSlug || !/^[a-z0-9-]+$/.test(rawSlug)) {
          return NextResponse.json({ success: false, error: 'Invalid space slug' }, { status: 400 });
        }

        const baseCandidate: string | Record<string, unknown> =
          (payload.config && typeof payload.config === 'object'
            ? (payload.config as Record<string, unknown>)
            : null) ||
          ((CANONICAL_SPHR_SPACES[rawSlug] ||
            CANONICAL_SPHR_SPACES['nordic-pavilion']) as unknown as Record<string, unknown>);

        const parsed = parseSphrBootstrapJson(baseCandidate);
        if (!parsed.valid || !parsed.config) {
          return NextResponse.json(
            { success: false, error: parsed.error || 'Invalid SPHR space config' },
            { status: 400 }
          );
        }

        const isPublished = payload.isPublished !== false && parsed.config.space.sharing?.isPublished !== false;
        const plainPasscode = typeof payload.passcode === 'string' ? payload.passcode.trim() : '';

        let passwordProtected = Boolean(
          payload.passwordProtected ?? parsed.config.space.sharing?.passwordProtected
        );
        let passwordSalt = parsed.config.space.sharing?.passwordSalt;
        let passwordHash = parsed.config.space.sharing?.passwordHash;

        if (plainPasscode) {
          if (plainPasscode.length < 4 || plainPasscode.length > 128) {
            return NextResponse.json(
              { success: false, error: 'Passcode must be between 4 and 128 characters' },
              { status: 400 }
            );
          }
          passwordSalt = generatePasscodeSalt();
          passwordHash = await hashSpacePasscode(plainPasscode, passwordSalt);
          passwordProtected = true;
        } else if (!passwordProtected) {
          passwordSalt = undefined;
          passwordHash = undefined;
        }

        const finalConfig: SphrSpaceConfig = {
          space: {
            ...parsed.config.space,
            id: rawSlug,
            sharing: {
              isPublished,
              passwordProtected,
              ...(passwordProtected && passwordSalt && passwordHash
                ? { passwordSalt, passwordHash }
                : {}),
            },
          },
        };

        const saved = upsertLocalPublishedSphrSpace(rawSlug, finalConfig);
        return NextResponse.json({
          success: true,
          configured: useSupabase,
          persisted: true,
          slug: saved.slug,
          status: saved.status,
          publishedAt: saved.publishedAt,
          passwordProtected,
          passwordSalt: passwordProtected ? passwordSalt : undefined,
          passwordHash: passwordProtected ? passwordHash : undefined,
          publicUrl: `/experience/${saved.slug}`,
          embedUrl: `/experience/${saved.slug}?embed=true`,
        });
      }

      case 'create_meeting': {
        const title = sanitizeString(payload.title, 180);
        const scheduledFor = sanitizeString(payload.scheduledFor, 60);
        if (!title || !scheduledFor || Number.isNaN(Date.parse(scheduledFor))) {
          return NextResponse.json({ success: false, error: 'Invalid meeting payload' }, { status: 400 });
        }
        const rawChannel = sanitizeString(payload.channel, 40);
        const channel: 'Studio Review Room' | 'WebXR Co-Walkthrough' | 'Video Call' =
          rawChannel === 'Studio Review Room' || rawChannel === 'WebXR Co-Walkthrough'
            ? rawChannel
            : 'Video Call';
        const meetingInput = {
          title,
          clientName: sanitizeString(payload.clientName, 120) || guard.user.name || guard.user.email,
          scheduledFor,
          durationMinutes: Math.max(15, Math.min(240, Number(payload.durationMinutes) || 45)),
          channel,
          status: 'scheduled' as const,
          agenda: sanitizeString(payload.agenda, 1000),
        };
        if (!useSupabase) {
          const id = appendLocalMeeting(meetingInput);
          return NextResponse.json({ success: true, configured: false, persisted: true, id });
        }
        const res = await persistMeetingToSupabase(guard.user, meetingInput);
        return NextResponse.json({ success: true, configured: true, ...res });
      }

      case 'end_vr_session': {
        const sessionId = sanitizeString(payload.sessionId, 80);
        if (!sessionId) {
          return NextResponse.json({ success: false, error: 'Missing sessionId' }, { status: 400 });
        }
        if (!useSupabase) {
          const persisted = endLocalVrSession(sessionId);
          return NextResponse.json({ success: true, configured: false, persisted });
        }
        const persisted = await persistEndVrSessionToSupabase(guard.user, sessionId);
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      case 'update_user_profile': {
        const patch = (payload.patch && typeof payload.patch === 'object'
          ? payload.patch
          : {}) as Record<string, unknown>;
        const notifications =
          patch.notifications && typeof patch.notifications === 'object'
            ? (patch.notifications as Record<string, unknown>)
            : undefined;
        if (!useSupabase) {
          return NextResponse.json({ success: true, configured: false, persisted: true });
        }
        const persisted = await persistUserProfileToSupabase(guard.user, {
          name: typeof patch.name === 'string' ? sanitizeString(patch.name, 120) : undefined,
          title: typeof patch.title === 'string' ? sanitizeString(patch.title, 120) : undefined,
          organization:
            typeof patch.organization === 'string'
              ? sanitizeString(patch.organization, 160)
              : undefined,
          timezone:
            typeof patch.timezone === 'string' ? sanitizeString(patch.timezone, 64) : undefined,
          twoFactorEnabled:
            typeof patch.twoFactorEnabled === 'boolean' ? patch.twoFactorEnabled : undefined,
          notifications: notifications
            ? {
                approvals: Boolean(notifications.approvals),
                deliverables: Boolean(notifications.deliverables),
                meetings: Boolean(notifications.meetings),
                weeklyDigest: Boolean(notifications.weeklyDigest),
              }
            : undefined,
        });
        return NextResponse.json({ success: true, configured: true, persisted });
      }

      default:
        return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
    }
  } catch {
    return NextResponse.json(
      { success: false, error: 'Workspace persistence failed' },
      { status: 500 }
    );
  }
}
