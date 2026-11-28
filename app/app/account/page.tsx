'use client';

import React from 'react';
import RoleLayout from '@/app/app/RoleLayout';
import AccountProfileWorkspace from '@/components/account/AccountProfileWorkspace';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { mapPreviewRoleToRbac } from '@/lib/frontend/preview-session';

export default function UnifiedAccountPage() {
  const { activePreviewRole } = useFrontendData();

  return (
    <RoleLayout role={mapPreviewRoleToRbac(activePreviewRole)}>
      <AccountProfileWorkspace />
    </RoleLayout>
  );
}
