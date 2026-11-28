import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { hashToken } from '@/lib/security/crypto';
import {
  canPerformProjectAction,
  isAdminRole,
  isStaffRole,
  normalizeUserRole,
  type ProjectAction,
  type ProjectMemberRole,
} from '@/lib/rbac';

export interface AccessCheckResult<T = any> {
  allowed: boolean;
  reason?: string;
  resource?: T;
  projectId?: string;
  memberRole?: ProjectMemberRole;
}

const ALLOWED_RESOURCE_TABLES = new Set([
  'assets',
  'experiences',
  'experience_configs',
  'experience_versions',
  'publish_jobs',
  'deliverables',
  'tours',
  'tour_scenes',
  'tour_hotspots',
  'splat_captures',
  'project_memberships',
  'project_services',
]);

/**
 * Verify that the authenticated user is allowed to perform `requiredAction`
 * (`read` | `write` | `delete` | `publish`) on a given project.
 *
 * Phase 02 Correction A & D:
 * - Queries strictly existing `0002` columns (`projects.client_id`, `projects.created_by`,
 *   and `public.project_memberships.member_role`) — zero Phase 03 column dependencies.
 * - Explicitly denies write/delete/publish mutations for `client`, `viewer`, `public`,
 *   and any staff user whose project assignment is `member_role IN ('client', 'viewer')`.
 * - Fails closed when Supabase is not configured for non-admin users.
 */
export async function verifyProjectAccess(
  userId: string | undefined,
  projectId: string | undefined,
  role?: string,
  requiredAction: ProjectAction = 'read'
): Promise<AccessCheckResult> {
  if (!userId || !projectId) {
    return { allowed: false, reason: 'Missing user or project identifier' };
  }

  const normalizedRole = normalizeUserRole(role);

  if (isAdminRole(normalizedRole)) {
    return { allowed: true, projectId, memberRole: 'owner' };
  }

  // Non-staff global roles can NEVER perform write/delete/publish actions
  if (requiredAction !== 'read' && !isStaffRole(normalizedRole)) {
    return {
      allowed: false,
      projectId,
      reason: `Role '${normalizedRole}' cannot perform '${requiredAction}' on projects`,
    };
  }

  if (!isSupabaseAdminConfigured()) {
    // Fail closed for non-admin users when membership cannot be verified
    return {
      allowed: false,
      projectId,
      reason: 'Supabase not configured; cannot verify project membership',
    };
  }

  try {
    const admin = getSupabaseAdmin();

    // 1. Check explicit project_memberships row first (overrides implicit ownership)
    const { data: membership } = await admin
      .from('project_memberships')
      .select('id, member_role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (membership?.member_role) {
      const memberRole = membership.member_role as ProjectMemberRole;
      const allowed = canPerformProjectAction(normalizedRole, memberRole, requiredAction);
      return {
        allowed,
        projectId,
        memberRole,
        resource: allowed ? membership : undefined,
        reason: allowed
          ? undefined
          : `Project role '${memberRole}' is not permitted to '${requiredAction}'`,
      };
    }

    // 2. Check existing 0002 projects ownership columns (`client_id`, `created_by`)
    const { data: project } = await admin
      .from('projects')
      .select('id, client_id, created_by')
      .eq('id', projectId)
      .maybeSingle();

    if (project) {
      if (project.created_by === userId && isStaffRole(normalizedRole)) {
        const allowed = canPerformProjectAction(normalizedRole, 'owner', requiredAction);
        return {
          allowed,
          projectId,
          memberRole: 'owner',
          resource: allowed ? project : undefined,
          reason: allowed ? undefined : `Not permitted to '${requiredAction}'`,
        };
      }

      if (project.client_id === userId) {
        const allowed = canPerformProjectAction(normalizedRole, 'client', requiredAction);
        return {
          allowed,
          projectId,
          memberRole: 'client',
          resource: allowed ? project : undefined,
          reason: allowed ? undefined : 'Clients have read-only access to project resources',
        };
      }
    }

    return { allowed: false, projectId, reason: 'Not a member of this project' };
  } catch {
    return { allowed: false, projectId, reason: 'Failed to verify project membership' };
  }
}

/**
 * Verify that the authenticated user can perform `requiredAction` on a specific row
 * in an allowed project-scoped table by resolving its project foreign key.
 */
export async function verifyResourceAccess(
  userId: string | undefined,
  table: string,
  resourceId: string | undefined,
  projectColumn = 'project_id',
  role?: string,
  requiredAction: ProjectAction = 'read'
): Promise<AccessCheckResult> {
  if (!userId || !resourceId || !ALLOWED_RESOURCE_TABLES.has(table)) {
    return { allowed: false, reason: 'Invalid resource access parameters' };
  }

  const normalizedRole = normalizeUserRole(role);

  if (requiredAction !== 'read' && !isStaffRole(normalizedRole)) {
    return {
      allowed: false,
      reason: `Role '${normalizedRole}' cannot perform '${requiredAction}' on ${table}`,
    };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      allowed: isAdminRole(normalizedRole),
      reason: isAdminRole(normalizedRole) ? undefined : 'Supabase not configured',
    };
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: resource, error } = await admin
      .from(table)
      .select('*')
      .eq('id', resourceId)
      .maybeSingle();

    if (error || !resource) {
      return { allowed: false, reason: 'Resource not found' };
    }

    if (isAdminRole(normalizedRole)) {
      return { allowed: true, resource, projectId: resource[projectColumn], memberRole: 'owner' };
    }

    const projectId = resource[projectColumn];
    if (!projectId) {
      const isCreator =
        (resource.uploaded_by === userId || resource.created_by === userId) &&
        isStaffRole(normalizedRole);
      return {
        allowed: isCreator,
        resource: isCreator ? resource : undefined,
        reason: isCreator ? undefined : 'Resource is not linked to an accessible project',
      };
    }

    const projectCheck = await verifyProjectAccess(userId, projectId, normalizedRole, requiredAction);
    return {
      allowed: projectCheck.allowed,
      reason: projectCheck.reason,
      resource: projectCheck.allowed ? resource : undefined,
      projectId,
      memberRole: projectCheck.memberRole,
    };
  } catch {
    return { allowed: false, reason: 'Failed to verify resource access' };
  }
}

export async function verifyExperienceAccess(
  userId: string | undefined,
  experienceId: string | undefined,
  role?: string,
  requiredAction: ProjectAction = 'read'
): Promise<AccessCheckResult> {
  return verifyResourceAccess(userId, 'experiences', experienceId, 'project_id', role, requiredAction);
}

export async function verifyConfigAccess(
  userId: string | undefined,
  configId: string | undefined,
  role?: string,
  requiredAction: ProjectAction = 'read'
): Promise<AccessCheckResult> {
  if (!userId || !configId) {
    return { allowed: false, reason: 'Missing identifier' };
  }
  const normalizedRole = normalizeUserRole(role);
  if (requiredAction !== 'read' && !isStaffRole(normalizedRole)) {
    return { allowed: false, reason: 'Insufficient role for config mutation' };
  }
  if (!isSupabaseAdminConfigured()) {
    return { allowed: isAdminRole(normalizedRole) };
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: config } = await admin
      .from('experience_configs')
      .select('*')
      .eq('id', configId)
      .maybeSingle();

    if (!config) return { allowed: false, reason: 'Config not found' };
    if (isAdminRole(normalizedRole)) return { allowed: true, resource: config, memberRole: 'owner' };

    const expCheck = await verifyExperienceAccess(
      userId,
      config.experience_id,
      normalizedRole,
      requiredAction
    );
    return {
      allowed: expCheck.allowed,
      reason: expCheck.reason,
      resource: expCheck.allowed ? config : undefined,
      projectId: expCheck.projectId,
      memberRole: expCheck.memberRole,
    };
  } catch {
    return { allowed: false, reason: 'Failed to verify config access' };
  }
}

/**
 * Verify a hashed project/experience share token against `project_access_tokens`.
 */
export async function verifyShareToken(rawToken: string): Promise<AccessCheckResult> {
  const trimmed = rawToken.trim();
  if (trimmed.length < 12 || !isSupabaseAdminConfigured()) {
    return { allowed: false, reason: 'Invalid or unavailable share token' };
  }

  try {
    const digest = hashToken(trimmed);
    const admin = getSupabaseAdmin();
    const { data: tokenRow } = await admin
      .from('project_access_tokens')
      .select('*')
      .eq('token_hash', digest)
      .is('revoked_at', null)
      .maybeSingle();

    if (!tokenRow) return { allowed: false, reason: 'Token not found or revoked' };

    if (tokenRow.expires_at && new Date(tokenRow.expires_at).getTime() < Date.now()) {
      return { allowed: false, reason: 'Token expired' };
    }

    return {
      allowed: true,
      projectId: tokenRow.project_id,
      resource: tokenRow,
      memberRole: 'client',
    };
  } catch {
    return { allowed: false, reason: 'Token verification failed' };
  }
}
