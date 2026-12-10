'use client';

import React from 'react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function WebXRServicePage() {
  const service = XR_WORLD_SERVICES.find((s) => s.id === 'webxr')!;
  const { openModelViewer } = useAppStore();
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'webxr' || p.division === 'xr-world')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      primaryAction={{
        label: 'Launch Interactive WebXR Viewer',
        onClick: () => openModelViewer('', 'Architectural Pavilion — WebXR Spatial Model'),
      }}
      secondaryAction={{
        label: 'Explore XR Showcase',
        href: '/xr-world/showcase',
      }}
      gallery={[
        {
          image: '/images/viztr/xr-webxr.jpg',
          title: 'Browser-Native Architectural Pavilion',
          caption: '60fps PlayCanvas WebGL2 scene with baked global illumination, camera bookmarks, and material swaps.',
        },
        {
          image: '/images/viztr/hero-pavilion.jpg',
          title: 'Coastal Concrete Residence Day-to-Dusk',
          caption: 'Real-time sun trajectory slider and interactive glass facade reflection studies in standard browsers.',
        },
        {
          image: '/images/viztr/studio-interior.jpg',
          title: 'Penthouse Interior Material Configurator',
          caption: 'Live travertine, walnut millwork, and acoustic plaster finish switching with zero app download.',
        },
      ]}
      technicalSpecs={[
        {
          label: 'PlayCanvas WebGL2 / WebXR Runtime',
          detail: 'Draco-compressed GLB geometry with baked lightmaps loading in under 2 seconds across desktop and mobile.',
        },
        {
          label: 'Interactive Controls & Bookmarks',
          detail: 'Guided camera presets, floor selector, hotspot annotations, and real-time material/finish switching.',
        },
        {
          label: 'Graceful Multi-Device Fallback',
          detail: 'Automatically transitions from immersive WebXR mode on headsets to responsive orbit and touch controls on phones.',
        },
        {
          label: 'Branded Experience Publishing',
          detail: 'Delivered via versioned /experience/[slug] URLs with print-ready QR codes and engagement analytics.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Single Villa / Penthouse WebXR Model', value: '$2,800 – $4,500' },
        { label: 'Tower / Masterplan Configurator', value: '$6,000 – $12,000' },
        { label: '12 Months Global CDN Hosting', value: 'Included' },
        { label: 'Standard Production Schedule', value: service.turnaround },
      ]}
      relatedProjects={related}
    />
  );
}
