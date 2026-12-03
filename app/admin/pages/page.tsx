import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminPagesRoute() {
  return (
    <AdminModuleShell
      title="Dynamic Pages & SEO Manager"
      description="Create, edit, draft, publish, and configure metadata, OpenGraph, and canonical slugs across public VizTR routes."
      cmsTab="pages"
    />
  );
}
