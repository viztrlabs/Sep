import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminBlogRoute() {
  return (
    <AdminModuleShell
      title="Blog & Editorial Dispatch"
      description="Author articles, assign featured imagery and category tags, schedule publication, and manage reading-time metadata."
      cmsTab="blog"
    />
  );
}
