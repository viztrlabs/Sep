import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { redirect, RedirectType } from 'next/navigation';
import MatterportViewer from '@/components/tour-viewer/MatterportViewer';
import { resolveLiveVirtualTourBySlug } from '@/lib/spatial/project-registry';
import type { TourShowcasePayload } from '@/types/tour';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string }>;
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

/**
 * Canonical Public Virtual Tour Entry (`/virtual-tour/[slug]`).
 *
 * Zero-Iframe Direct Delivery Pipeline:
 * 1. Resolves the project's currently promoted Pano2VR release and checks visibility/access code.
 * 2. If client-gated and locked, renders an Obsidian Charcoal access-code prompt.
 * 3. Otherwise verifies the target URL against allowlisted Supabase / S3 / R2 / hosting domains
 *    and issues a direct top-level redirect straight to the hosted Pano2VR `index.html`.
 */
export default async function PublicVirtualTourPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const providedCode = typeof sp?.code === 'string' ? sp.code : null;

  const livePano2Vr = await resolveLiveVirtualTourBySlug(slug, providedCode);
  if (livePano2Vr?.locked) {
    return (
      <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex items-center justify-center px-6">
        <form
          method="GET"
          action={`/virtual-tour/${encodeURIComponent(slug)}`}
          className="w-full max-w-md rounded-xl border border-[#353436] bg-[#201f20] p-6 space-y-4"
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#dbfcff]">
            Client-Only Pano2VR Tour
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-white">
              {livePano2Vr.project.title}
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              Enter your project access code to open the direct full-screen Pano2VR product page.
            </p>
          </div>
          <input
            type="password"
            name="code"
            required
            placeholder="Project access code"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#131314] border border-[#353436] text-xs font-mono text-white focus:outline-none focus:border-[#dbfcff]"
          />
          {providedCode && (
            <p className="text-xs font-mono text-rose-300">
              Invalid access code. Please verify and try again.
            </p>
          )}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold cursor-pointer hover:opacity-90"
          >
            Open Direct Pano2VR Tour
          </button>
        </form>
      </main>
    );
  }

  if (livePano2Vr?.redirectUrl) {
    redirect(livePano2Vr.redirectUrl, RedirectType.replace);
  }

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
