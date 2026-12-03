'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { ArrowUpRight, Box, QrCode, Image as ImageIcon } from 'lucide-react';
import type { PortfolioProject } from '@/data/portfolio';
import type { SpatialQRTarget } from '@/components/landing/SpatialQRPopover';

const ArchitecturalSpatialCanvas = dynamic(
  () => import('@/components/landing/ArchitecturalSpatialCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#0E1318] flex flex-col items-center justify-center gap-2 text-xs font-mono text-[#929BA4]">
        <Box className="w-5 h-5 text-[#63D7E8]" />
        <span>Loading lightweight 3D orbit viewer…</span>
      </div>
    ),
  }
);

interface FeaturedSpatialShowcaseCardProps {
  project: PortfolioProject;
  experiencePath: string;
  onOpenQR: (target: SpatialQRTarget) => void;
}

export default function FeaturedSpatialShowcaseCard({
  project,
  experiencePath,
  onOpenQR,
}: FeaturedSpatialShowcaseCardProps) {
  const [live3DActive, setLive3DActive] = useState(false);

  return (
    <article className="md:col-span-2 rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Interactive Visual / Embedded 3D Canvas */}
      <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[380px] bg-[#101316] overflow-hidden">
        {live3DActive ? (
          <ArchitecturalSpatialCanvas
            compact
            initialMode="golden"
            fallbackImage={project.featuredImage}
            title={`${project.title} · Inline 3D Orbit`}
          />
        ) : (
          <>
            <Image
              src={project.featuredImage}
              alt={project.title}
              fill
              sizes="(max-width: 1024px) 100vw, 55vw"
              referrerPolicy="no-referrer"
              className="object-cover object-center"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#101316]/90 via-[#101316]/25 to-transparent"
              aria-hidden="true"
            />

            {/* Primary Trigger to Spawn Lightweight 3D Orbit Directly Inside Card */}
            <div className="absolute bottom-4 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLive3DActive(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#63D7E8] hover:bg-[#83E3F1] text-[#101316] font-display font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Box className="w-4 h-4" />
                <span>Launch Live 3D Orbit</span>
              </button>

              <span className="px-2.5 py-1.5 rounded-md bg-[#101316]/85 border border-white/15 text-[11px] font-mono text-[#D6DADF]">
                Interactive 3D · Click to Inspect
              </span>
            </div>
          </>
        )}
      </div>

      {/* Editorial Details + Desktop-to-Mobile QR Hook */}
      <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-[var(--vz-text-secondary)]">
            <span className="text-[var(--vz-accent)] font-semibold">Featured Interactive Showcase</span>
            <span aria-hidden="true">·</span>
            <span>{project.location}</span>
            <span aria-hidden="true">·</span>
            <span>{project.year}</span>
          </div>

          <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)] leading-tight">
            {project.title}
          </h3>

          <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">{project.shortDescription}</p>

          <div className="pt-3 border-t border-[var(--vz-border)] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[var(--vz-text-tertiary)]">Measured Outcome</div>
              <div className="font-semibold text-[var(--vz-text-primary)] mt-0.5">{project.impactMetric}</div>
            </div>
            <div>
              <div className="text-[var(--vz-text-tertiary)]">Scale &amp; Division</div>
              <div className="font-mono text-[var(--vz-text-primary)] mt-0.5 tabular-nums">
                {project.area} · {project.categoryLabel}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLive3DActive((v) => !v)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                live3DActive
                  ? 'border border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)]'
                  : 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:opacity-90'
              }`}
            >
              {live3DActive ? <ImageIcon className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
              <span>{live3DActive ? 'Show 8K Still' : 'Orbit 3D In-Card'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenQR({
                  title: `${project.title} — Mobile AR / XR`,
                  subtitle: 'Scan on your phone to test the live WebAR & WebXR spatial build with zero app downloads.',
                  experiencePath,
                  formatLabel: 'WebAR / WebXR',
                })
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-semibold text-[var(--vz-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
              <span>Mobile AR QR</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-2 text-xs">
            <Link
              href={`/portfolio/${project.id}`}
              prefetch={false}
              className="inline-flex items-center gap-1 font-semibold text-[var(--vz-accent)] hover:underline whitespace-nowrap"
            >
              <span>Read Full Case Study</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href={experiencePath}
              prefetch={false}
              className="font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors whitespace-nowrap"
            >
              Full-Screen XR →
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
