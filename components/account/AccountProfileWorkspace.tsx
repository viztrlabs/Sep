'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useTheme } from '@/lib/theme-provider';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { createClient as createSupabaseBrowserClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import type { PreviewRole } from '@/lib/frontend/types';
import {
  Button,
  DataTable,
  Input,
  PageHeader,
  SectionHeader,
  StatusLabel,
  Surface,
  Tabs,
  type DataTableColumn,
} from '@/components/ui';
import {
  ArrowUpRight,
  CheckCircle2,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Shield,
  Sun,
  User,
} from 'lucide-react';

type AccountTab = 'profile' | 'memberships' | 'preferences' | 'security';

interface ProjectMembershipRow {
  id: string;
  code: string;
  title: string;
  organization: string;
  accessCode: string;
  roleOnProject: string;
  workspaceHref: string;
  progressPercent: number;
}

const ROLE_CAPABILITY_SUMMARY: Record<PreviewRole, string> = {
  super_admin:
    'Platform Governance — Full authority across feature flags, tenant organizations, RBAC policy, VR sessions, and audit logs.',
  admin:
    'Studio Operations & PM — Full operational control over commissions, canonical services, leads, quotes, invoices, approvals, and CMS.',
  editor:
    'Spatial & Visual Authoring — Manage Experience Configs, upload master/derivative assets, and publish WebXR, Virtual Tour, and VizSplat builds.',
  client:
    'Client Portal — Scoped commission viewing, 7-stage milestone tracking, deliverable downloads, sign-offs, and published XR experience launching.',
  user:
    'Production Specialist — Assigned project tasks, asset staging, time logging, and spatial workbench access.',
};

export default function AccountProfileWorkspace({
  roleOverride,
}: {
  roleOverride?: PreviewRole;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const {
    state,
    activePreviewRole,
    updateUserProfile,
    clearPreviewRole,
  } = useFrontendData();
  const { showToast } = useAppStore();

  const effectiveRole: PreviewRole = roleOverride || activePreviewRole;
  const profile = state.profiles[effectiveRole] ?? state.profiles.super_admin;

  const [activeTab, setActiveTab] = useState<AccountTab>('profile');
  const [name, setName] = useState(profile.name);
  const [title, setTitle] = useState(profile.title);
  const [organization, setOrganization] = useState(profile.organization);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [savedBanner, setSavedBanner] = useState(false);

  // Password form state (frontend-first validation)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokedSessionIds, setRevokedSessionIds] = useState<string[]>([]);

  // Synchronize form inputs cleanly whenever the active role key changes
  useEffect(() => {
    const next = state.profiles[effectiveRole];
    if (!next) return;
    setName(next.name);
    setTitle(next.title);
    setOrganization(next.organization);
    setTimezone(next.timezone);
    setSavedBanner(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRole]);

  const activeSessions = useMemo(
    () => profile.activeSessions.filter((s) => !revokedSessionIds.includes(s.id)),
    [profile.activeSessions, revokedSessionIds]
  );

  const membershipRows = useMemo<ProjectMembershipRow[]>(() => {
    const workspaceHrefFor = (projectId: string) => {
      if (effectiveRole === 'client') return `/app/client/projects/${projectId}`;
      if (effectiveRole === 'editor' || effectiveRole === 'user') {
        return `/app/builder?project=${encodeURIComponent(projectId)}`;
      }
      return `/app/admin/projects`;
    };

    const memberRoleLabel =
      effectiveRole === 'super_admin'
        ? 'Platform Owner'
        : effectiveRole === 'admin'
        ? 'Operations Lead'
        : effectiveRole === 'editor'
        ? 'Lead XR Editor'
        : effectiveRole === 'client'
        ? 'Client Reviewer'
        : 'Production Artist';

    return state.projects.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      organization: p.clientOrganization,
      accessCode: p.clientAccessCode,
      roleOnProject: memberRoleLabel,
      workspaceHref: workspaceHrefFor(p.id),
      progressPercent: p.progressPercent,
    }));
  }, [state.projects, effectiveRole]);

  const membershipColumns: Array<DataTableColumn<ProjectMembershipRow>> = [
    {
      key: 'project',
      header: 'Commission',
      render: (row) => (
        <div>
          <div className="font-semibold text-[var(--vz-text-primary)]">{row.title}</div>
          <div className="text-xs text-[var(--vz-text-secondary)]">
            <span className="font-mono text-[var(--vz-text-tertiary)]">{row.code}</span> ·{' '}
            {row.organization}
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Project Role',
      render: (row) => (
        <span className="text-xs font-medium text-[var(--vz-text-primary)]">
          {row.roleOnProject}
        </span>
      ),
    },
    {
      key: 'access',
      header: 'Access Key',
      mono: true,
      render: (row) => <span className="text-[var(--vz-accent)]">{row.accessCode}</span>,
    },
    {
      key: 'progress',
      header: 'Progress',
      align: 'right',
      mono: true,
      render: (row) => `${row.progressPercent}%`,
    },
    {
      key: 'open',
      header: 'Workspace',
      align: 'right',
      render: (row) => (
        <Link
          href={row.workspaceHref}
          className="inline-flex items-center gap-1 text-xs font-mono text-[var(--vz-accent)] hover:underline"
        >
          Open
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      ),
    },
  ];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile(effectiveRole, {
      name: name.trim() || profile.name,
      title: title.trim() || profile.title,
      organization: organization.trim() || profile.organization,
      timezone: timezone.trim() || profile.timezone,
    });
    setSavedBanner(true);
    showToast('Account profile updated across your workspace.', 'success');
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const handlePasswordUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 10) {
      showToast('Enter your current password and a new password of at least 10 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password confirmation does not match.', 'error');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    showToast('Password updated for your VizTR account session.', 'success');
  };

  const handleSignOut = async () => {
    clearPreviewRole();
    if (isSupabaseBrowserAuthReady()) {
      try {
        await createSupabaseBrowserClient().auth.signOut();
      } catch {
        // Best-effort browser session clear
      }
    }
    if (session) {
      void signOut({ callbackUrl: '/login' });
    } else {
      router.push('/login');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Unified User Workspace"
        title="Account & Profile"
        description="Manage your VizTR identity, assigned commissions, visual appearance, notifications, and active security sessions."
        meta={`${profile.roleLabel} · ${profile.email}`}
        actions={
          <Button variant="secondary" size="sm" onClick={handleSignOut}>
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </Button>
        }
      />

      <Tabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as AccountTab)}
        items={[
          { id: 'profile', label: 'Profile & Identity' },
          { id: 'memberships', label: 'Role & Memberships', count: membershipRows.length },
          { id: 'preferences', label: 'Notifications & Appearance' },
          { id: 'security', label: 'Security & Sessions', count: activeSessions.length },
        ]}
      />

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface padding="lg" className="lg:col-span-8 space-y-5">
            <SectionHeader
              title="Identity Details"
              description="Displayed on commission milestones, review annotations, and experience publish logs."
            />

            {savedBanner && (
              <div className="flex items-center gap-2 text-xs text-[var(--vz-success)] font-mono">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Profile preferences saved and synced to the workspace header.</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="acc-name"
                  label="Full Name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  id="acc-title"
                  label="Role Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="acc-org"
                  label="Organization"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
                <Input
                  id="acc-tz"
                  label="Timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--vz-border)]">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
                  <User className="w-3.5 h-3.5" />
                  {profile.email}
                </span>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          </Surface>

          <Surface padding="lg" className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-[var(--vz-radius-md)] bg-[var(--vz-accent-subtle)] border border-[var(--vz-accent)]/30 text-[var(--vz-accent)] flex items-center justify-center font-mono text-base font-bold shrink-0">
                {profile.avatarInitials}
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-semibold text-[var(--vz-text-primary)] truncate">
                  {profile.name}
                </div>
                <div className="text-xs text-[var(--vz-text-secondary)] truncate">
                  {profile.title} · {profile.organization}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--vz-border)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--vz-text-tertiary)] font-mono">Assigned Role</span>
                <span className="font-mono font-semibold text-[var(--vz-accent)]">
                  {profile.roleLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--vz-text-tertiary)] font-mono">Default Workspace</span>
                <Link
                  href={profile.defaultDashboardRoute}
                  className="font-mono text-[var(--vz-text-primary)] hover:text-[var(--vz-accent)] hover:underline"
                >
                  {profile.defaultDashboardRoute}
                </Link>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--vz-text-tertiary)] font-mono">2FA Protection</span>
                <StatusLabel
                  tone={profile.twoFactorEnabled ? 'success' : 'warning'}
                  label={profile.twoFactorEnabled ? 'Enabled' : 'Recommended'}
                />
              </div>
            </div>

            <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed pt-2 border-t border-[var(--vz-border)]">
              {ROLE_CAPABILITY_SUMMARY[effectiveRole]}
            </p>
          </Surface>
        </div>
      )}

      {activeTab === 'memberships' && (
        <div className="space-y-4">
          <SectionHeader
            title="Active Project Memberships"
            description="Every VizTR project enforces isolated role permissions across Studio deliverables and XR World experiences."
          />
          <DataTable
            columns={membershipColumns}
            rows={membershipRows}
            rowKey={(row) => row.id}
            emptyTitle="No project memberships"
            emptyDescription="Commissions assigned to your organization will appear here."
          />
        </div>
      )}

      {activeTab === 'preferences' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface padding="lg" className="lg:col-span-7 space-y-4">
            <SectionHeader
              title="Notification Preferences"
              description="Control which Studio production milestones and XR World publish events notify your account."
            />
            <div className="divide-y divide-[var(--vz-border)]">
              {(
                [
                  [
                    'clientApprovals',
                    'Client Approvals & Revision Notes',
                    'Alert when deliverables or spatial builds are approved or revised.',
                  ],
                  [
                    'publishAlerts',
                    'Experience Publish Snapshots',
                    'Notify when a WebXR, WebAR, Virtual Tour, or VizSplat build is promoted.',
                  ],
                  [
                    'weeklyDigest',
                    'Weekly Commission Summary',
                    'Digest of active milestones, upcoming meetings, and pending sign-offs.',
                  ],
                  [
                    'securityNotices',
                    'Security & Access Code Activity',
                    'Notify on new device sign-ins or client portal access code lookups.',
                  ],
                ] as const
              ).map(([key, label, desc]) => {
                const enabled = profile.notifications[key];
                return (
                  <div key={key} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-[var(--vz-text-primary)]">
                        {label}
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)]">{desc}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={enabled ? 'primary' : 'secondary'}
                      onClick={() => {
                        updateUserProfile(effectiveRole, {
                          notifications: {
                            ...profile.notifications,
                            [key]: !enabled,
                          },
                        });
                        showToast(`${label} ${enabled ? 'muted' : 'enabled'}.`, 'info');
                      }}
                    >
                      {enabled ? 'Enabled' : 'Muted'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Surface>

          <Surface padding="lg" className="lg:col-span-5 space-y-4">
            <SectionHeader
              title="Visual Theme"
              description="Switch between VizTR’s Obsidian Spatial Dark and Architectural Minimal Warm Ivory themes."
            />
            <div className="space-y-2.5">
              {(
                [
                  {
                    value: 'dark' as const,
                    label: 'Obsidian Spatial (Dark)',
                    detail: 'Deep obsidian canvas calibrated for 3D & render review',
                    icon: Moon,
                  },
                  {
                    value: 'light' as const,
                    label: 'Architectural Minimal (Light)',
                    detail: 'Warm ivory studio surface for daylight specifications',
                    icon: Sun,
                  },
                  {
                    value: 'system' as const,
                    label: 'Match System Preference',
                    detail: `Currently resolved to ${resolvedTheme === 'dark' ? 'Dark' : 'Light'}`,
                    icon: Monitor,
                  },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setTheme(option.value);
                      showToast(`Theme switched to ${option.label}.`, 'info');
                    }}
                    className={`w-full p-3.5 rounded-[var(--vz-radius-md)] border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)]'
                        : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-border-strong)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                        {option.label}
                      </div>
                      <div className="text-[11px] text-[var(--vz-text-secondary)] mt-0.5">
                        {option.detail}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Surface>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-6">
            <Surface padding="lg" className="space-y-4">
              <SectionHeader
                title="Two-Factor Authentication"
                description="Protect commission approvals, asset downloads, and XR publishing operations."
              />
              <div className="flex items-center justify-between pt-1">
                <StatusLabel
                  tone={profile.twoFactorEnabled ? 'success' : 'warning'}
                  label={profile.twoFactorEnabled ? '2FA Enabled' : '2FA Recommended'}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const next = !profile.twoFactorEnabled;
                    updateUserProfile(effectiveRole, { twoFactorEnabled: next });
                    showToast(
                      next
                        ? 'Two-factor authentication enabled.'
                        : 'Two-factor authentication disabled.',
                      'info'
                    );
                  }}
                >
                  <Shield className="w-3.5 h-3.5" />
                  {profile.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                </Button>
              </div>
            </Surface>

            <Surface padding="lg" className="space-y-4">
              <SectionHeader
                title="Update Password"
                description="Use a minimum of 10 characters combining letters, numbers, and symbols."
              />
              <form onSubmit={handlePasswordUpdate} className="space-y-3.5">
                <Input
                  id="pw-current"
                  type="password"
                  label="Current Password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Input
                    id="pw-new"
                    type="password"
                    label="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <Input
                    id="pw-confirm"
                    type="password"
                    label="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <div className="pt-1 flex justify-end">
                  <Button type="submit" size="sm">
                    <KeyRound className="w-3.5 h-3.5" />
                    Update Password
                  </Button>
                </div>
              </form>
            </Surface>
          </div>

          <Surface padding="lg" className="lg:col-span-6 space-y-4">
            <SectionHeader
              title="Active Devices & Sessions"
              description="Review authenticated sessions and revoke any unrecognized browser or headset."
            />
            <div className="divide-y divide-[var(--vz-border)]">
              {activeSessions.map((sess) => (
                <div key={sess.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate">
                      {sess.device}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                      {sess.location} · {sess.lastActive}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <StatusLabel
                      tone={sess.current ? 'success' : 'neutral'}
                      label={sess.current ? 'Current' : 'Active'}
                    />
                    {!sess.current && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRevokedSessionIds((prev) => [...prev, sess.id]);
                          showToast(`Revoked session on ${sess.device}.`, 'info');
                        }}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        </div>
      )}
    </div>
  );
}
