import AdminModuleShell from '@/components/admin/AdminModuleShell';

export default function AdminCustomizerRoute() {
  return (
    <AdminModuleShell
      title="Visual Site Editor & Design Customizer"
      description="Reorder homepage sections, toggle visibility, customize obsidian/accent palette tokens, and edit content in real time."
      cmsTab="theme-layout"
      showLiveEditorToggle
    />
  );
}
