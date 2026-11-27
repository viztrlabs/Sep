'use client';

import React from 'react';
import { STUDIO_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function StillRendersPage() {
  const service = STUDIO_SERVICES.find((s) => s.id === 'still-renders')!;
  const related = portfolioProjects.filter((p) => p.serviceId === 'still-renders').slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      disciplineTabs={[
        {
          id: 'exterior',
          label: 'Exterior Renders',
          summary:
            'Monumental architectural elevations, true-to-location geographic sun studies, botanical landscaping, and verified drone photomontages.',
        },
        {
          id: 'interior',
          label: 'Interior Renders',
          summary:
            'Tactile material fidelity, physically measured IES lighting, bespoke millwork, and curated FF&E staging for residences and hospitality.',
        },
      ]}
      gallery={[
        {
          image: '/images/viztr/hero-pavilion.jpg',
          title: 'Nordic Cliffside Pavilion at Blue Hour',
          caption: 'Board-formed concrete facade balanced against warm interior radiance and twilight coastal reflections.',
          discipline: 'exterior',
        },
        {
          image: '/images/viztr/studio-exterior.jpg',
          title: 'Cantilevered Coastal Limestone Residence',
          caption: 'Late-afternoon geographic sun path, split-face stone masonry, and botanical coastal pine context.',
          discipline: 'exterior',
        },
        {
          image: '/images/viztr/studio-animation.jpg',
          title: 'Waterfront Cultural Tower Dusk Elevation',
          caption: 'Urban glass facade reflections, promenade lighting continuity, and calibrated atmospheric depth.',
          discipline: 'exterior',
        },
        {
          image: '/images/viztr/studio-interior.jpg',
          title: 'Double-Height Travertine Penthouse Salon',
          caption: 'Fluted natural stone, walnut millwork, custom bouclé upholstery, and low-angle golden hour shadows.',
          discipline: 'interior',
        },
        {
          image: '/images/viztr/studio-walkthrough.jpg',
          title: 'Limestone Atrium & Courtyard Transition',
          caption: 'Louvered skylight illumination across cantilevered timber-and-steel circulation and indoor garden views.',
          discipline: 'interior',
        },
        {
          image: '/images/viztr/xr-virtual-tour.jpg',
          title: 'Vaulted Limestone Hospitality Suite',
          caption: 'Recessed architectural plaster vaults calibrated with warm indirect linear IES cove fixtures.',
          discipline: 'interior',
        },
      ]}
      technicalSpecs={[
        {
          label: 'Exterior Sun & Site Accuracy',
          detail: 'True latitude/longitude solar path, atmospheric scattering, and verified drone backplate photomontage.',
        },
        {
          label: 'Interior Material & Lighting Craft',
          detail: 'Measured PBR surface shaders, custom FF&E modeling, and manufacturer IES photometric profiles.',
        },
        {
          label: 'Master Resolution & Color Pipeline',
          detail: 'Up to 8K UHD (7680 × 4320) 16-bit ACES color-managed masters ready for billboards, press, and monographs.',
        },
        {
          label: 'Variant & Revision Workflow',
          detail: 'Daylight, golden hour, and twilight editions plus finish swaps tracked cleanly inside your Client Workspace.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Single Hero Exterior or Interior Still', value: 'From $1,200' },
        { label: 'Exterior + Interior Package (4–6 Stills)', value: '$4,500 – $7,800' },
        { label: 'Full Development Suite (8–12 Stills)', value: '$9,000 – $16,500' },
        { label: 'Standard Delivery Turnaround', value: '4–8 Business Days' },
      ]}
      relatedProjects={related}
    />
  );
}
