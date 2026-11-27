import { ClientProjectWorkspace } from '@/components/workspace/ClientSectionView';

export default async function ClientProjectFilesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientProjectWorkspace projectId={id} tab="files" />;
}
