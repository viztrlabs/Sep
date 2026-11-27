import { ClientProjectWorkspace } from '@/components/workspace/ClientSectionView';

export default async function ClientProjectWebXRPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientProjectWorkspace projectId={id} tab="webxr" />;
}
