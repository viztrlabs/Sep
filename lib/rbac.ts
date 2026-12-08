/**
 * Unified 7-Role RBAC aligned strictly with `0001_core_profiles_rbac.sql`:
 * super_admin | admin | editor | team | viewer | client | public
 */
export type CanonicalRole =
  | 'super_admin'
  | 'admin'
  | 'editor'
  | 'team'
  | 'viewer'
  | 'client'
  | 'public';

export type ProjectMemberRole =
  | 'owner'
  | 'lead'
  | 'editor'
  | 'team'
  | 'client'
  | 'viewer';

export type ProjectPermission =
  | 'project.read'
  | 'assets.read'
  | 'assets.write'
  | 'assets.delete'
  | 'experiences.read'
  | 'experiences.write'
  | 'experiences.publish'
  | 'experiences.delete'
  | 'tours.read'
  | 'tours.write'
  | 'tours.delete'
  | 'splats.read'
  | 'splats.write'
  | 'splats.delete';

export type ProjectAction = 'read' | 'write' | 'delete' | 'publish';

/** Backward-compatible alias used across existing UI components */
export type UserRole = CanonicalRole;

export const CANONICAL_ROLES: readonly CanonicalRole[] = [
  'super_admin',
  'admin',
  'editor',
  'team',
  'viewer',
  'client',
  'public',
] as const;

export const ROLE_WEIGHT: Record<CanonicalRole, number> = {
  public: 0,
  viewer: 10,
  client: 20,
  team: 40,
  editor: 50,
  admin: 80,
  super_admin: 100,
};

export interface RoleNavItem {
  name: string;
  href: string;
  icon: string;
  group?: string;
}

/**
 * Normalizes any role string to the canonical 7-role DB taxonomy.
 * Unknown/null roles fail closed to 'public' (lowest privilege).
 */
export function normalizeUserRole(role?: string | null): CanonicalRole {
  if (!role) return 'public';
  const r = String(role).trim().toLowerCase().replace(/[-\s]+/g, '_');
  if (r === 'super_admin' || r === 'superadmin' || r === 'owner') return 'super_admin';
  if (r === 'admin' || r === 'manager') return 'admin';
  if (r === 'editor') return 'editor';
  if (r === 'team' || r === 'user' || r === 'creator') return 'team';
  if (r === 'client') return 'client';
  if (r === 'viewer') return 'viewer';
  if (r === 'public' || r === 'guest') return 'public';
  return 'public';
}

export function isSuperAdminRole(role?: string | null): boolean {
  return normalizeUserRole(role) === 'super_admin';
}

export function isAdminRole(role?: string | null): boolean {
  const r = normalizeUserRole(role);
  return r === 'super_admin' || r === 'admin';
}

export function isStaffRole(role?: string | null): boolean {
  const r = normalizeUserRole(role);
  return r === 'super_admin' || r === 'admin' || r === 'editor' || r === 'team';
}

/**
 * Mirrors PostgreSQL `public.has_project_permission(project_id, required_permission)`
 * in migration `0006_security_rls_hardening.sql`.
 *
 * Strictly denies all write/delete/publish mutations for:
 * - global `client`, `viewer`, `public`
 * - any project membership with `member_role IN ('client', 'viewer')` (even if global staff!)
 * - any non-member who is not `admin` or `super_admin`
 */
export function canPerformProjectAction(
  globalRoleInput: string | null | undefined,
  memberRoleInput: ProjectMemberRole | string | null | undefined,
  action: ProjectAction
): boolean {
  const globalRole = normalizeUserRole(globalRoleInput);

  if (globalRole === 'super_admin' || globalRole === 'admin') {
    return true;
  }

  if (!memberRoleInput) {
    return false;
  }

  const memberRole = String(memberRoleInput).toLowerCase() as ProjectMemberRole;

  if (action === 'read') {
    return (
      memberRole === 'owner' ||
      memberRole === 'lead' ||
      memberRole === 'editor' ||
      memberRole === 'team' ||
      memberRole === 'client' ||
      memberRole === 'viewer'
    );
  }

  // Non-staff global roles can NEVER mutate, delete, or publish project resources
  if (!isStaffRole(globalRole)) {
    return false;
  }

  // Project-level read-only assignments override global staff privileges
  if (memberRole === 'client' || memberRole === 'viewer') {
    return false;
  }

  if (action === 'write') {
    return (
      memberRole === 'owner' ||
      memberRole === 'lead' ||
      memberRole === 'editor' ||
      memberRole === 'team'
    );
  }

  // 'delete' and 'publish' require owner, lead, or editor on the project
  return memberRole === 'owner' || memberRole === 'lead' || memberRole === 'editor';
}

export function getDefaultDashboard(role?: string | null): string {
  const r = normalizeUserRole(role);
  if (r === 'super_admin' || r === 'admin') return '/admin/dashboard';
  if (r === 'editor' || r === 'team') return '/app/user';
  if (r === 'client' || r === 'viewer') return '/app/client';
  return '/login';
}

export function canAccessRoleArea(
  userRole: string | null | undefined,
  requiredArea: 'super_admin' | 'admin' | 'user' | 'editor' | 'client'
): boolean {
  const r = normalizeUserRole(userRole);
  if (r === 'super_admin') return true;
  if (requiredArea === 'super_admin') return false;
  if (requiredArea === 'admin') return r === 'admin';
  if (requiredArea === 'user' || requiredArea === 'editor') {
    return r === 'admin' || r === 'editor' || r === 'team';
  }
  if (requiredArea === 'client') {
    return r === 'admin' || r === 'client' || r === 'viewer';
  }
  return false;
}

/**
 * Fail-closed route authorization matrix. Unknown private routes return false.
 */
export function hasRouteAccess(
  userRole: string | null | undefined,
  pathname: string
): boolean {
  const r = normalizeUserRole(userRole);
  const path = pathname.split('?')[0];

  if (path.startsWith('/super-admin') || path.startsWith('/app/super-admin')) {
    return canAccessRoleArea(r, 'super_admin');
  }

  // Project editor dashboards under /admin/projects/*/editor-dashboard allow staff (editor/team+)
  if (/^\/admin\/projects\/[^/]+\/editor-dashboard(\/|$)/.test(path)) {
    return canAccessRoleArea(r, 'editor');
  }

  if (path === '/admin' || path.startsWith('/admin/') || path === '/app/admin' || path.startsWith('/app/admin/')) {
    return canAccessRoleArea(r, 'admin');
  }

  if (
    path === '/app/user' ||
    path.startsWith('/app/user/') ||
    path === '/editor' ||
    path.startsWith('/editor/') ||
    path === '/builder' ||
    path.startsWith('/builder/') ||
    path === '/creator' ||
    path.startsWith('/creator/')
  ) {
    return canAccessRoleArea(r, 'user');
  }

  if (
    path === '/app/client' ||
    path.startsWith('/app/client/') ||
    path === '/client-dashboard' ||
    path.startsWith('/client-dashboard/')
  ) {
    return canAccessRoleArea(r, 'client');
  }

  if (path === '/app/account' || path.startsWith('/app/account/')) {
    return r !== 'public';
  }

  // Fail closed for unrecognized routes
  return false;
}

export function getNavigationForRole(role?: string | null): RoleNavItem[] {
  const r = normalizeUserRole(role);

  if (r === 'super_admin') {
    return [
      { name: 'Super Admin Command Center', href: '/admin/dashboard', icon: 'Shield', group: 'Governance' },
      { name: 'Google Workspace Hub', href: '/app/admin/workspace', icon: 'Globe', group: 'Governance' },
      { name: 'Website & CMS', href: '/app/admin/cms', icon: 'Globe', group: 'Governance' },
      { name: 'Platform Analytics', href: '/app/super-admin/analytics', icon: 'BarChart3', group: 'Governance' },
      { name: 'Projects', href: '/app/admin/projects', icon: 'FolderOpen', group: 'Operations' },
      { name: 'Leads & Enquiries', href: '/app/admin/leads', icon: 'Target', group: 'Operations' },
      { name: 'Clients', href: '/app/admin/clients', icon: 'Building2', group: 'Operations' },
      { name: 'Team & Roles', href: '/app/admin/team', icon: 'Users', group: 'Operations' },
      { name: 'Meetings', href: '/app/admin/meetings', icon: 'Calendar', group: 'Operations' },
      { name: 'Quotes & Invoices', href: '/app/admin/invoices', icon: 'Receipt', group: 'Finance' },
      { name: 'Storage & Files', href: '/app/admin/files', icon: 'Database', group: 'Assets' },
      { name: 'Approvals', href: '/app/admin/approvals', icon: 'CheckCircle', group: 'Assets' },
      { name: 'Settings', href: '/app/admin/settings', icon: 'Settings', group: 'System' },
    ];
  }

  if (r === 'admin') {
    return [
      { name: 'Command Center', href: '/admin/dashboard', icon: 'LayoutDashboard', group: 'Workspace' },
      { name: 'Google Workspace Hub', href: '/app/admin/workspace', icon: 'Globe', group: 'Workspace' },
      { name: 'Website & CMS', href: '/app/admin/cms', icon: 'Globe', group: 'Workspace' },
      { name: 'Projects', href: '/app/admin/projects', icon: 'FolderOpen', group: 'Workspace' },
      { name: 'Leads', href: '/app/admin/leads', icon: 'Target', group: 'Pipeline' },
      { name: 'Quotes', href: '/app/admin/quotes', icon: 'FileText', group: 'Pipeline' },
      { name: 'Clients', href: '/app/admin/clients', icon: 'Building2', group: 'People' },
      { name: 'Team', href: '/app/admin/team', icon: 'Users', group: 'People' },
      { name: 'Approvals', href: '/app/admin/approvals', icon: 'CheckCircle', group: 'Delivery' },
      { name: 'Files & Storage', href: '/app/admin/files', icon: 'Database', group: 'Delivery' },
      { name: 'Meetings', href: '/app/admin/meetings', icon: 'Calendar', group: 'Delivery' },
      { name: 'Invoices', href: '/app/admin/invoices', icon: 'Receipt', group: 'Finance' },
      { name: 'Payments', href: '/app/admin/payments', icon: 'CreditCard', group: 'Finance' },
      { name: 'Analytics', href: '/app/admin/analytics', icon: 'BarChart3', group: 'System' },
      { name: 'Support', href: '/app/admin/support', icon: 'HelpCircle', group: 'System' },
      { name: 'Settings', href: '/app/admin/settings', icon: 'Settings', group: 'System' },
    ];
  }

  if (r === 'client' || r === 'viewer') {
    return [
      { name: 'Overview', href: '/app/client', icon: 'LayoutDashboard', group: 'Portal' },
      { name: 'My Projects', href: '/app/client/projects', icon: 'FolderOpen', group: 'Portal' },
      { name: 'Meetings', href: '/app/client/meetings', icon: 'Calendar', group: 'Collaboration' },
      { name: 'Messages', href: '/app/client/messages', icon: 'MessageSquare', group: 'Collaboration' },
      { name: 'Invoices', href: '/app/client/invoices', icon: 'Receipt', group: 'Billing' },
      { name: 'Payments', href: '/app/client/payments', icon: 'CreditCard', group: 'Billing' },
      { name: 'Support', href: '/app/client/support', icon: 'HelpCircle', group: 'Account' },
      { name: 'Profile', href: '/app/client/profile', icon: 'User', group: 'Account' },
    ];
  }

  if (r === 'editor' || r === 'team') {
    return [
      { name: 'Spatial Builder', href: '/app/builder', icon: 'Layers', group: 'Production' },
      { name: 'Studio Queue', href: '/app/user', icon: 'LayoutDashboard', group: 'Production' },
      { name: 'Projects', href: '/app/user/projects', icon: 'FolderOpen', group: 'Production' },
      { name: 'New Project', href: '/app/user/projects/new', icon: 'Plus', group: 'Production' },
      { name: 'Still Renders', href: '/app/user/renders', icon: 'Image', group: 'Studio' },
      { name: 'XR Experiences', href: '/app/user/xr-experiences', icon: 'Globe', group: 'XR World' },
      { name: 'VizSplat Studio', href: '/app/user/vizsplat', icon: 'Sparkles', group: 'XR World' },
      { name: '3D Editor', href: '/app/user/editor', icon: 'PenTool', group: 'XR World' },
      { name: 'Assets', href: '/app/user/assets', icon: 'Box', group: 'Library' },
      { name: 'Files', href: '/app/user/files', icon: 'File', group: 'Library' },
      { name: 'Shared Links', href: '/app/user/shared', icon: 'Share2', group: 'Library' },
      { name: 'Team', href: '/app/user/team', icon: 'Users', group: 'Account' },
      { name: 'Usage', href: '/app/user/usage', icon: 'Activity', group: 'Account' },
      { name: 'Billing', href: '/app/user/billing', icon: 'CreditCard', group: 'Account' },
      { name: 'Settings', href: '/app/user/settings', icon: 'Settings', group: 'Account' },
    ];
  }

  return [];
}
