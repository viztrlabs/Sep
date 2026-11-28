'use client';

import React from 'react';
import SolutionDetailTemplate from '@/components/sections/SolutionDetailTemplate';
import { getSolutionById } from '@/data/solutions-catalog';

export default function DevelopersSolutionPage() {
  return <SolutionDetailTemplate solution={getSolutionById('developers')} />;
}
