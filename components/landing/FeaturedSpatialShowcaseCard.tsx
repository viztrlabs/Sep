'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Box, QrCode, Image as ImageIcon } from 'lucide-react';
import type { PortfolioProject } from '@/data/portfolio';
import type { SpatialQRTarget } from '@/components/landing/SpatialQRPopover';
import ArchitecturalSpatialCanvas from '@/components/landing/LazyArchitecturalSpatialCanvas';

interface FeaturedSpatialShowcaseCardProps {
  project: PortfolioProject;
  experiencePath: string;
  onOpenQR: (target: SpatialQRTarget) => void;
  onLaunchOrbitPopup?: (project: PortfolioProject) => void;
}

export default function FeaturedSpatialShowcaseCard({
  project,
  experiencePath,
  onOpenQR,
  onLaunchOrbitPopup,
}: FeaturedSpatialShowcaseCardProps) {
  const [live3DActive, setLive3DActive] = useState(false);

  const handleTriggerOrbit = () => {
    if (onLaunchOrbitPopup) {
      onLaunchOrbitPopup(project);
    } else {
      setLive3DActive((v) => !v);
    }
  };

  return (
    <article className="md:col-span-2 rounded-2xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Clean Visual Frame (No bottom media overlay buttons) */}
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
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101316]/55 via-transparent to-transparent"
              aria-hidden="true"
            />
          </>
        )}
      </div>

      {/* Editorial Details + Interactive Pop-up Dashboard Trigger & QR Hook */}
      <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-[var(--vz-text-secondary)]">
            <span className="text-[var(--vz-accent)] font-semibold">Featured Work</span>
            <span aria-hidden="true">·</span>
            <span>{project.location}</span>
            <span aria-hidden="true">·</span>
            <span>{project.year}</span>
          </div>

          <h3 className="font-display text-2xl font-bold text-[var(--vz-text-primary)] leading-tight">
            {project.title}
          </h3>

          <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
            {project.shortDescription}
          </p>

          <div className="pt-3 border-t border-[var(--vz-border)] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[var(--vz-text-tertiary)]">Result</div>
              <div className="font-semibold text-[var(--vz-text-primary)] mt-0.5">{project.impactMetric}</div>
            </div>
            <div>
              <div className="text-[var(--vz-text-tertiary)]">Scope</div>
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
              onClick={handleTriggerOrbit}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:opacity-90 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {live3DActive ? <ImageIcon className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
              <span>Launch Live 3D Orbit</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenQR({
                  title: `${project.title} — Mobile AR / XR`,
                  subtitle: 'Scan on your phone to preview this project in AR or interactive 3D without installing an app.',
                  experiencePath,
                  formatLabel: 'Mobile AR / 3D',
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
              Full-Screen View →
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
