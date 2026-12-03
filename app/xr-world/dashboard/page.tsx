'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import UniversalSpatialDashboard, {
  type SpatialServiceType,
} from '@/components/spatial/UniversalSpatialDashboard';

const VALID_SERVICES: SpatialServiceType[] = ['WEBXR', 'AR', 'VR', 'TOUR', 'SPLAT'];

function DashboardInner() {
  const sp = useSearchParams();
  const project = sp.get('project') || 'azure-horizon-residence-ar';
  const rawService = (sp.get('service') || 'AR').toUpperCase() as SpatialServiceType;
  const initialService = VALID_SERVICES.includes(rawService) ? rawService : 'AR';

  const title = project
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return (
    <UniversalSpatialDashboard
      projectTitle={title}
      projectSlug={project}
      initialService={initialService}
      models={{
        panoramaTourSlug: 'obsidian-pavilion-tour',
      }}
    />
  );
}

export default function XRWorldDashboardPage() {
  return (
    <Suspense fallback={<div className="w-screen h-screen bg-[#07090e]" />}>
      <DashboardInner />
    </Suspense>
  );
}
