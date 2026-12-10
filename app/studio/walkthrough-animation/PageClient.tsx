'use client';

import React from 'react';
import { STUDIO_SERVICES } from '@/data/viztr-catalog';
import { portfolioProjects } from '@/data/portfolio';
import ServiceDetailTemplate from '@/components/sections/ServiceDetailTemplate';
import type { CinemaTrack } from '@/components/media/AdaptiveCinemaPlayer';

const WALKTHROUGH_CINEMA_TRACKS: CinemaTrack[] = [
  {
    id: 'wt-01',
    category: 'Architectural Walkthroughs',
    title: 'Continuous Limestone Atrium Walkthrough',
    subtitle: 'Smooth eye-level movement connecting double-height living spaces to a sunlit courtyard.',
    durationLabel: '00:48',
    posterImage: '/images/viztr/studio-walkthrough.jpg',
  },
  {
    id: 'wt-02',
    category: 'Cinema Film',
    title: 'Harbor Cultural Tower 4K Launch Film',
    subtitle: 'Sweeping waterfront twilight reveal with soft interior lantern glow and evening reflections.',
    durationLabel: '01:22',
    posterImage: '/images/viztr/studio-animation.jpg',
  },
  {
    id: 'wt-03',
    category: 'Architectural Walkthroughs',
    title: 'Penthouse Salon Room-to-Room Sequence',
    subtitle: 'Fluid interior tour showcasing natural sightlines, ceiling height, and bespoke stone finishes.',
    durationLabel: '00:55',
    posterImage: '/images/viztr/studio-interior.jpg',
  },
  {
    id: 'wt-04',
    category: 'Cinema Film',
    title: 'Coastal Pavilion Day-to-Dusk Film Study',
    subtitle: 'Smooth daylight-to-evening sky progression capturing coastal serenity and warm indoor illumination.',
    durationLabel: '01:05',
    posterImage: '/images/viztr/hero-pavilion.jpg',
  },
];

export default function WalkthroughAnimationPage() {
  const service = STUDIO_SERVICES.find((s) => s.id === 'walkthrough-animation')!;
  const related = portfolioProjects
    .filter((p) => p.serviceId === 'walkthrough-animation' || p.division === 'studio')
    .slice(0, 3);

  return (
    <ServiceDetailTemplate
      service={service}
      gallery={[]}
      cinemaShowcaseTracks={WALKTHROUGH_CINEMA_TRACKS}
      cinemaSectionKicker="Visual Study Reel"
      cinemaSectionTitle="Explore Light, Movement & Room Flow"
      cinemaSectionSubtitle="Switch tracks, pause on architectural moments, adjust volume, or toggle mute right inside our cinema player."
      technicalSpecs={[
        {
          label: 'Storyboards & Timing Previews',
          detail: 'Director-led shot planning and clean white-model timing checks before final lighting begins.',
        },
        {
          label: 'Natural Eye-Level Movement',
          detail: 'Smooth, steady camera movement designed to mirror how someone actually walks through a space.',
        },
        {
          label: 'Crisp 4K Delivery Formats',
          detail: 'High-definition cinema files alongside widescreen presentation loops and vertical social clips.',
        },
        {
          label: 'Custom Ambient Sound & Titles',
          detail: 'Tailored sound design and restrained editorial typography suited for launch events.',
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
