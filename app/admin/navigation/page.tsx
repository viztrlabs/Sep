import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminNavigationRoute() {
  return (
    <AdminModuleShell
      title="Navigation & Menu Editor"
      description="Manage header and footer navigation ordering, custom link targets, external flags, and dropdown visibility."
      cmsTab="navigation"
    />
  );
}
