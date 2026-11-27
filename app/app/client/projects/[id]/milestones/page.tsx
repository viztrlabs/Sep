import { ClientProjectWorkspace } from '@/components/workspace/ClientSectionView';

export default async function ClientProjectMilestonesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientProjectWorkspace projectId={id} tab="milestones" />;
}
