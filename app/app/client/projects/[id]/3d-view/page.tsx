import { ClientProjectWorkspace } from '@/components/workspace/ClientSectionView';

export default async function ClientProject3DViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientProjectWorkspace projectId={id} tab="3d-view" />;
}
