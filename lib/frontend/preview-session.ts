import type { PreviewRole } from './types';

export const PREVIEW_ROLE_COOKIE = 'viztr-preview-role';

export const PREVIEW_ROLE_OPTIONS: Array<{
  role: PreviewRole;
  label: string;
  shortLabel: string;
  personaName: string;
  description: string;
  defaultRoute: string;
  rbacEquivalent: 'super_admin' | 'admin' | 'editor' | 'client' | 'viewer';
}> = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    personaName: 'Sophia Vance',
    description: 'Platform governance, RBAC, feature flags, audit log & billing',
    defaultRoute: '/app/super-admin',
    rbacEquivalent: 'super_admin',
  },
  {
    role: 'admin',
    label: 'Admin / PM',
    shortLabel: 'Admin / PM',
    personaName: 'Marcus Vance',
    description: 'Projects, attached services, milestones, leads & delivery',
    defaultRoute: '/app/admin',
    rbacEquivalent: 'admin',
  },
  {
    role: 'editor',
    label: 'Editor / Builder',
    shortLabel: 'Editor / Builder',
    personaName: 'Devon Park',
    description: 'PlayCanvas, VizSplat, Marzipano, Pano2VR & publish workflow',
    defaultRoute: '/app/builder',
    rbacEquivalent: 'editor',
  },
  {
    role: 'client',
    label: 'Client / Experience',
    shortLabel: 'Client Portal',
    personaName: 'Elena Rostova',
    description: 'Commission review, XR experience launch & revision sign-off',
    defaultRoute: '/app/client',
    rbacEquivalent: 'client',
  },
  {
    role: 'user',
    label: 'User Account',
    shortLabel: 'Account',
    personaName: 'Amina Haddad',
    description: 'Profile, notifications, security preferences & active sessions',
    defaultRoute: '/app/account',
    rbacEquivalent: 'viewer',
  },
];

export function isFrontendPreviewEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.NEXT_PUBLIC_FRONTEND_PREVIEW !== 'false';
}

export function isValidPreviewRole(value: string | undefined | null): value is PreviewRole {
  return (
    value === 'super_admin' ||
    value === 'admin' ||
    value === 'editor' ||
    value === 'client' ||
    value === 'user'
  );
}

export function mapPreviewRoleToRbac(role: PreviewRole): 'super_admin' | 'admin' | 'editor' | 'client' | 'viewer' {
  const found = PREVIEW_ROLE_OPTIONS.find((item) => item.role === role);
  return found ? found.rbacEquivalent : 'viewer';
}

export function getPreviewRoleOption(role: PreviewRole) {
  return PREVIEW_ROLE_OPTIONS.find((item) => item.role === role) ?? PREVIEW_ROLE_OPTIONS[0];
}

export function readPreviewRoleCookie(): PreviewRole | null {
  if (typeof document === 'undefined' || !isFrontendPreviewEnabled()) return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${PREVIEW_ROLE_COOKIE}=`));
  const value = match ? decodeURIComponent(match.split('=')[1] ?? '') : null;
  return isValidPreviewRole(value) ? value : null;
}

function getPreviewCookieFlags(): string {
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  return isHttps ? 'Path=/; SameSite=None; Secure; Partitioned' : 'Path=/; SameSite=Lax';
}

export function setPreviewRoleCookie(role: PreviewRole): void {
  if (typeof document === 'undefined' || !isFrontendPreviewEnabled()) return;
  document.cookie = `${PREVIEW_ROLE_COOKIE}=${encodeURIComponent(role)}; Max-Age=${60 * 60 * 24 * 7}; ${getPreviewCookieFlags()}`;
}

export function clearPreviewRoleCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${PREVIEW_ROLE_COOKIE}=; Max-Age=0; ${getPreviewCookieFlags()}`;
}
