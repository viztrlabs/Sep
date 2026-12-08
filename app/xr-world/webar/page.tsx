'use client';

import React from 'react';
import { XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import { useAppStore } from '@/lib/store';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function WebARServicePage() {
  const service = XR_WORLD_SERVICES.find((s) => s.id === 'webar')!;
  const { openModelViewer } = useAppStore();
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'webar' || p.division === 'xr-world')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      primaryAction={{
        label: 'Launch Live WebAR Tabletop Camera',
        onClick: () => openModelViewer('', 'Architectural Pavilion — WebAR Tabletop Scale'),
      }}
      secondaryAction={{
        label: 'Explore XR Showcase',
        href: '/xr-world/showcase',
      }}
      gallery={[
        {
          image: '/images/viztr/xr-webar.jpg',
          title: 'Tabletop Conference Room Projection',
          caption: 'True-to-scale architectural massing anchored directly onto boardroom tables via mobile QR scan.',
        },
        {
          image: '/images/viztr/studio-exterior.jpg',
          title: 'On-Site 1:1 Massing Verification',
          caption: 'Surface-tracked outdoor AR preview allowing developers to inspect elevation scale on raw land.',
        },
        {
          image: '/images/viztr/xr-webxr.jpg',
          title: 'Brochure & Print Hoarding QR Activation',
          caption: 'Vector QR codes embedded in print brochures launching instant iOS QuickLook and Android AR.',
        },
      ]}
      technicalSpecs={[
        {
          label: 'Dual GLB + USDZ Pipeline',
          detail: 'Automated dual-format optimization ensuring native parity across Android WebXR AR and iOS Safari AR QuickLook.',
        },
        {
          label: 'Scale & Placement Calibration',
          detail: 'Supports both 1:100 tabletop presentation scale and true 1:1 architectural site placement with pinch-to-rotate.',
        },
        {
          label: 'Honest Desktop 3D Fallback',
          detail: 'Automatically presents an interactive 3D orbit viewer and scannable mobile QR code when opened on desktop browsers.',
        },
        {
          label: 'Print-Ready Vector QR Kit',
          detail: 'High-contrast SVG/EPS QR codes bound to live updatable VizTR experience links without reprinting brochures.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Single Scale Model WebAR (GLB + USDZ)', value: '$2,200 – $3,800' },
        { label: 'Multi-Unit Brochure QR Campaign', value: '$4,500 – $8,000' },
        { label: 'Print Vector QR Generator & Hosting', value: 'Included' },
        { label: 'Standard Production Schedule', value: service.turnaround },
      ]}
      relatedProjects={related}
    />
  );
}