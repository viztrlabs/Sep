'use client';

import React from 'react';
import SolutionDetailTemplate from '@/components/sections/SolutionDetailTemplate';
import { getSolutionById } from '@/data/solutions-catalog';

export default function ArchitectsSolutionPage() {
  return <SolutionDetailTemplate solution={getSolutionById('architects')} />;
}
