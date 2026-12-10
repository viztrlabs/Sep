'use client';

import React from 'react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function VirtualTourServicePage() {
  const service = XR_WORLD_SERVICES.find((s) => s.id === 'virtual-tour')!;
  const { openPanorama } = useAppStore();
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'virtual-tour' || p.division === 'xr-world')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      primaryAction={{
        label: 'Launch Live 360° Tour',
        onClick: () => openPanorama('/images/viztr/xr-virtual-tour.jpg', '360° Architectural Virtual Tour'),
      }}
      secondaryAction={{
        label: 'Open Tour Studio',
        href: '/xr-world/virtual-tour/tour-builder',
      }}
      gallery={[
        {
          image: '/images/viztr/xr-virtual-tour.jpg',
          title: '16K Multi-Resolution Spherical Suite',
          caption: 'Marzipano tiled pyramid streaming delivering crisp marble veining and recessed luminaire detail at any zoom.',
        },
        {
          image: '/images/viztr/studio-interior.jpg',
          title: 'Interactive Hotspot & Finish Inspection',
          caption: 'Clickable room transitions, custom architectural callouts, and synchronized 2D floorplan radar.',
        },
        {
          image: '/images/viztr/hero-pavilion.jpg',
          title: 'Day & Twilight Panorama Comparison',
          caption: 'Seamless lighting state switching across exterior terraces, double-height salons, and master suites.',
        },
      ]}
      technicalSpecs={[
        {
          label: 'Marzipano & Pano2VR Multi-Resolution Tiles',
          detail: 'Adaptive 8K–16K tiled equirectangular pyramids streaming smoothly on mobile cellular connections.',
        },
        {
          label: 'Synchronized 2D Floorplan Radar',
          detail: 'Interactive architectural floorplan overlay tracking live camera field-of-view and instant room jumps.',
        },
        {
          label: 'Custom Navigation & Material Hotspots',
          detail: 'Directional spatial arrows, finish specifications, embedded photography, and multilingual audio guides.',
        },
        {
          label: 'White-Label Embed & Kiosk Packaging',
          detail: 'Deploy via branded URL, responsive website iframe embed, QR code, or offline sales gallery package.',
        },
      ]}
      budgetGuidelines={[
        { label: '3-Node Core Tour (Living, Master, Terrace)', value: '$2,400 – $3,800' },
        { label: 'Full Villa / Penthouse (8–12 Nodes)', value: '$5,500 – $9,500' },
        { label: 'Interactive 2D Floorplan Overlay', value: 'Included' },
        { label: 'Standard Production Schedule', value: service.turnaround },
      ]}
      relatedProjects={related}
    />
  );
}
