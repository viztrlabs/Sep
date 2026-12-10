import { Suspense } from 'react';
import PageClient from './PageClient';

export default async function Page({
  params,
}: {
  params: Promise<{ accessCode: string }>;
}) {
  const resolvedParams = await params;
  return (
    <Suspense fallback={null}>
      <PageClient resolvedParams={resolvedParams} />
    </Suspense>
  );
}
