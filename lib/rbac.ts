export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'team'
  | 'user'
  | 'editor'
  | 'client'
  | 'viewer'
  | 'guest';

export interface RoleNavItem {
  name: string;
  href: string;
  icon: string;
  group?: string;
}

export function normalizeUserRole(role?: string | null): UserRole {
  const r = String(role || 'user').toLowerCase().replace(/[-\s]+/g, '_');
  if (r === 'super_admin' || r === 'superadmin' || r === 'owner') return 'super_admin';
  if (r === 'admin') return 'admin';
  if (r === 'team') return 'team';
  if (r === 'editor') return 'editor';
  if (r === 'client') return 'client';
  if (r === 'viewer') return 'viewer';
  if (r === 'guest') return 'guest';
  return 'user';
}

export function getDefaultDashboard(role?: string | null): string {
  const r = normalizeUserRole(role);
  if (r === 'super_admin') return '/admin/dashboard';
  if (r === 'admin') return '/app/admin';
  if (r === 'client') return '/app/client';
  return '/app/user';
}

export function canAccessRoleArea(userRole: string | null | undefined, requiredArea: 'super_admin' | 'admin' | 'user' | 'client'): boolean {
  const r = normalizeUserRole(userRole);
  if (r === 'super_admin') return true;
  if (requiredArea === 'super_admin') return false;
  if (requiredArea === 'admin') return r === 'admin';
  if (requiredArea === 'user') return r === 'admin' || r === 'team' || r === 'editor' || r === 'user';
  if (requiredArea === 'client') return r === 'admin' || r === 'client' || r === 'viewer';
  return false;
}

export function getNavigationForRole(role?: string | null): RoleNavItem[] {
  const r = normalizeUserRole(role);

  if (r === 'super_admin') {
    return [
      { name: 'Super Admin Core', href: '/admin/dashboard', icon: 'Shield', group: 'Governance' },
      { name: 'Website & CMS', href: '/app/admin/cms', icon: 'Globe', group: 'Governance' },
      { name: 'Platform Analytics', href: '/app/super-admin/analytics', icon: 'BarChart3', group: 'Governance' },
      { name: 'Admin Overview', href: '/app/admin', icon: 'LayoutDashboard', group: 'Operations' },
      { name: 'Projects', href: '/app/admin/projects', icon: 'FolderOpen', group: 'Operations' },
      { name: 'Leads & Enquiries', href: '/app/admin/leads', icon: 'Target', group: 'Operations' },
      { name: 'Clients', href: '/app/admin/clients', icon: 'Building2', group: 'Operations' },
      { name: 'Team & Roles', href: '/app/admin/team', icon: 'Users', group: 'Operations' },
      { name: 'Quotes & Invoices', href: '/app/admin/invoices', icon: 'Receipt', group: 'Finance' },
      { name: 'Storage & Files', href: '/app/admin/files', icon: 'Database', group: 'Assets' },
      { name: 'Approvals', href: '/app/admin/approvals', icon: 'CheckCircle', group: 'Assets' },
      { name: 'Settings', href: '/app/admin/settings', icon: 'Settings', group: 'System' },
    ];
  }

  if (r === 'admin') {
    return [
      { name: 'Overview', href: '/app/admin', icon: 'LayoutDashboard', group: 'Workspace' },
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

  return [
    { name: 'Workspace', href: '/app/user', icon: 'LayoutDashboard', group: 'Production' },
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
