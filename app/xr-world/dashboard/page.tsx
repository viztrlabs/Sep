'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import UniversalSpatialDashboard from '@/components/spatial/UniversalSpatialDashboard';
import { parseSpatialServiceAlias } from '@/lib/xr/universal-state';

function DashboardInner() {
  const sp = useSearchParams();
  const project = sp.get('project') || 'nordic-pavilion-webxr';
  const initialService = parseSpatialServiceAlias(sp.get('service')) || 'WEBXR';

  const title = project
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return (
    <UniversalSpatialDashboard
      projectTitle={title}
      projectSlug={project}
      initialService={initialService}
      fleetMode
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
