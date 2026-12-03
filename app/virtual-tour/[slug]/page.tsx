import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import MatterportViewer from '@/components/tour-viewer/MatterportViewer';
import type { TourShowcasePayload } from '@/types/tour';

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadTourSafely(slug: string): Promise<TourShowcasePayload | null> {
  try {
    const safeSlug = slug.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(process.cwd(), '.data', 'tours', `${safeSlug}.json`);
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as TourShowcasePayload;
  } catch {
    return null;
  }
}

export default async function PublicVirtualTourPage({ params }: PageProps) {
  const { slug } = await params;
  const loaded = await loadTourSafely(slug);

  const initialTour: TourShowcasePayload = loaded || {
    id: slug,
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    published: true,
    scenes: [
      {
        id: '01-atrium',
        name: '01 Grand Atrium',
        url: '/images/viztr/hero-pavilion.jpg',
        thumbnailUrl: '/images/viztr/hero-pavilion.jpg',
      },
    ],
    presenter: {
      name: 'Elena Rostova',
      title: 'VizTR Studio Showcase',
      phone: '+44 20 7946 0912',
      email: 'studio@viztr.com',
    },
    floorRings: [],
    mattertags: [],
    measurements: [],
    updatedAt: new Date().toISOString(),
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      <MatterportViewer slug={slug} initialTour={initialTour} />
    </div>
  );
}
