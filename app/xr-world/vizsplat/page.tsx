'use client';

import React from 'react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function VizSplatServicePage() {
  const service = XR_WORLD_SERVICES.find((s) => s.id === 'vizsplat')!;
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'vizsplat' || p.division === 'xr-world')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      primaryAction={{
        label: 'Explore Live Splat Showcase',
        href: '/xr-world/splat-showcase',
      }}
      secondaryAction={{
        label: 'Open SuperSplat Studio',
        href: '/creator/supersplat',
      }}
      gallery={[
        {
          image: '/images/viztr/xr-vizsplat.jpg',
          title: 'Photorealistic 3D Gaussian Splat Capture',
          caption: 'Real-world architectural surfaces, glass reflections, and organic landscaping streamed at 60fps.',
        },
        {
          image: '/images/viztr/studio-exterior.jpg',
          title: 'Heritage Facade & Site Context Twin',
          caption: 'Drone and ground photogrammetry reconstructed into an aligned, cleaned .sog/.splat scene.',
        },
        {
          image: '/images/viztr/studio-walkthrough.jpg',
          title: 'Guided Showroom Orbital Bookmarks',
          caption: 'Curated camera paths authored in VizTR SuperSplat Studio and published to lightweight public URLs.',
        },
      ]}
      technicalSpecs={[
        {
          label: 'SuperSplat Authoring & Cleanup',
          detail: 'Dedicated internal SuperSplat studio for floater removal, bounding-box cropping, floor alignment, and compression.',
        },
        {
          label: 'WebGPU & WebGL2 Progressive Playback',
          detail: 'Compressed .sog and .splat streams delivering 60fps orbital inspection on desktop and modern mobile browsers.',
        },
        {
          label: 'Specular & Organic Material Fidelity',
          detail: 'Captures glass reflections, water surfaces, stone masonry, and dense foliage beyond traditional photogrammetry meshes.',
        },
        {
          label: 'Strict Viewer / Editor Separation',
          detail: 'Public clients receive a clean branded viewer with camera bookmarks, keeping authoring controls strictly internal.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Single Interior / Showroom Capture', value: '$2,500 – $4,200' },
        { label: 'Exterior + Site Context Twin (Drone + Ground)', value: '$5,000 – $9,500' },
        { label: 'SuperSplat Compression & Branded Viewer URL', value: 'Included' },
        { label: 'Standard Production Schedule', value: service.turnaround },
      ]}
      relatedProjects={related}
    />
  );
}
