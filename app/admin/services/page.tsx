import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminServicesRoute() {
  return (
    <AdminModuleShell
      title="Studio & Spatial Services Manager"
      description="Manage VizTR Studio and XR World service titles, deliverables, turnaround SLAs, and executive summaries."
      cmsTab="services"
    />
  );
}
