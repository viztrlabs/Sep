'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowUpRight, Compass, Maximize2, X } from 'lucide-react';
import { portfolioProjects } from '@/data/portfolio';

export default function StillRendersProjectPage({
  resolvedParams,
}: {
  resolvedParams: { slug: string };
}) {
  const { slug } = resolvedParams;
  const project =
    portfolioProjects.find((p) => p.id.toLowerCase() === slug.toLowerCase()) ||
    portfolioProjects.find((p) => p.division === 'studio') ||
    portfolioProjects[0];

  const images =
    project?.galleryImages && project.galleryImages.length > 0
      ? project.galleryImages
      : ['/images/viztr/studio-exterior.jpg', '/images/viztr/studio-interior.jpg'];

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  return (
    <main className="min-h-screen bg-[#131314] text-[#e5e2e3] flex flex-col">
      <header className="px-5 sm:px-8 py-4 border-b border-[#353436] bg-[#201f20] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/studio/still-renders"
            className="p-2 rounded-lg bg-[#131314] border border-[#353436] text-[#A1A1AA] hover:text-white"
            title="All Still Renders"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#dbfcff] uppercase tracking-wider">
              VizTR Studio · Architectural Still Renders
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
            Launch Direct Pano2VR Tour
          </Link>
          <Link
            href="/request-quote"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#dbfcff] text-[#131314] text-xs font-mono font-bold hover:opacity-90"
          >
            Commission Similar Set
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <section className="max-w-7xl w-full mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#353436]">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-mono text-[#A1A1AA]">
              {project?.location} · {project?.year} · {images.length} High-Resolution Plates
            </div>
            <p className="text-sm text-[#e5e2e3] leading-relaxed">
              {project?.shortDescription ||
                'High-resolution architectural exterior and interior still photography plates calibrated for print and digital launch.'}
            </p>
          </div>
          <div className="text-xs font-mono text-[#dbfcff] tabular-nums">
            Canonical Route: /studio/still-renders/{slug}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {images.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#353436] hover:border-[#dbfcff] bg-[#201f20] text-left cursor-pointer"
            >
              <Image
                src={src}
                alt={`${project?.title || slug} Plate ${idx + 1}`}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                referrerPolicy="no-referrer"
                className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-center justify-between">
                <span className="text-xs font-mono text-white">
                  Plate 0{idx + 1} · Full Resolution
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-black/60 border border-white/15 text-[10px] font-mono text-[#dbfcff]">
                  <Maximize2 className="w-3 h-3" />
                  Inspect
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4 sm:p-6"
          onClick={() => setLightboxIdx(null)}
        >
          <div className="flex items-center justify-between pb-3">
            <span className="text-xs font-mono text-[#dbfcff]">
              {project?.title || slug} · Plate 0{lightboxIdx + 1} / 0{images.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="p-2 rounded-lg bg-[#201f20] border border-[#353436] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div
            className="relative flex-1 w-full rounded-xl overflow-hidden border border-[#353436]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={images[lightboxIdx]}
              alt={`Plate ${lightboxIdx + 1}`}
              fill
              sizes="100vw"
              referrerPolicy="no-referrer"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
}
