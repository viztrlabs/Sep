'use client';

import React from 'react';
import { STUDIO_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';

export default function WalkthroughAnimationPage() {
  const service = STUDIO_SERVICES.find((s) => s.id === 'walkthrough-animation')!;
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'walkthrough-animation' || p.division === 'studio')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      disciplineTabs={[
        {
          id: 'walkthrough',
          label: 'Architectural Walkthrough',
          summary:
            'Continuous human eye-level camera choreography guiding buyers smoothly from foyer to terrace with calibrated exposure continuity.',
        },
        {
          id: 'animation',
          label: 'Cinema Animation',
          summary:
            'Storyboarded 4K 60fps architectural films with sweeping aerial reveals, time-of-day transitions, cinema grading, and custom sound design.',
        },
      ]}
      gallery={[
        {
          image: '/images/viztr/studio-walkthrough.jpg',
          title: 'Continuous Limestone Atrium Walkthrough',
          caption: 'Steadicam eye-level glide connecting double-height living spaces to a sunlit maple courtyard.',
          discipline: 'walkthrough',
        },
        {
          image: '/images/viztr/studio-interior.jpg',
          title: 'Penthouse Salon Room-to-Room Sequence',
          caption: 'Fluid interior circulation revealing sightlines, ceiling volume, and bespoke material transitions.',
          discipline: 'walkthrough',
        },
        {
          image: '/images/viztr/studio-exterior.jpg',
          title: 'Approach & Arrival Threshold Motion',
          caption: 'Natural human-scale entry progression framing architectural massing and courtyard reflections.',
          discipline: 'walkthrough',
        },
        {
          image: '/images/viztr/studio-animation.jpg',
          title: 'Harbor Cultural Tower 4K Launch Film',
          caption: 'Sweeping aerial twilight reveal with animated harbor water physics and lantern facade illumination.',
          discipline: 'animation',
        },
        {
          image: '/images/viztr/hero-pavilion.jpg',
          title: 'Coastal Pavilion Day-to-Dusk Film Study',
          caption: 'Dynamic time-of-day sky progression transitioning seamlessly from crisp daylight to Nordic blue hour.',
          discipline: 'animation',
        },
        {
          image: '/images/viztr/xr-webxr.jpg',
          title: 'Masterplan Flyover & Investor Reel',
          caption: 'Cinematic aerial choreography with ACES color grading, motion graphics, and spatial soundscape.',
          discipline: 'animation',
        },
      ]}
      technicalSpecs={[
        {
          label: 'Storyboarding & Greyscale Animatics',
          detail: 'Director-led shot list, pacing preview, and clay timing approval before final lighting and frame rendering.',
        },
        {
          label: 'Eye-Level Steadicam Choreography',
          detail: 'True human-scale lens physics and smooth exposure transitions across adjacent interior and exterior zones.',
        },
        {
          label: '4K 60fps Cinema Mastering',
          detail: 'ACES color-graded ProRes & H.265 masters plus 16:9 presentation loops and 9:16 social cutdowns.',
        },
        {
          label: 'Soundscape & Motion Titles',
          detail: 'Bespoke acoustic ambience, subtle architectural score, and restrained editorial title overlays.',
        },
      ]}
      budgetGuidelines={[
        { label: 'Continuous Architectural Walkthrough (45–60s)', value: 'From $4,500' },
        { label: 'Flagship 4K Launch Film (60–90s)', value: '$8,500 – $15,000' },
        { label: 'Masterplan Film + Social Cutdowns (120s+)', value: '$16,000 – $28,000' },
        { label: 'Standard Production Schedule', value: '2–4 Weeks' },
      ]}
      relatedProjects={related}
    />
  );
}
