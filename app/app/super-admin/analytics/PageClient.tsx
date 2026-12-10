'use client';

import RoleLayout from '@/app/app/RoleLayout';
import SuperAdminGA4Dashboard from '@/components/admin/SuperAdminGA4Dashboard';

export default function SuperAdminAnalyticsGA4Page() {
  return (
    <RoleLayout role="super_admin">
      <SuperAdminGA4Dashboard />
    </RoleLayout>
  );
}