'use client';

import React from 'react';
import RoleLayout from '@/app/app/RoleLayout';
import AccountProfileWorkspace from '@/components/account/AccountProfileWorkspace';

export default function ClientProfilePage() {
  return (
    <RoleLayout role="client">
      <AccountProfileWorkspace roleOverride="client" />
    </RoleLayout>
  );
}
