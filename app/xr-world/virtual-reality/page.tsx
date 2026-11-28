'use client';

import React from 'react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function VRServicePage() {
  const service = XR_WORLD_SERVICES.find((s) => s.id === 'virtual-reality')!;
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'virtual-reality' || p.division === 'xr-world')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      primaryAction={{
        label: 'Launch VR Experience',
        href: '/xr/view?mode=vr',
      }}
      secondaryAction={{
        label: 'Explore XR Showcase',
        href: '/xr-world/showcase',
      }}
      gallery={[
        {
          image: '/images/viztr/xr-vr.jpg',
          title: 'Headset-Calibrated 1:1 Residence Walkthrough',
          caption: 'Stereoscopic 90fps baked global illumination engineered for Meta Quest 3 and Apple Vision Pro.',
        },
        {
          image: '/images/viztr/studio-walkthrough.jpg',
          title: 'Multi-Room Teleportation Choreography',
          caption: 'Comfort-tuned curved teleport arcs and curated spawn nodes across double-height living spaces.',
        },
        {
          image: '/images/viztr/studio-animation.jpg',
          title: 'Sales Lounge Synchronized VR Review',
          caption: 'Zero-sideloading headset browser delivery paired with live guided desktop fallback screens.',
        },
      ]}
      technicalSpecs={[
        {
          label: 'Meta Quest 3 & Apple Vision Pro Parity',
          detail: 'Browser-native WebXR VR delivery requiring zero app store approvals or manual headset sideloading.',
        },
        {
          label: 'Stereoscopic 72–90 FPS Comfort Pipeline',
          detail: 'Baked architectural lightmaps, instanced foliage, and calibrated locomotion preventing motion fatigue.',
        },
        {
          label: 'Curated Spawn Points & Floorplan HUD',
          detail: 'Jump directly between foyer, penthouse terrace, and exterior viewpoint with optional laser-pointer annotations.',
        },
        {
          label: 'Automatic Guided Desktop Fallback',
          detail: 'Opens smoothly as a keyboard-and-mouse 3D walkthrough whenever viewed outside a VR headset.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Standalone VR Residence (WebXR)', value: '$4,800 – $7,500' },
        { label: 'Sales Center Multi-Room VR Suite', value: '$9,000 – $18,000' },
        { label: 'Headset Browser Calibration & QR Launch', value: 'Included' },
        { label: 'Standard Production Schedule', value: service.turnaround },
      ]}
      relatedProjects={related}
    />
  );
}
