'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Compass, Film } from 'lucide-react';
import { portfolioProjects } from '@/data/portfolio';

export default function WalkthroughProjectCinemaPage({
  resolvedParams,
}: {
  resolvedParams: { slug: string };
}) {
  const { slug } = resolvedParams;
  const project =
    portfolioProjects.find((p) => p.id.toLowerCase() === slug.toLowerCase()) ||
    portfolioProjects.find((p) => p.division === 'studio') ||
    portfolioProjects[0];

  return (
    <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col">
      <header className="px-5 sm:px-8 py-4 border-b border-[#353436] bg-[#201f20] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/studio/walkthrough-animation"
            className="p-2 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white"
            title="All Architectural Walkthroughs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#dbfcff] uppercase tracking-wider flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5" />
              <span>VizTR Studio · Architectural Walkthrough Cinema</span>
            </div>
            <h1 className="text-lg sm:text-xl font-display font-bold text-white truncate">
              {project?.title || slug}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/virtual-tour/${encodeURIComponent(slug)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#dbfcff] text-xs font-mono text-[#e5e2e3]"
          >
            <Compass className="w-3.5 h-3.5 text-[#dbfcff]" />
            Open Direct Pano2VR Tour
          </Link>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90"
          >
            Commission Film
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <section className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-6xl space-y-5">
          <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#353436] bg-black shadow-2xl">
            <iframe
              src="https://www.youtube-nocookie.com/embed/p7Dk96h7irM?rel=0&modestbranding=1&playsinline=1"
              title={`${project?.title || slug} Architectural Walkthrough`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#353436] text-xs font-mono text-[#A1A1AA]">
            <span>
              {project?.location || 'Architectural Feature'} · 4K 60fps Cinema Grade ·{' '}
              {project?.year || '2026'}
            </span>
            <span className="text-[#dbfcff]">
              Canonical Route: /studio/walkthrough-animation/{slug}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
