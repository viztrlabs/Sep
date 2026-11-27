'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import XRPublishWorkbench from '@/components/creator/XRPublishWorkbench';
import { normalizeXRServiceSlug } from '@/lib/xr/service-viewers';

function PublishWorkbenchContent() {
  const searchParams = useSearchParams();
  const serviceParam = searchParams.get('service');
  const initialService = serviceParam ? normalizeXRServiceSlug(serviceParam) : 'webxr';
  return <XRPublishWorkbench initialService={initialService} />;
}

export default function CreatorPublishPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F3F0E9] dark:bg-[#101316] flex items-center justify-center text-xs font-mono text-neutral-500">
          Loading XR Publishing Workbench…
        </main>
      }
    >
      <PublishWorkbenchContent />
    </Suspense>
  );
}
