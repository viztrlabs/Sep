'use client';

import React from 'react';
import RoleLayout from '@/app/app/RoleLayout';
import GoogleWorkspaceHub from '@/components/workspace/GoogleWorkspaceHub';

export default function AdminWorkspaceIntegrationsPage() {
  return (
    <RoleLayout role="admin">
      <GoogleWorkspaceHub />
    </RoleLayout>
  );
}
