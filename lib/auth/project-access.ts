import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { hashToken } from '@/lib/security/crypto';

export interface AccessCheckResult<T = any> {
  allowed: boolean;
  reason?: string;
  resource?: T;
  projectId?: string;
}

const ADMIN_ROLES = new Set(['super_admin', 'admin']);
const STAFF_ROLES = new Set(['super_admin', 'admin', 'editor', 'team']);
const ALLOWED_RESOURCE_TABLES = new Set([
  'assets',
  'experiences',
  'experience_configs',
  'experience_versions',
  'deliverables',
  'tours',
  'tour_scenes',
  'tour_hotspots',
  'splat_captures',
  'project_memberships',
  'project_services',
]);

/**
 * Verify that the authenticated user is allowed to access a given project.
 * Admins have global access; clients/team members must hold a project_memberships row
 * or be the assigned client_id / owner_id on the project.
 */
export async function verifyProjectAccess(
  userId: string | undefined,
  projectId: string | undefined,
  role?: string
): Promise<AccessCheckResult> {
  if (!userId || !projectId) {
    return { allowed: false, reason: 'Missing user or project identifier' };
  }

  if (role && ADMIN_ROLES.has(role)) {
    return { allowed: true, projectId };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      allowed: Boolean(role && STAFF_ROLES.has(role)),
      projectId,
      reason: 'Supabase not configured',
    };
  }

  try {
    const admin = getSupabaseAdmin();

    // 1. Check project_memberships table
    const { data: membership } = await admin
      .from('project_memberships')
      .select('id, member_role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (membership) {
      return { allowed: true, projectId, resource: membership };
    }

    // 2. Check direct ownership / client assignment on projects table
    const { data: project } = await admin
      .from('projects')
      .select('id, client_id, lead_owner_id')
      .eq('id', projectId)
      .maybeSingle();

    if (project && (project.client_id === userId || project.lead_owner_id === userId)) {
      return { allowed: true, projectId, resource: project };
    }

    return { allowed: false, reason: 'Not a member of this project' };
  } catch {
    return { allowed: false, reason: 'Failed to verify project membership' };
  }
}

/**
 * Verify that the authenticated user can access a specific row in an allowed
 * project-scoped table by resolving its project foreign key and checking membership.
 */
export async function verifyResourceAccess(
  userId: string | undefined,
  table: string,
  resourceId: string | undefined,
  projectColumn = 'project_id',
  role?: string
): Promise<AccessCheckResult> {
  if (!userId || !resourceId || !ALLOWED_RESOURCE_TABLES.has(table)) {
    return { allowed: false, reason: 'Invalid resource access parameters' };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      allowed: Boolean(role && ADMIN_ROLES.has(role)),
      reason: 'Supabase not configured',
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

    if (role && ADMIN_ROLES.has(role)) {
      return { allowed: true, resource, projectId: resource[projectColumn] };
    }

    const projectId = resource[projectColumn];
    if (!projectId) {
      return { allowed: resource.uploaded_by === userId || resource.created_by === userId, resource };
    }

    const projectCheck = await verifyProjectAccess(userId, projectId, role);
    return {
      allowed: projectCheck.allowed,
      reason: projectCheck.reason,
      resource: projectCheck.allowed ? resource : undefined,
      projectId,
    };
  } catch {
    return { allowed: false, reason: 'Failed to verify resource access' };
  }
}

export async function verifyExperienceAccess(
  userId: string | undefined,
  experienceId: string | undefined,
  role?: string
): Promise<AccessCheckResult> {
  return verifyResourceAccess(userId, 'experiences', experienceId, 'project_id', role);
}

export async function verifyConfigAccess(
  userId: string | undefined,
  configId: string | undefined,
  role?: string
): Promise<AccessCheckResult> {
  if (!userId || !configId) {
    return { allowed: false, reason: 'Missing identifier' };
  }
  if (!isSupabaseAdminConfigured()) {
    return { allowed: Boolean(role && ADMIN_ROLES.has(role)) };
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: config } = await admin
      .from('experience_configs')
      .select('*')
      .eq('id', configId)
      .maybeSingle();

    if (!config) return { allowed: false, reason: 'Config not found' };
    if (role && ADMIN_ROLES.has(role)) return { allowed: true, resource: config };

    const expCheck = await verifyExperienceAccess(userId, config.experience_id, role);
    return {
      allowed: expCheck.allowed,
      reason: expCheck.reason,
      resource: expCheck.allowed ? config : undefined,
      projectId: expCheck.projectId,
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
    };
  } catch {
    return { allowed: false, reason: 'Token verification failed' };
  }
}
