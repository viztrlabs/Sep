import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminMediaRoute() {
  return (
    <AdminModuleShell
      title="Centralized Media & Spatial Asset Manager"
      description="Browse, search, upload, and copy URLs for 8K stills, walkthrough videos, 3D models, and Gaussian Splats."
      cmsTab="media"
    />
  );
}
