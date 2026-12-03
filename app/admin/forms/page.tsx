import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminFormsRoute() {
  return (
    <AdminModuleShell
      title="Forms, Inquiries & Notification Workflows"
      description="Configure admin notification emails, branded user confirmation receipts, approval workflows, and webhook sync."
      cmsTab="forms"
    />
  );
}
