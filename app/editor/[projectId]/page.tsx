import { Suspense } from 'react';
import PageClient from './PageClient';

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const resolvedParams = await params;
  return (
    <Suspense fallback={null}>
      <PageClient resolvedParams={resolvedParams} />
    </Suspense>
  );
}
